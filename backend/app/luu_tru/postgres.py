"""Thông tin bài trong PostgreSQL (P14). Mọi câu lệnh dùng tham số, không ghép chuỗi từ request (I15)."""

import psycopg
from psycopg.rows import class_row

from app.luu_tru import DuAn

TAO_BANG = """
CREATE TABLE IF NOT EXISTS du_an (
    ma          text PRIMARY KEY,
    chuc_nang   text NOT NULL,
    phien_ban   integer NOT NULL,
    ten_tep     text NOT NULL UNIQUE,
    kich_thuoc  bigint NOT NULL,
    tao_luc     timestamptz NOT NULL DEFAULT now(),
    sua_luc     timestamptz NOT NULL DEFAULT now()
)
"""


class KhoDuAnPostgres:
    def __init__(self, database_url: str) -> None:
        self._url = database_url
        with self._ket_noi() as kn:
            kn.execute(TAO_BANG)

    def _ket_noi(self) -> psycopg.Connection:
        return psycopg.connect(self._url, connect_timeout=10)

    def tao(self, ma: str, chuc_nang: str, phien_ban: int, ten_tep: str, kich_thuoc: int) -> None:
        with self._ket_noi() as kn:
            kn.execute(
                "INSERT INTO du_an (ma, chuc_nang, phien_ban, ten_tep, kich_thuoc) VALUES (%s, %s, %s, %s, %s)",
                (ma, chuc_nang, phien_ban, ten_tep, kich_thuoc),
            )

    def lay(self, ma: str) -> DuAn | None:
        with self._ket_noi() as kn, kn.cursor(row_factory=class_row(DuAn)) as cur:
            cur.execute(
                "SELECT ma, chuc_nang, phien_ban, ten_tep, kich_thuoc, tao_luc, sua_luc FROM du_an WHERE ma = %s",
                (ma,),
            )
            return cur.fetchone()

    def cap_nhat(self, ma: str, chuc_nang: str, phien_ban: int, ten_tep: str, kich_thuoc: int) -> str | None:
        # Khóa dòng để hai lần ghi đè cùng lúc nối tiếp nhau, mỗi lần trả đúng tệp cũ của nó.
        with self._ket_noi() as kn, kn.transaction():
            cu = kn.execute("SELECT ten_tep FROM du_an WHERE ma = %s FOR UPDATE", (ma,)).fetchone()
            if cu is None:
                return None
            kn.execute(
                "UPDATE du_an SET chuc_nang = %s, phien_ban = %s, ten_tep = %s, kich_thuoc = %s, sua_luc = now() WHERE ma = %s",
                (chuc_nang, phien_ban, ten_tep, kich_thuoc, ma),
            )
            return str(cu[0])

    def xoa(self, ma: str) -> str | None:
        with self._ket_noi() as kn:
            dong = kn.execute("DELETE FROM du_an WHERE ma = %s RETURNING ten_tep", (ma,)).fetchone()
            return None if dong is None else str(dong[0])
