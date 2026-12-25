"""API lưu bài (UC-S1, P13, I7, I8, I9, quy tắc 7): khóa API, lưu, mở, ghi đè, xóa, chặn file xấu."""

import asyncio
import re
from pathlib import Path

from fastapi.testclient import TestClient

from app.cau_hinh import DUNG_LUONG_NEN_TOI_DA, CauHinh
from app.luu_tru.file_dia import KhoFileDia
from app.main import tao_app
from tests.conftest import KHOA, KhoDuAnBoNho, manifest, mau, tao_zip

TEP_TREN_DIA = re.compile(r"^[0-9a-f]{32}\.hlm$")


def cac_tep(thu_muc: Path) -> list[str]:
    return sorted(p.name for p in thu_muc.iterdir()) if thu_muc.exists() else []


def tai_len(client: TestClient, khoa: dict[str, str], du_lieu: bytes) -> str:
    tl = client.post("/v1/projects", content=du_lieu, headers=khoa)
    assert tl.status_code == 201, tl.text
    return str(tl.json()["id"])


# ---------- I7: khóa API ----------


def test_i7_thieu_hoac_sai_khoa_thi_401(client: TestClient) -> None:
    for headers in ({}, {"X-API-Key": "sai"}, {"X-API-Key": KHOA + "x"}):
        tl = client.post("/v1/projects", content=mau("du-doan.hlm"), headers=headers)
        assert tl.status_code == 401
        assert tl.json() == {"ma": "UC-S1", "thongBao": "Thiếu hoặc sai khóa API."}
    assert client.get("/v1/projects/" + "a" * 32 + "/file").status_code == 401
    assert client.delete("/v1/projects/" + "a" * 32).status_code == 401


def test_i7_kiem_khoa_truoc_khi_doc_noi_dung(client: TestClient, khoa: dict[str, str]) -> None:
    # Khai dung lượng quá lớn: sai khóa thì 401 (chưa đụng tới nội dung), đúng khóa mới tới bước 413.
    lon = {"Content-Length": str(DUNG_LUONG_NEN_TOI_DA + 1)}
    assert client.post("/v1/projects", content=b"x", headers={**lon, "X-API-Key": "sai"}).status_code == 401
    assert client.post("/v1/projects", content=b"x", headers={**lon, **khoa}).status_code == 413


# ---------- UC-S1: lưu, mở, ghi đè, xóa ----------


def test_uc_s1_luu_roi_mo_lai_nguyen_ven(client: TestClient, khoa: dict[str, str], thu_muc_file: Path) -> None:
    du_lieu = mau("nghe-kem-mau.hlm")
    tl = client.post("/v1/projects", content=du_lieu, headers=khoa)
    assert tl.status_code == 201
    than = tl.json()
    assert re.fullmatch(r"[A-Za-z0-9_-]{32}", than["id"])
    assert (than["feature"], than["formatVersion"]) == ("nghe", 1)
    mo = client.get(f"/v1/projects/{than['id']}/file", headers=khoa)
    assert mo.status_code == 200
    assert mo.content == du_lieu
    assert mo.headers["content-type"] == "application/octet-stream"
    assert mo.headers["cache-control"] == "no-store"
    assert "attachment" in mo.headers["content-disposition"]
    # I8: tên tệp trên đĩa do server sinh.
    tep = cac_tep(thu_muc_file)
    assert len(tep) == 1 and TEP_TREN_DIA.fullmatch(tep[0])


def test_p13_ma_bai_ngau_nhien_khong_trung(client: TestClient, khoa: dict[str, str]) -> None:
    ma = {tai_len(client, khoa, mau("du-doan.hlm")) for _ in range(20)}
    assert len(ma) == 20


def test_p13_khong_co_duong_dan_liet_ke_bai(client: TestClient, khoa: dict[str, str]) -> None:
    ma = tai_len(client, khoa, mau("du-doan.hlm"))
    tl = client.get("/v1/projects", headers=khoa)
    assert tl.status_code in (404, 405)
    assert ma not in tl.text


def test_uc_s1_ghi_de_thay_noi_dung_va_xoa_tep_cu(client: TestClient, khoa: dict[str, str], thu_muc_file: Path) -> None:
    ma = tai_len(client, khoa, mau("du-doan.hlm"))
    moi = tao_zip()
    tl = client.put(f"/v1/projects/{ma}", content=moi, headers=khoa)
    assert tl.status_code == 200
    assert tl.json() == {"id": ma, "feature": "du-doan", "formatVersion": 1}
    assert client.get(f"/v1/projects/{ma}/file", headers=khoa).content == moi
    assert len(cac_tep(thu_muc_file)) == 1


def test_uc_s1_ghi_de_bang_file_chuc_nang_khac_thi_409_giu_ban_cu(client: TestClient, khoa: dict[str, str]) -> None:
    ma = tai_len(client, khoa, mau("du-doan.hlm"))
    tl = client.put(f"/v1/projects/{ma}", content=mau("tu-choi.hlm"), headers=khoa)
    assert tl.status_code == 409
    assert client.get(f"/v1/projects/{ma}/file", headers=khoa).content == mau("du-doan.hlm")


def test_uc_s1_xoa_bai_la_xoa_ca_file(client: TestClient, khoa: dict[str, str], thu_muc_file: Path, kho_du_an: KhoDuAnBoNho) -> None:
    ma = tai_len(client, khoa, mau("du-doan.hlm"))
    assert client.delete(f"/v1/projects/{ma}", headers=khoa).status_code == 204
    assert client.get(f"/v1/projects/{ma}/file", headers=khoa).status_code == 404
    assert cac_tep(thu_muc_file) == []
    assert kho_du_an.bai == {}
    assert client.delete(f"/v1/projects/{ma}", headers=khoa).status_code == 404


def test_uc_s1_ma_khong_co_hoac_sai_dang_thi_404(client: TestClient, khoa: dict[str, str]) -> None:
    for ma in ("a" * 32, "ngan", "a" * 31 + "!", "%2e%2e%2f" + "a" * 23):
        assert client.get(f"/v1/projects/{ma}/file", headers=khoa).status_code == 404
        assert client.put(f"/v1/projects/{ma}", content=mau("du-doan.hlm"), headers=khoa).status_code == 404
        assert client.delete(f"/v1/projects/{ma}", headers=khoa).status_code == 404


# ---------- Chặn file xấu ----------


def test_br_x06_file_xau_khong_duoc_luu(client: TestClient, khoa: dict[str, str], thu_muc_file: Path, kho_du_an: KhoDuAnBoNho) -> None:
    tl = client.post("/v1/projects", content=tao_zip({"../ra-ngoai": b"x", "model/a": b"1"}), headers=khoa)
    assert tl.status_code == 422
    assert tl.json()["ma"] == "BR-X06"
    assert cac_tep(thu_muc_file) == [] and kho_du_an.bai == {}


def test_br_x04_br_x01_tra_dung_ma(client: TestClient, khoa: dict[str, str]) -> None:
    assert client.post("/v1/projects", content=tao_zip(man=manifest(formatVersion=2)), headers=khoa).json()["ma"] == "BR-X04"
    assert client.post("/v1/projects", content=tao_zip(man=manifest(baseModel="yamnet-v1")), headers=khoa).json()["ma"] == "BR-X01"


def test_i9_chan_dung_luong_trong_luc_nhan_khi_khong_khai_truoc(thu_muc_file: Path, kho_du_an: KhoDuAnBoNho) -> None:
    # Gọi thẳng app ASGI (TestClient đọc hết nội dung trước khi gửi): đếm số mảnh server xin đọc.
    app = tao_app(CauHinh(khoa_api=KHOA, database_url="khong-dung", thu_muc_file=thu_muc_file), kho_du_an, KhoFileDia(thu_muc_file))
    manh = b"x" * (1024 * 1024)
    da_doc = 0
    gui: list[dict[str, object]] = []

    async def receive() -> dict[str, object]:
        nonlocal da_doc
        da_doc += 1
        return {"type": "http.request", "body": manh, "more_body": da_doc < 60}

    async def send(thong_diep: dict[str, object]) -> None:
        gui.append(thong_diep)

    scope = {
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": "POST", "scheme": "http",
        "path": "/v1/projects", "raw_path": b"/v1/projects", "query_string": b"", "root_path": "",
        "headers": [(b"host", b"test"), (b"x-api-key", KHOA.encode())], "client": ("thu", 1), "server": ("test", 80),
    }
    asyncio.run(app(scope, receive, send))  # type: ignore[arg-type]
    assert gui[0]["status"] == 413
    assert da_doc <= DUNG_LUONG_NEN_TOI_DA // len(manh) + 1
    assert cac_tep(thu_muc_file) == []


def test_ghi_thong_tin_hong_thi_xoa_file_vua_ghi(client: TestClient, khoa: dict[str, str], thu_muc_file: Path, kho_du_an: KhoDuAnBoNho) -> None:
    def hong(*_: object) -> None:
        raise RuntimeError("mất kết nối tới " + str(thu_muc_file))

    kho_du_an.tao = hong  # type: ignore[method-assign]
    tl = client.post("/v1/projects", content=mau("du-doan.hlm"), headers=khoa)
    assert tl.status_code == 500
    assert tl.json() == {"ma": "NOI-BO", "thongBao": "Máy chủ gặp lỗi, hãy thử lại sau."}
    assert str(thu_muc_file) not in tl.text
    assert cac_tep(thu_muc_file) == []


def test_khong_mo_trang_tai_lieu_tu_sinh(client: TestClient) -> None:
    for duong_dan in ("/docs", "/redoc", "/openapi.json"):
        assert client.get(duong_dan).status_code == 404


def test_uc_s1_tai_ve_dung_luc_ghi_de_xoa_tep_cu_van_mo_duoc(client: TestClient, khoa: dict[str, str], kho_du_an: KhoDuAnBoNho) -> None:
    ma = tai_len(client, khoa, mau("du-doan.hlm"))
    cu = kho_du_an.lay(ma)
    moi = tao_zip()
    assert client.put(f"/v1/projects/{ma}", content=moi, headers=khoa).status_code == 200
    # Lần đọc đầu thấy tên tệp cũ (đã bị xóa), lần sau thấy tên mới.
    lay_that = kho_du_an.lay
    lan = 0

    def lay_cham(m: str):  # type: ignore[no-untyped-def]
        nonlocal lan
        lan += 1
        return cu if lan == 1 else lay_that(m)

    kho_du_an.lay = lay_cham  # type: ignore[method-assign]
    mo = client.get(f"/v1/projects/{ma}/file", headers=khoa)
    assert mo.status_code == 200 and mo.content == moi


def test_xoa_tep_hong_sau_khi_da_xoa_bai_van_tra_thanh_cong(client: TestClient, khoa: dict[str, str], kho_du_an: KhoDuAnBoNho, thu_muc_file: Path, caplog) -> None:  # type: ignore[no-untyped-def]
    ma = tai_len(client, khoa, mau("du-doan.hlm"))
    ten = cac_tep(thu_muc_file)[0]
    kho_file = KhoFileDia(thu_muc_file)

    def xoa_hong(_: str) -> None:
        raise PermissionError("tệp đang mở: " + str(thu_muc_file))

    app = tao_app(CauHinh(khoa_api=KHOA, database_url="khong-dung", thu_muc_file=thu_muc_file), kho_du_an, kho_file)
    kho_file.xoa = xoa_hong  # type: ignore[method-assign]
    tl = TestClient(app).delete(f"/v1/projects/{ma}", headers=khoa)
    assert tl.status_code == 204
    assert kho_du_an.bai == {}
    # Log chỉ có tên tệp server sinh, không có đường dẫn máy chủ.
    assert ten in caplog.text and str(thu_muc_file) not in caplog.text


def test_a4_dia_day_thi_507_khong_luu_gi(thu_muc_file: Path, kho_du_an: KhoDuAnBoNho, khoa: dict[str, str]) -> None:
    cau_hinh = CauHinh(khoa_api=KHOA, database_url="khong-dung", thu_muc_file=thu_muc_file)
    app = tao_app(cau_hinh, kho_du_an, KhoFileDia(thu_muc_file, cho_trong_toi_thieu=10**18))
    tl = TestClient(app).post("/v1/projects", content=mau("du-doan.hlm"), headers=khoa)
    assert tl.status_code == 507
    assert tl.json() == {"ma": "UC-S1", "thongBao": "Máy chủ lưu bài đã đầy, hãy báo thầy cô."}
    assert kho_du_an.bai == {} and cac_tep(thu_muc_file) == []
