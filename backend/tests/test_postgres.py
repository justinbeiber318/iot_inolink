"""Kho thông tin bài trên PostgreSQL thật (P14, I15). Cần biến HLM_DATABASE_URL_TEST trỏ tới một CSDL test
riêng (bảng du_an bị xóa sạch trước mỗi test). Không có biến thì bỏ qua, kèm lý do."""

import os
import secrets
from pathlib import Path

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.cau_hinh import CauHinh
from app.luu_tru.file_dia import KhoFileDia, tao_ten_tep
from app.luu_tru.postgres import KhoDuAnPostgres
from app.main import tao_app
from tests.conftest import KHOA, mau

URL = os.environ.get("HLM_DATABASE_URL_TEST")
pytestmark = pytest.mark.skipif(URL is None, reason="Chưa có HLM_DATABASE_URL_TEST (PostgreSQL test chạy bằng Docker)")


@pytest.fixture
def kho() -> KhoDuAnPostgres:
    assert URL is not None
    kho = KhoDuAnPostgres(URL)
    with psycopg.connect(URL) as kn:
        kn.execute("TRUNCATE du_an")
    return kho


def test_p14_tao_lay_ghi_de_xoa(kho: KhoDuAnPostgres) -> None:
    ma, ten1, ten2 = secrets.token_urlsafe(24), tao_ten_tep(), tao_ten_tep()
    assert kho.lay(ma) is None
    kho.tao(ma, "du-doan", 1, ten1, 376)
    bai = kho.lay(ma)
    assert bai is not None
    assert (bai.ma, bai.chuc_nang, bai.phien_ban, bai.ten_tep, bai.kich_thuoc) == (ma, "du-doan", 1, ten1, 376)
    assert kho.cap_nhat(ma, "du-doan", 1, ten2, 400) == ten1
    bai2 = kho.lay(ma)
    assert bai2 is not None and bai2.ten_tep == ten2 and bai2.sua_luc >= bai.sua_luc
    assert kho.xoa(ma) == ten2
    assert kho.lay(ma) is None
    assert kho.xoa(ma) is None
    assert kho.cap_nhat(ma, "du-doan", 1, ten1, 1) is None


def test_i15_du_lieu_la_tham_so_khong_ghep_vao_cau_lenh(kho: KhoDuAnPostgres) -> None:
    ma = "x'); DROP TABLE du_an; --"
    kho.tao(ma, "du-doan'--", 1, tao_ten_tep(), 1)
    bai = kho.lay(ma)
    assert bai is not None and bai.ma == ma and bai.chuc_nang == "du-doan'--"
    assert kho.lay("x' OR '1'='1") is None


def test_hai_lan_ghi_de_noi_tiep_moi_lan_tra_dung_tep_cu(kho: KhoDuAnPostgres) -> None:
    ma, a, b, c = secrets.token_urlsafe(24), tao_ten_tep(), tao_ten_tep(), tao_ten_tep()
    kho.tao(ma, "nghe", 1, a, 1)
    assert [kho.cap_nhat(ma, "nghe", 1, b, 1), kho.cap_nhat(ma, "nghe", 1, c, 1)] == [a, b]


def test_uc_s1_api_chay_voi_postgres_that(kho: KhoDuAnPostgres, tmp_path: Path) -> None:
    assert URL is not None
    cau_hinh = CauHinh(khoa_api=KHOA, database_url=URL, thu_muc_file=tmp_path)
    client = TestClient(tao_app(cau_hinh, kho, KhoFileDia(tmp_path)))
    khoa = {"X-API-Key": KHOA}
    ma = client.post("/v1/projects", content=mau("du-doan.hlm"), headers=khoa).json()["id"]
    assert client.get(f"/v1/projects/{ma}/file", headers=khoa).content == mau("du-doan.hlm")
    assert client.delete(f"/v1/projects/{ma}", headers=khoa).status_code == 204
    assert kho.lay(ma) is None
    assert list(tmp_path.iterdir()) == []
