"""Kho file trên đĩa (P14, I8): chỉ nhận tên do server sinh, ghi qua tệp tạm."""

from pathlib import Path

import pytest

from app.luu_tru.file_dia import KhoFileDia, tao_ten_tep


def test_i8_ghi_doc_xoa_theo_ten_server_sinh(tmp_path: Path) -> None:
    kho = KhoFileDia(tmp_path / "hlm")
    ten = tao_ten_tep()
    kho.ghi(ten, b"abc")
    assert kho.doc(ten) == b"abc"
    assert sorted(p.name for p in (tmp_path / "hlm").iterdir()) == [ten]
    kho.xoa(ten)
    kho.xoa(ten)
    assert list((tmp_path / "hlm").iterdir()) == []


@pytest.mark.parametrize("ten", ["../ngoai.hlm", "..\\ngoai.hlm", "a.hlm", "0" * 32 + ".exe", "/etc/passwd", "0" * 32 + ".hlm/../x"])
def test_i8_tu_choi_ten_khong_do_server_sinh(tmp_path: Path, ten: str) -> None:
    kho = KhoFileDia(tmp_path / "hlm")
    for viec in (lambda: kho.ghi(ten, b"x"), lambda: kho.doc(ten), lambda: kho.xoa(ten)):
        with pytest.raises(ValueError):
            viec()
    assert list((tmp_path / "hlm").iterdir()) == []


def test_ghi_hong_giua_chung_khong_de_tep_tam(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    kho = KhoFileDia(tmp_path / "hlm")

    def dia_day(_: int) -> None:
        raise OSError("đĩa đầy")

    monkeypatch.setattr("app.luu_tru.file_dia.os.fsync", dia_day)
    with pytest.raises(OSError):
        kho.ghi(tao_ten_tep(), b"abc")
    assert list((tmp_path / "hlm").iterdir()) == []


def test_a4_dia_sap_day_thi_khong_ghi(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    import shutil
    from collections import namedtuple

    from app.luu_tru.file_dia import HetChoLuu

    DungLuong = namedtuple("DungLuong", "total used free")
    kho = KhoFileDia(tmp_path / "hlm", cho_trong_toi_thieu=1000)
    monkeypatch.setattr(shutil, "disk_usage", lambda _: DungLuong(10_000, 9_000, 1002))
    with pytest.raises(HetChoLuu):
        kho.ghi(tao_ten_tep(), b"abc")
    assert list((tmp_path / "hlm").iterdir()) == []
    monkeypatch.setattr(shutil, "disk_usage", lambda _: DungLuong(10_000, 5_000, 5_000))
    kho.ghi(tao_ten_tep(), b"abc")
    assert len(list((tmp_path / "hlm").iterdir())) == 1
