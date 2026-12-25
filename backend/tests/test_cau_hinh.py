"""Cấu hình từ biến môi trường (quy tắc 7): khóa đủ dài, không in bí mật ra log."""

from pathlib import Path

import pytest

from app.cau_hinh import CauHinh, doc_cau_hinh


def test_khoa_api_ngan_thi_khong_khoi_dong() -> None:
    with pytest.raises(ValueError):
        CauHinh(khoa_api="ngan", database_url="postgresql://x", thu_muc_file=Path("."))


def test_khong_in_khoa_va_mat_khau() -> None:
    ch = CauHinh(khoa_api="k" * 40, database_url="postgresql://hlm:MAT-KHAU@db/hlm", thu_muc_file=Path("du-lieu"))
    assert "k" * 40 not in repr(ch) and "MAT-KHAU" not in repr(ch)


def test_thieu_bien_moi_truong_thi_bao_ten_bien(monkeypatch: pytest.MonkeyPatch) -> None:
    for ten in ("HLM_API_KEY", "HLM_DATABASE_URL", "HLM_THU_MUC_FILE"):
        monkeypatch.delenv(ten, raising=False)
    with pytest.raises(RuntimeError, match="HLM_API_KEY"):
        doc_cau_hinh()


def test_cho_trong_toi_thieu_doc_tu_bien_moi_truong(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("HLM_API_KEY", "k" * 40)
    monkeypatch.setenv("HLM_DATABASE_URL", "postgresql://x")
    monkeypatch.setenv("HLM_THU_MUC_FILE", "du-lieu")
    monkeypatch.delenv("HLM_CHO_TRONG_TOI_THIEU_MB", raising=False)
    assert doc_cau_hinh().cho_trong_toi_thieu == 1024 * 1024 * 1024
    monkeypatch.setenv("HLM_CHO_TRONG_TOI_THIEU_MB", "5")
    assert doc_cau_hinh().cho_trong_toi_thieu == 5 * 1024 * 1024
    monkeypatch.setenv("HLM_CHO_TRONG_TOI_THIEU_MB", "-1")
    with pytest.raises(RuntimeError):
        doc_cau_hinh()
