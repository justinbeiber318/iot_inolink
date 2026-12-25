"""File .hlm trên đĩa (P14). Chỉ nhận tên do server sinh, nên không đi ra ngoài thư mục lưu bài (I8)."""

import os
import re
import secrets
import shutil
from pathlib import Path

_TEN_HOP_LE = re.compile(r"^[0-9a-f]{32}\.hlm$")


class HetChoLuu(OSError):
    """Đĩa sắp đầy: không nhận thêm bài (A4, P57)."""


def tao_ten_tep() -> str:
    return secrets.token_hex(16) + ".hlm"


class KhoFileDia:
    def __init__(self, thu_muc: Path, cho_trong_toi_thieu: int = 0) -> None:
        self._cho_trong_toi_thieu = cho_trong_toi_thieu
        self._thu_muc = thu_muc.resolve()
        self._thu_muc.mkdir(parents=True, exist_ok=True)

    def _duong_dan(self, ten: str) -> Path:
        if not _TEN_HOP_LE.fullmatch(ten):
            raise ValueError("Tên tệp không do server sinh.")
        return self._thu_muc / ten

    def ghi(self, ten: str, du_lieu: bytes) -> None:
        dich = self._duong_dan(ten)
        if shutil.disk_usage(self._thu_muc).free - len(du_lieu) < self._cho_trong_toi_thieu:
            raise HetChoLuu("Đĩa sắp đầy.")
        tam = dich.with_suffix(".tam")
        # Ghi ra tệp tạm rồi đổi tên: máy tắt ngang không để lại file .hlm nửa vời.
        try:
            with open(tam, "wb") as f:
                f.write(du_lieu)
                f.flush()
                os.fsync(f.fileno())
            os.replace(tam, dich)
        except BaseException:
            # Đĩa đầy hay lỗi giữa chừng: không để tệp tạm dở dang chiếm chỗ.
            tam.unlink(missing_ok=True)
            raise

    def doc(self, ten: str) -> bytes:
        return self._duong_dan(ten).read_bytes()

    def xoa(self, ten: str) -> None:
        self._duong_dan(ten).unlink(missing_ok=True)
