"""Lưu trữ nằm sau interface (P14, quy tắc 7): file .hlm ở `KhoFile` (đĩa, sau này MinIO), thông tin bài
ở `KhoDuAn` (PostgreSQL). API chỉ biết hai interface này."""

from dataclasses import dataclass
from datetime import datetime
from typing import Protocol


@dataclass(frozen=True)
class DuAn:
    ma: str
    chuc_nang: str
    phien_ban: int
    ten_tep: str
    kich_thuoc: int
    tao_luc: datetime
    sua_luc: datetime


class KhoFile(Protocol):
    """Chỗ để file .hlm. `ten` luôn do server sinh (I8)."""

    def ghi(self, ten: str, du_lieu: bytes) -> None: ...
    def doc(self, ten: str) -> bytes: ...
    def xoa(self, ten: str) -> None: ...


class KhoDuAn(Protocol):
    """Thông tin bài. Không có hàm liệt kê (P13)."""

    def tao(self, ma: str, chuc_nang: str, phien_ban: int, ten_tep: str, kich_thuoc: int) -> None: ...
    def lay(self, ma: str) -> DuAn | None: ...
    def cap_nhat(self, ma: str, chuc_nang: str, phien_ban: int, ten_tep: str, kich_thuoc: int) -> str | None:
        """Ghi đè; trả tên tệp cũ để xóa, None nếu không có bài."""
        ...

    def xoa(self, ma: str) -> str | None:
        """Xóa; trả tên tệp để xóa, None nếu không có bài."""
        ...
