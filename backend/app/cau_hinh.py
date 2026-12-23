"""Cấu hình đọc từ biến môi trường (quy tắc 7): khóa API và chuỗi kết nối không nằm trong code."""

import os
from dataclasses import dataclass
from pathlib import Path

MB = 1024 * 1024

# Cùng con số với thư viện (thu-vien/src/chung/cau-hinh.ts, fileHlm; P10, P27). Đổi một bên thì đổi cả hai.
PHIEN_BAN_DINH_DANG = 1
DUNG_LUONG_NEN_TOI_DA = 50 * MB
DUNG_LUONG_GIAI_NEN_TOI_DA = 200 * MB
SO_TEP_TOI_DA = 2000
DUNG_LUONG_MANIFEST_TOI_DA = 64 * 1024
SO_LOP_TOI_DA = 100
DO_DAI_TEN_LOP_TOI_DA = 100
DO_DAI_TEN_TEP_TOI_DA = 255
DO_SAU_TEN_TEP_TOI_DA = 8
MANH_GIAI_NEN = 16 * 1024
CAC_CHUC_NANG = ("nhin", "doc", "nghe", "du-doan", "tu-choi", "chia-nhom")
MO_HINH_NEN: dict[str, tuple[str | None, ...]] = {
    "nghe": ("yamnet-v1",),
    "nhin": ("mobilenet-v2-1.0-224",),
    "chia-nhom": (None, "mobilenet-v2-1.0-224"),
    "doc": (None,),
    "du-doan": (None,),
    "tu-choi": (None,),
}

DO_DAI_KHOA_TOI_THIEU = 32


@dataclass(frozen=True)
class CauHinh:
    khoa_api: str
    database_url: str
    thu_muc_file: Path

    def __post_init__(self) -> None:
        if len(self.khoa_api) < DO_DAI_KHOA_TOI_THIEU:
            raise ValueError(f"HLM_API_KEY phải dài ít nhất {DO_DAI_KHOA_TOI_THIEU} ký tự.")

    def __repr__(self) -> str:
        # Không in khóa API và chuỗi kết nối (có mật khẩu) ra log.
        return f"CauHinh(thu_muc_file={self.thu_muc_file!s})"


def doc_cau_hinh() -> CauHinh:
    thieu = [ten for ten in ("HLM_API_KEY", "HLM_DATABASE_URL", "HLM_THU_MUC_FILE") if not os.environ.get(ten)]
    if thieu:
        raise RuntimeError("Thiếu biến môi trường: " + ", ".join(thieu))
    return CauHinh(
        khoa_api=os.environ["HLM_API_KEY"],
        database_url=os.environ["HLM_DATABASE_URL"],
        thu_muc_file=Path(os.environ["HLM_THU_MUC_FILE"]),
    )
