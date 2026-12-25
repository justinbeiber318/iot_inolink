"""Lưu, mở, ghi đè, xóa bài (UC-S1, P13). Không có đường dẫn liệt kê bài: ai có mã bài và khóa API mới mở được.

- Khóa API kiểm trước khi đọc nội dung request (I7), so bằng `hmac.compare_digest`.
- Dung lượng chặn trong lúc nhận (I9), rồi kiểm cấu trúc .hlm trong bộ nhớ (quy tắc 7).
- Tên file trên đĩa do server sinh (I8); mã bài ngẫu nhiên khó đoán (P13).
"""

import hmac
import logging
import re
import secrets

from fastapi import APIRouter, Depends, Header, Request, Response
from starlette.concurrency import run_in_threadpool

from app.api.loi import LoiApi, khong_co_bai
from app.cau_hinh import DUNG_LUONG_NEN_TOI_DA, CauHinh
from app.kiem_tra_hlm import LoiHlm, ThongTinHlm, kiem_tra_hlm
from app.luu_tru import KhoDuAn, KhoFile
from app.luu_tru.file_dia import HetChoLuu, tao_ten_tep

_log = logging.getLogger(__name__)
_MA_HOP_LE = re.compile(r"^[A-Za-z0-9_-]{32}$")
_QUA_LON = LoiApi(413, "BR-X05", f"File quá lớn: tối đa {DUNG_LUONG_NEN_TOI_DA // (1024 * 1024)} MB.")


def tao_ma_bai() -> str:
    return secrets.token_urlsafe(24)


def tao_router(cau_hinh: CauHinh, kho_du_an: KhoDuAn, kho_file: KhoFile) -> APIRouter:
    khoa = cau_hinh.khoa_api.encode()

    def kiem_khoa(x_api_key: str | None = Header(default=None)) -> None:
        if x_api_key is None or not hmac.compare_digest(x_api_key.encode(), khoa):
            raise LoiApi(401, "UC-S1", "Thiếu hoặc sai khóa API.")

    router = APIRouter(prefix="/v1", dependencies=[Depends(kiem_khoa)])

    def kiem_ma(ma: str) -> str:
        if not _MA_HOP_LE.fullmatch(ma):
            raise khong_co_bai()
        return ma

    async def doc_than(request: Request) -> bytes:
        khai = request.headers.get("content-length")
        if khai is not None and (not khai.isdigit() or int(khai) > DUNG_LUONG_NEN_TOI_DA):
            raise _QUA_LON
        than = bytearray()
        async for manh in request.stream():
            than += manh
            if len(than) > DUNG_LUONG_NEN_TOI_DA:
                raise _QUA_LON
        return bytes(than)

    async def kiem_file(du_lieu: bytes) -> ThongTinHlm:
        try:
            return await run_in_threadpool(kiem_tra_hlm, du_lieu)
        except LoiHlm as e:
            raise LoiApi(413 if e.ma == "BR-X05" else 422, e.ma, e.thong_bao) from e

    async def ghi_tep(ten_tep: str, du_lieu: bytes) -> None:
        try:
            await run_in_threadpool(kho_file.ghi, ten_tep, du_lieu)
        except HetChoLuu as e:
            raise LoiApi(507, "UC-S1", "Máy chủ lưu bài đã đầy, hãy báo thầy cô.") from e

    async def xoa_tep(ten_tep: str) -> None:
        # Thông tin bài đã đổi rồi; xóa tệp hỏng (ví dụ Windows khóa tệp đang được đọc) thì không làm
        # hỏng yêu cầu, chỉ ghi tên tệp do server sinh (không có dữ liệu học sinh) để dọn sau.
        try:
            await run_in_threadpool(kho_file.xoa, ten_tep)
        except OSError:
            _log.warning("Không xóa được tệp %s, cần dọn tay.", ten_tep)

    def thong_tin(ma: str, tt: ThongTinHlm) -> dict[str, object]:
        return {"id": ma, "feature": tt.chuc_nang, "formatVersion": tt.phien_ban}

    @router.post("/projects", status_code=201)
    async def tao_du_an(request: Request) -> dict[str, object]:
        du_lieu = await doc_than(request)
        tt = await kiem_file(du_lieu)
        ma, ten_tep = tao_ma_bai(), tao_ten_tep()
        await ghi_tep(ten_tep, du_lieu)
        try:
            await run_in_threadpool(kho_du_an.tao, ma, tt.chuc_nang, tt.phien_ban, ten_tep, len(du_lieu))
        except BaseException:
            await run_in_threadpool(kho_file.xoa, ten_tep)
            raise
        return thong_tin(ma, tt)

    @router.put("/projects/{ma}")
    async def ghi_de(ma: str, request: Request) -> dict[str, object]:
        kiem_ma(ma)
        cu = await run_in_threadpool(kho_du_an.lay, ma)
        if cu is None:
            raise khong_co_bai()
        du_lieu = await doc_than(request)
        tt = await kiem_file(du_lieu)
        if tt.chuc_nang != cu.chuc_nang:
            raise LoiApi(409, "UC-S1", "File này thuộc chức năng khác với bài đang lưu, không ghi đè được.")
        ten_moi = tao_ten_tep()
        await ghi_tep(ten_moi, du_lieu)
        try:
            ten_cu = await run_in_threadpool(kho_du_an.cap_nhat, ma, tt.chuc_nang, tt.phien_ban, ten_moi, len(du_lieu))
        except BaseException:
            await run_in_threadpool(kho_file.xoa, ten_moi)
            raise
        if ten_cu is None:
            # Bài vừa bị xóa trong lúc ghi đè.
            await run_in_threadpool(kho_file.xoa, ten_moi)
            raise khong_co_bai()
        # Xóa tệp cũ sau khi đã trỏ sang tệp mới: hỏng giữa chừng thì bài vẫn mở được.
        await xoa_tep(ten_cu)
        return thong_tin(ma, tt)

    @router.get("/projects/{ma}/file")
    async def tai_ve(ma: str) -> Response:
        kiem_ma(ma)
        du_lieu: bytes | None = None
        # Thử hai lần: lần đầu có thể đọc đúng lúc một lần ghi đè vừa xóa tệp cũ.
        for _ in range(2):
            du_an = await run_in_threadpool(kho_du_an.lay, ma)
            if du_an is None:
                raise khong_co_bai()
            try:
                du_lieu = await run_in_threadpool(kho_file.doc, du_an.ten_tep)
                break
            except FileNotFoundError:
                continue
        if du_lieu is None:
            raise khong_co_bai()
        return Response(
            content=du_lieu,
            media_type="application/octet-stream",
            headers={"Content-Disposition": 'attachment; filename="bai.hlm"', "Cache-Control": "no-store"},
        )

    @router.delete("/projects/{ma}", status_code=204)
    async def xoa(ma: str) -> Response:
        kiem_ma(ma)
        ten_tep = await run_in_threadpool(kho_du_an.xoa, ma)
        if ten_tep is None:
            raise khong_co_bai()
        await xoa_tep(ten_tep)
        return Response(status_code=204)

    return router
