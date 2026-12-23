"""Kiểm file .hlm ở server (quy tắc 7, BR-X05, BR-X06, P27): cùng các luật với thư viện
(thu-vien/src/chung/hlm/), làm hết trong bộ nhớ, không giải nén ra đĩa, không log nội dung file.

Thứ tự: dung lượng nén → mục lục cuối zip (tự đọc byte thô: số mục, tên tệp, không zip64) → tổng dung lượng
khai → giải nén từng mảnh có đếm byte thật và CRC → tờ khai manifest.json → phiên bản → chức năng, mô hình nền.

Tên tệp lấy từ byte thô của mục lục, không lấy từ `zipfile`, vì trên Windows `zipfile` đổi `\\` thành `/`
và cắt tên ở ký tự NUL, làm tên bị cấm lọt qua.
"""

import io
import json
import re
import struct
import zipfile
import zlib
from dataclasses import dataclass
from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, ValidationError

from app.cau_hinh import (
    CAC_CHUC_NANG,
    DO_DAI_TEN_LOP_TOI_DA,
    DO_DAI_TEN_TEP_TOI_DA,
    DO_SAU_TEN_TEP_TOI_DA,
    DUNG_LUONG_GIAI_NEN_TOI_DA,
    DUNG_LUONG_MANIFEST_TOI_DA,
    DUNG_LUONG_NEN_TOI_DA,
    MANH_GIAI_NEN,
    MO_HINH_NEN,
    PHIEN_BAN_DINH_DANG,
    SO_LOP_TOI_DA,
    SO_TEP_TOI_DA,
)

KHONG_HOP_LE = "File không phải bài Huấn luyện máy hợp lệ"


class LoiHlm(Exception):
    """Lỗi có mã và câu tiếng Việt. Không chứa nội dung file hay đường dẫn trên máy chủ."""

    def __init__(self, ma: str, thong_bao: str) -> None:
        super().__init__(ma)
        self.ma = ma
        self.thong_bao = thong_bao


@dataclass(frozen=True)
class ThongTinHlm:
    chuc_nang: str
    phien_ban: int


def _sai(ly_do: str) -> LoiHlm:
    return LoiHlm("BR-X06", f"{KHONG_HOP_LE}: {ly_do}.")


def _qua_lon(ly_do: str) -> LoiHlm:
    return LoiHlm("BR-X05", f"File quá lớn: {ly_do}.")


# ---------- Tên tệp (giống ten-tep.ts) ----------

_DOAN_CAM = {"", ".", "..", "__proto__", "constructor", "prototype"}


def _do_dai_utf16(chu: str) -> int:
    """Độ dài như `string.length` của JavaScript, để giới hạn khớp với thư viện."""
    return len(chu.encode("utf-16-le")) // 2


def _co_ky_tu_cam(ten: str) -> bool:
    return any(ord(k) < 0x20 or ord(k) == 0x7F or k in "\\:" for k in ten)


def phan_loai_ten_tep(ten: str) -> str | None:
    """'manifest', 'thu-muc', 'model', 'samples', hoặc None nếu tên không được phép."""
    if ten == "manifest.json":
        return "manifest"
    if _do_dai_utf16(ten) == 0 or _do_dai_utf16(ten) > DO_DAI_TEN_TEP_TOI_DA:
        return None
    la_thu_muc = ten.endswith("/")
    than = ten[:-1] if la_thu_muc else ten
    if _co_ky_tu_cam(than):
        return None
    doan = than.split("/")
    if len(doan) > DO_SAU_TEN_TEP_TOI_DA or any(d in _DOAN_CAM for d in doan):
        return None
    goc, con = doan[0], doan[1:]
    if goc not in ("model", "samples"):
        return None
    if la_thu_muc:
        return "thu-muc"
    if not con:
        return None
    return goc


# ---------- Mục lục cuối zip, đọc byte thô ----------

_CHU_KY_EOCD = b"PK\x05\x06"
_CHU_KY_ZIP64_LOCATOR = b"PK\x06\x07"
_CHU_KY_MUC = b"PK\x01\x02"


def _doc_muc_luc(du_lieu: bytes) -> list[str]:
    """Tên các mục theo thứ tự trong mục lục. Chặn số mục trước khi `zipfile` dựng đối tượng cho từng mục."""
    bat_dau = max(0, len(du_lieu) - 22 - 0xFFFF)
    vi_tri = du_lieu.rfind(_CHU_KY_EOCD, bat_dau)
    if vi_tri < 0 or len(du_lieu) - vi_tri < 22:
        raise _sai("không đọc được mục lục ở cuối file")
    _, dia, dia_muc_luc, so_muc_dia, so_muc, kich_thuoc, vi_tri_muc_luc, _ = struct.unpack(
        "<IHHHHIIH", du_lieu[vi_tri : vi_tri + 22]
    )
    if dia != 0 or dia_muc_luc != 0 or so_muc_dia != so_muc:
        raise _sai("file zip chia nhiều phần")
    if so_muc == 0xFFFF or kich_thuoc == 0xFFFFFFFF or vi_tri_muc_luc == 0xFFFFFFFF or (
        vi_tri >= 20 and du_lieu[vi_tri - 20 : vi_tri - 16] == _CHU_KY_ZIP64_LOCATOR
    ):
        raise _sai("định dạng zip64 không được hỗ trợ")
    # Không tin số mục khai ở đây: đếm thật khi quét mục lục, dừng ngay khi quá giới hạn.
    ket_thuc = vi_tri_muc_luc + kich_thuoc
    if ket_thuc != vi_tri:
        raise _sai("mục lục không nằm đúng chỗ")
    ten: list[str] = []
    p = vi_tri_muc_luc
    while p < ket_thuc:
        if du_lieu[p : p + 4] != _CHU_KY_MUC or p + 46 > ket_thuc:
            raise _sai("mục lục hỏng")
        (co,) = struct.unpack("<H", du_lieu[p + 8 : p + 10])
        nen, giai_nen = struct.unpack("<II", du_lieu[p + 20 : p + 28])
        (vi_tri_dau_muc,) = struct.unpack("<I", du_lieu[p + 42 : p + 46])
        if 0xFFFFFFFF in (nen, giai_nen, vi_tri_dau_muc):
            raise _sai("định dạng zip64 không được hỗ trợ")
        do_dai_ten, do_dai_them, do_dai_ghi_chu = struct.unpack("<HHH", du_lieu[p + 28 : p + 34])
        tho = du_lieu[p + 46 : p + 46 + do_dai_ten]
        try:
            ten.append(tho.decode("utf-8") if co & 0x800 else tho.decode("ascii"))
        except UnicodeDecodeError as e:
            raise _sai("tên tệp bên trong không đọc được") from e
        p += 46 + do_dai_ten + do_dai_them + do_dai_ghi_chu
        if len(ten) > SO_TEP_TOI_DA:
            raise _qua_lon(f"có hơn {SO_TEP_TOI_DA} mục bên trong")
    if p != ket_thuc or len(ten) != so_muc:
        raise _sai("mục lục hỏng")
    return ten


# ---------- Tờ khai (giống manifest.ts) ----------

_PHIEN_BAN_UNG_DUNG = re.compile(r"^[0-9A-Za-z.+-]{1,32}$")
_NGAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class _Manifest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    formatVersion: int
    feature: Literal["nhin", "doc", "nghe", "du-doan", "tu-choi", "chia-nhom"]
    baseModel: str | None
    classes: list[str]
    appVersion: str
    createdAt: str
    hasSamples: bool


assert set(_Manifest.model_fields["feature"].annotation.__args__) == set(CAC_CHUC_NANG)  # type: ignore[union-attr]


def _tu_choi_hang(ten: str) -> None:
    raise ValueError(ten)


def _kiem_tra_manifest(noi_dung: bytes, co_mau: bool) -> ThongTinHlm:
    try:
        tho = json.loads(noi_dung.decode("utf-8"), parse_constant=_tu_choi_hang)
    except (UnicodeDecodeError, ValueError, RecursionError) as e:
        # RecursionError: JSON lồng hàng nghìn tầng (vẫn dưới 64 KB).
        raise _sai("tờ khai bên trong không đọc được") from e
    if not isinstance(tho, dict):
        raise _sai("tờ khai bên trong sai cấu trúc")
    phien_ban = tho.get("formatVersion")
    if not isinstance(phien_ban, int) or isinstance(phien_ban, bool) or phien_ban < 1:
        raise _sai("tờ khai bên trong sai cấu trúc")
    if phien_ban > PHIEN_BAN_DINH_DANG:
        raise LoiHlm("BR-X04", "File này được tạo bởi phiên bản ứng dụng mới hơn. Hãy cập nhật ứng dụng rồi lưu lại.")
    if phien_ban < PHIEN_BAN_DINH_DANG:
        raise LoiHlm("BR-X04", "File này thuộc phiên bản quá cũ, ứng dụng không mở được nữa.")
    try:
        m = _Manifest.model_validate(tho)
    except ValidationError as e:
        # Không chép lỗi của Pydantic vào câu báo: nó có thể trích nội dung file.
        raise _sai("tờ khai bên trong sai cấu trúc") from e
    ten_lop_dung = len(m.classes) <= SO_LOP_TOI_DA and all(1 <= _do_dai_utf16(c) <= DO_DAI_TEN_LOP_TOI_DA for c in m.classes)
    mo_hinh_nen_dung = m.baseModel is None or 1 <= _do_dai_utf16(m.baseModel) <= 64
    # fullmatch: `$` của Python khớp cả trước dấu xuống dòng cuối chuỗi, khác regex JavaScript.
    ngay_dung = bool(_NGAY.fullmatch(m.createdAt))
    if ngay_dung:
        try:
            date.fromisoformat(m.createdAt)
        except ValueError:
            ngay_dung = False
    if not (ten_lop_dung and mo_hinh_nen_dung and ngay_dung and _PHIEN_BAN_UNG_DUNG.fullmatch(m.appVersion)):
        raise _sai("tờ khai bên trong sai cấu trúc")
    if m.hasSamples != co_mau:
        raise _sai("tờ khai không khớp với dữ liệu mẫu bên trong")
    if m.baseModel not in MO_HINH_NEN[m.feature]:
        raise LoiHlm("BR-X01", "Mô hình nền ghi trong file không khớp với ứng dụng này.")
    return ThongTinHlm(chuc_nang=m.feature, phien_ban=m.formatVersion)


# ---------- Toàn bộ file ----------


def kiem_tra_hlm(du_lieu: bytes) -> ThongTinHlm:
    """Kiểm một file .hlm trong bộ nhớ. Ném `LoiHlm` nếu sai; không ghi gì ra đĩa."""
    if len(du_lieu) > DUNG_LUONG_NEN_TOI_DA:
        raise _qua_lon(f"tối đa {DUNG_LUONG_NEN_TOI_DA // (1024 * 1024)} MB")
    ten_tho = _doc_muc_luc(du_lieu)

    loai: list[str] = []
    for ten in ten_tho:
        lt = phan_loai_ten_tep(ten)
        if lt is None:
            raise _sai("có tên tệp không được phép bên trong")
        loai.append(lt)
    if len(set(ten_tho)) != len(ten_tho):
        raise _sai("có hai tệp trùng tên bên trong")
    if "manifest" not in loai:
        raise _sai("thiếu tờ khai manifest.json")
    if "model" not in loai:
        raise _sai("không có mô hình bên trong")

    try:
        with zipfile.ZipFile(io.BytesIO(du_lieu)) as zf:
            cac_muc = zf.infolist()
            if len(cac_muc) != len(ten_tho):
                raise _sai("mục lục hỏng")
            if sum(m.file_size for m in cac_muc) > DUNG_LUONG_GIAI_NEN_TOI_DA:
                raise _qua_lon(f"giải nén ra quá {DUNG_LUONG_GIAI_NEN_TOI_DA // (1024 * 1024)} MB")
            manifest = b""
            for muc, lt in zip(cac_muc, loai, strict=True):
                if muc.flag_bits & 0x1:
                    raise _sai("file có mật khẩu")
                if muc.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
                    raise _sai("cách nén không được hỗ trợ")
                if lt == "thu-muc":
                    if muc.file_size != 0:
                        raise _sai("mục lục hỏng")
                    continue
                if lt == "manifest" and muc.file_size > DUNG_LUONG_MANIFEST_TOI_DA:
                    raise _qua_lon("tờ khai manifest.json bên trong quá lớn")
                dem = 0
                with zf.open(muc) as tep:
                    # Đọc tới hết để zipfile so CRC-32; chỉ giữ lại tờ khai.
                    while manh := tep.read(MANH_GIAI_NEN):
                        dem += len(manh)
                        if lt == "manifest":
                            manifest += manh
                if dem != muc.file_size:
                    raise _sai("mục lục không khớp nội dung")
    except LoiHlm:
        raise
    except (zipfile.BadZipFile, EOFError, zlib.error, NotImplementedError, RuntimeError, ValueError, OverflowError, struct.error) as e:
        raise _sai("file nén bị hỏng") from e

    co_mau = any(lt == "samples" for lt in loai)
    return _kiem_tra_manifest(manifest, co_mau)
