"""Kiểm file .hlm ở server: cùng luật với thư viện (BR-X04 đến BR-X06, BR-X01, P10, P27, quy tắc 7)."""

import io
import json
import struct
import zipfile

import pytest

from app.cau_hinh import DUNG_LUONG_MANIFEST_TOI_DA, DUNG_LUONG_NEN_TOI_DA, MB, SO_TEP_TOI_DA
from app.kiem_tra_hlm import LoiHlm, kiem_tra_hlm
from tests.conftest import doi_byte, manifest, mau, tao_zip


def ma_loi(du_lieu: bytes) -> str:
    with pytest.raises(LoiHlm) as loi:
        kiem_tra_hlm(du_lieu)
    assert "\\" not in loi.value.thong_bao and "/tmp" not in loi.value.thong_bao
    return loi.value.ma


@pytest.mark.parametrize(
    ("ten", "chuc_nang"),
    [("du-doan.hlm", "du-doan"), ("tu-choi.hlm", "tu-choi"), ("nghe-kem-mau.hlm", "nghe")],
)
def test_p27_nhan_file_do_thu_vien_tao(ten: str, chuc_nang: str) -> None:
    tt = kiem_tra_hlm(mau(ten))
    assert (tt.chuc_nang, tt.phien_ban) == (chuc_nang, 1)


def test_zip_tu_dung_hop_le() -> None:
    assert kiem_tra_hlm(tao_zip()).chuc_nang == "du-doan"


# ---------- BR-X05: dung lượng ----------


def test_br_x05_qua_50_mb_khi_nen() -> None:
    assert ma_loi(b"0" * (DUNG_LUONG_NEN_TOI_DA + 1)) == "BR-X05"


def test_br_x05_qua_2000_muc() -> None:
    tep = {f"model/{i}": b"" for i in range(SO_TEP_TOI_DA)}
    assert ma_loi(tao_zip(tep)) == "BR-X05"


def test_br_x05_khai_it_muc_ma_muc_luc_co_hon_2000_muc() -> None:
    du_lieu = bytearray(tao_zip({f"model/{i}": b"" for i in range(SO_TEP_TOI_DA)}))
    eocd = du_lieu.rindex(b"PK\x05\x06")
    du_lieu[eocd + 8 : eocd + 12] = struct.pack("<HH", 5, 5)
    assert ma_loi(bytes(du_lieu)) == "BR-X05"


def test_br_x05_zip_bomb_chan_truoc_khi_giai_nen() -> None:
    bom = tao_zip({"model/bom": bytes(201 * MB)})
    assert len(bom) < 1 * MB
    assert ma_loi(bom) == "BR-X05"


# ---------- BR-X06: cấu trúc zip ----------


def test_br_x06_khong_phai_zip() -> None:
    assert ma_loi(b"day khong phai file zip") == "BR-X06"


def test_br_x06_co_du_lieu_chen_truoc_zip() -> None:
    assert ma_loi(b"X" * 10 + tao_zip()) == "BR-X06"


def test_br_x06_crc_sai() -> None:
    du_lieu = tao_zip({"model/a": b"noi dung that"}, nen=zipfile.ZIP_STORED)
    assert ma_loi(doi_byte(du_lieu, b"noi dung that", b"noi dung GIA!")) == "BR-X06"


def test_br_x06_khai_kich_thuoc_nho_hon_that() -> None:
    du_lieu = bytearray(tao_zip({"model/a": b"abcdef"}, nen=zipfile.ZIP_STORED))
    # Sửa kích thước khai ở cả đầu mục và mục lục từ 6 xuống 3.
    for vi_tri in [i for i in range(len(du_lieu) - 4) if du_lieu[i : i + 4] in (b"PK\x03\x04", b"PK\x01\x02")]:
        dau = 18 if du_lieu[vi_tri + 2] == 3 else 20
        ten_dai = struct.unpack("<H", du_lieu[vi_tri + (26 if dau == 18 else 28) : vi_tri + (28 if dau == 18 else 30)])[0]
        ten = bytes(du_lieu[vi_tri + (30 if dau == 18 else 46) :][:ten_dai])
        if ten == b"model/a":
            du_lieu[vi_tri + dau : vi_tri + dau + 8] = struct.pack("<II", 3, 3)
    assert ma_loi(bytes(du_lieu)) == "BR-X06"


def test_br_x06_file_co_mat_khau() -> None:
    du_lieu = bytearray(tao_zip())
    for vi_tri in [i for i in range(len(du_lieu) - 4) if du_lieu[i : i + 4] == b"PK\x01\x02"]:
        du_lieu[vi_tri + 8] |= 0x1
    assert ma_loi(bytes(du_lieu)) == "BR-X06"


def test_br_x06_cach_nen_la() -> None:
    assert ma_loi(tao_zip(nen=zipfile.ZIP_BZIP2)) == "BR-X06"


@pytest.mark.parametrize("vi_tri", [20, 24, 42], ids=["co-nen", "co-giai-nen", "vi-tri-dau-muc"])
def test_br_x06_muc_luc_kieu_zip64(vi_tri: int) -> None:
    # Mục lục khai 0xFFFFFFFF là trỏ sang phần zip64; thư viện không nhận zip64 nên server cũng không.
    du_lieu = bytearray(tao_zip())
    dau = du_lieu.index(b"PK\x01\x02")
    du_lieu[dau + vi_tri : dau + vi_tri + 4] = b"\xff\xff\xff\xff"
    assert ma_loi(bytes(du_lieu)) == "BR-X06"


def test_br_x06_eocd_tro_sang_zip64() -> None:
    du_lieu = bytearray(tao_zip())
    eocd = du_lieu.rindex(b"PK\x05\x06")
    du_lieu[eocd + 10 : eocd + 12] = b"\xff\xff"
    assert ma_loi(bytes(du_lieu)) == "BR-X06"


@pytest.mark.parametrize(
    "ten",
    [
        "../ra-ngoai",
        "model/../../ra-ngoai",
        "model/__proto__",
        "model/constructor/x",
        "model/./x",
        "model//x",
        "khac/x",
        "model",
        "model/a:b",
        "/model/x",
        "model/" + "/".join(["a"] * 8),
        "model/" + "a" * 250,
    ],
)
def test_br_x06_ten_tep_khong_duoc_phep(ten: str) -> None:
    assert ma_loi(tao_zip({ten: b"x", "model/that": b"x"})) == "BR-X06"


@pytest.mark.parametrize(("ky_tu", "moi"), [("gach-cheo-nguoc", b"\\"), ("NUL", b"\x00"), ("dieu-khien", b"\x01")])
def test_br_x06_ten_co_ky_tu_cam_doc_tu_byte_tho(ky_tu: str, moi: bytes) -> None:
    # zipfile trên Windows tự đổi \ thành / và cắt tên ở NUL: phải đọc tên từ byte thô mới bắt được.
    du_lieu = tao_zip({"model/aQb": b"x"})
    assert ma_loi(doi_byte(du_lieu, b"model/aQb", b"model/a" + moi + b"b")) == "BR-X06", ky_tu


def test_br_x06_ten_khong_utf8_ma_khong_co_co_utf8() -> None:
    du_lieu = tao_zip({"model/aQb": b"x"})
    assert ma_loi(doi_byte(du_lieu, b"model/aQb", b"model/a\xe9b")) == "BR-X06"


def test_br_x06_hai_tep_trung_ten() -> None:
    bo_dem = io.BytesIO()
    with zipfile.ZipFile(bo_dem, "w") as zf, pytest.warns(UserWarning):
        zf.writestr("manifest.json", json.dumps(manifest()))
        zf.writestr("model/a", b"1")
        zf.writestr("model/a", b"2")
    assert ma_loi(bo_dem.getvalue()) == "BR-X06"


def test_br_x06_thieu_manifest() -> None:
    bo_dem = io.BytesIO()
    with zipfile.ZipFile(bo_dem, "w") as zf:
        zf.writestr("model/a", b"1")
    assert ma_loi(bo_dem.getvalue()) == "BR-X06"


def test_br_x06_khong_co_mo_hinh() -> None:
    assert ma_loi(tao_zip({"model/": b""})) == "BR-X06"


# ---------- Tờ khai ----------


def test_p27_manifest_qua_64_kb_cung_ma_voi_thu_vien() -> None:
    assert ma_loi(tao_zip(man=b" " * (DUNG_LUONG_MANIFEST_TOI_DA + 1))) == "BR-X05"


@pytest.mark.parametrize(
    ("mo_ta", "sua"),
    [
        ("trường lạ", {"them": 1}),
        ("chức năng lạ", {"feature": "ve"}),
        ("formatVersion là true", {"formatVersion": True}),
        ("formatVersion 0", {"formatVersion": 0}),
        ("hơn 100 lớp", {"classes": [f"L{i}" for i in range(101)]}),
        ("tên lớp 101 ký tự", {"classes": ["a" * 101]}),
        ("tên lớp trống", {"classes": [""]}),
        ("tên lớp 51 emoji (102 đơn vị UTF-16 như JavaScript)", {"classes": ["😀" * 51]}),
        ("appVersion lạ", {"appVersion": "1.0 beta"}),
        ("ngày không có thật", {"createdAt": "2026-02-30"}),
        ("ngày sai dạng", {"createdAt": "23/12/2026"}),
        ("khai có mẫu mà không có", {"hasSamples": True}),
        ("baseModel quá dài", {"baseModel": "x" * 65}),
    ],
)
def test_br_x06_manifest_sai(mo_ta: str, sua: dict[str, object]) -> None:
    assert ma_loi(tao_zip(man=manifest(**sua))) == "BR-X06", mo_ta


def test_p27_ten_lop_50_emoji_vua_du() -> None:
    assert kiem_tra_hlm(tao_zip(man=manifest(classes=["😀" * 50]))).chuc_nang == "du-doan"


@pytest.mark.parametrize("tho", [b'{"a":' * 3000 + b"1" + b"}" * 3000, b"[" * 5000 + b"]" * 5000])
def test_br_x06_manifest_long_qua_sau_khong_lam_sap(tho: bytes) -> None:
    assert len(tho) < DUNG_LUONG_MANIFEST_TOI_DA
    assert ma_loi(tao_zip(man=tho)) == "BR-X06"


@pytest.mark.parametrize("sua", [{"appVersion": "0.1.0\n"}, {"createdAt": "2026-12-23\n"}])
def test_br_x06_xuong_dong_cuoi_chuoi_khong_lot(sua: dict[str, object]) -> None:
    assert ma_loi(tao_zip(man=manifest(**sua))) == "BR-X06"


def test_br_x06_manifest_co_nan() -> None:
    assert ma_loi(tao_zip(man=b'{"formatVersion": NaN}')) == "BR-X06"


def test_br_x06_co_mau_ma_khai_khong() -> None:
    assert ma_loi(tao_zip({"model/a": b"1", "samples/Có/1.wav": b"1"})) == "BR-X06"


def test_br_x04_file_moi_hon_ung_dung() -> None:
    assert ma_loi(tao_zip(man=manifest(formatVersion=2))) == "BR-X04"


def test_br_x01_mo_hinh_nen_khong_khop_chuc_nang() -> None:
    assert ma_loi(tao_zip(man=manifest(baseModel="yamnet-v1"))) == "BR-X01"
