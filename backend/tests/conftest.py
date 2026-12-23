"""Dụng cụ chung cho test backend: file .hlm mẫu, kho thông tin bài trong bộ nhớ, app có khóa API thử."""

import io
import json
import zipfile
from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.cau_hinh import CauHinh
from app.luu_tru import DuAn
from app.luu_tru.file_dia import KhoFileDia
from app.main import tao_app

DU_LIEU = Path(__file__).parent / "du_lieu"
KHOA = "khoa-thu-" + "x" * 40


def mau(ten: str) -> bytes:
    """File .hlm do chính thư viện TypeScript tạo (taoFileHlm)."""
    return (DU_LIEU / ten).read_bytes()


def manifest(**sua: object) -> dict[str, object]:
    goc: dict[str, object] = {
        "formatVersion": 1,
        "feature": "du-doan",
        "baseModel": None,
        "classes": ["Có", "Không"],
        "appVersion": "0.1.0",
        "createdAt": "2026-12-23",
        "hasSamples": False,
    }
    goc.update(sua)
    return goc


def tao_zip(
    tep: dict[str, bytes] | None = None,
    man: dict[str, object] | bytes | None = None,
    nen: int = zipfile.ZIP_DEFLATED,
) -> bytes:
    """Zip .hlm tự dựng cho các ca hỏng. Mặc định hợp lệ: manifest + model/mo-hinh.json."""
    tep = {"model/mo-hinh.json": b'{"so": 1}'} if tep is None else tep
    noi_dung_man = man if isinstance(man, bytes) else json.dumps(manifest() if man is None else man).encode()
    bo_dem = io.BytesIO()
    with zipfile.ZipFile(bo_dem, "w", nen) as zf:
        zf.writestr("manifest.json", noi_dung_man)
        for ten, du_lieu in tep.items():
            zf.writestr(ten, du_lieu)
    return bo_dem.getvalue()


def doi_byte(du_lieu: bytes, cu: bytes, moi: bytes) -> bytes:
    """Thay mọi chỗ `cu` bằng `moi` cùng độ dài (để đặt tên tệp mà zipfile không cho ghi)."""
    assert len(cu) == len(moi) and cu in du_lieu
    return du_lieu.replace(cu, moi)


class KhoDuAnBoNho:
    """Kho thông tin bài trong bộ nhớ, cùng interface với KhoDuAnPostgres, để test API không cần PostgreSQL."""

    def __init__(self) -> None:
        self.bai: dict[str, DuAn] = {}

    def tao(self, ma: str, chuc_nang: str, phien_ban: int, ten_tep: str, kich_thuoc: int) -> None:
        bay_gio = datetime.now(UTC)
        self.bai[ma] = DuAn(ma, chuc_nang, phien_ban, ten_tep, kich_thuoc, bay_gio, bay_gio)

    def lay(self, ma: str) -> DuAn | None:
        return self.bai.get(ma)

    def cap_nhat(self, ma: str, chuc_nang: str, phien_ban: int, ten_tep: str, kich_thuoc: int) -> str | None:
        cu = self.bai.get(ma)
        if cu is None:
            return None
        self.bai[ma] = DuAn(ma, chuc_nang, phien_ban, ten_tep, kich_thuoc, cu.tao_luc, datetime.now(UTC))
        return cu.ten_tep

    def xoa(self, ma: str) -> str | None:
        cu = self.bai.pop(ma, None)
        return None if cu is None else cu.ten_tep


@pytest.fixture
def thu_muc_file(tmp_path: Path) -> Path:
    return tmp_path / "hlm"


@pytest.fixture
def kho_du_an() -> KhoDuAnBoNho:
    return KhoDuAnBoNho()


@pytest.fixture
def client(thu_muc_file: Path, kho_du_an: KhoDuAnBoNho) -> TestClient:
    cau_hinh = CauHinh(khoa_api=KHOA, database_url="khong-dung", thu_muc_file=thu_muc_file)
    return TestClient(tao_app(cau_hinh, kho_du_an, KhoFileDia(thu_muc_file)), raise_server_exceptions=False)


@pytest.fixture
def khoa() -> dict[str, str]:
    return {"X-API-Key": KHOA}
