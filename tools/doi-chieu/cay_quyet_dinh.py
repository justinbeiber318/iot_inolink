"""Đối chiếu cây quyết định với scikit-learn (việc 2B.1, BA mục 7 tiêu chí 1).

Tạo các bộ dữ liệu có hạt giống, cho DecisionTreeClassifier(criterion='gini') học, rồi ghi nhãn và xác
suất từng dòng, cùng độ quan trọng của từng cột, ra thu-vien/tests/du-lieu/doi-chieu-cay.json để Vitest so mà không cần Python.

scikit-learn chia nút theo thứ tự cột ngẫu nhiên, nên khi có hai cách chia tốt ngang nhau thì cây đổi
theo random_state. Script học lại với 40 random_state và ghi mọi cây khác nhau cùng xác suất của chúng.
Cây TypeScript phải trùng hẳn một cây trong đó; ca chỉ có một cây là ca "ổn định".

Chạy ở gốc repo:
    python -m venv tools/doi-chieu/.venv
    tools/doi-chieu/.venv/Scripts/python -m pip install -r tools/doi-chieu/requirements.txt
    tools/doi-chieu/.venv/Scripts/python tools/doi-chieu/cay_quyet_dinh.py
"""

import json
import sys
from pathlib import Path

import numpy as np
import sklearn
from sklearn.tree import DecisionTreeClassifier

HAT_GIONG = 2026
SO_RANDOM_STATE = 40
RA = Path(__file__).resolve().parents[2] / "thu-vien" / "tests" / "du-lieu" / "doi-chieu-cay.json"


def so(v):
    return round(float(v), 1)


def tach_ro(rng):
    n = 60
    y = np.array([0] * 30 + [1] * 30)
    am = np.where(y == 0, rng.normal(60, 5, n), rng.normal(85, 5, n))
    gio = rng.normal(15, 6, n)
    x = [[so(a), so(g)] for a, g in zip(am, gio)]
    return [{"ten": "Độ ẩm", "kieu": "so"}, {"ten": "Gió", "kieu": "so"}], x, y, ["Có", "Không"]


def chong_lan(rng):
    n = 120
    y = rng.integers(0, 3, n)
    tam = np.array([[20, 70, 10], [23, 75, 12], [26, 72, 15]])
    x = [[so(v) for v in rng.normal(tam[k], [3, 6, 4])] for k in y]
    cot = [{"ten": t, "kieu": "so"} for t in ("Nhiệt độ", "Độ ẩm", "Gió")]
    return cot, x, y, ["Mưa nhỏ", "Mưa to", "Nắng"]


def dong_trung(rng):
    # Giá trị nguyên nhỏ nên nhiều dòng trùng hẳn nhau, có dòng trùng mà khác kết quả.
    goc = rng.integers(0, 4, (30, 2))
    x = np.vstack([goc, goc[:10]])
    y = np.concatenate([(goc.sum(axis=1) + rng.integers(0, 2, 30) > 3).astype(int), rng.integers(0, 2, 10)])
    return [{"ten": "Mây", "kieu": "so"}, {"ten": "Gió", "kieu": "so"}], x.astype(float).tolist(), y, ["Có", "Không"]


def cot_hang(rng):
    n = 50
    a = rng.normal(30, 8, n)
    b = rng.normal(5, 2, n)
    y = ((a > 30) ^ (rng.random(n) < 0.15)).astype(int)
    x = [[5.0, so(u), so(v)] for u, v in zip(a, b)]
    cot = [{"ten": t, "kieu": "so"} for t in ("Hằng", "Nhiệt độ", "Mây")]
    return cot, x, y, ["Có", "Không"]


def cot_chu(rng):
    n = 100
    troi = ["Mưa", "Nắng", "Âm u"]
    gio = ["Mạnh", "Nhẹ"]
    t = rng.integers(0, 3, n)
    g = rng.integers(0, 2, n)
    am = rng.normal(75, 12, n)
    nhiet = rng.normal(28, 4, n)
    diem = (t == 0) * 2 + (t == 2) * 1 + (g == 0) * 1 + (am > 80) * 1 + rng.random(n)
    y = (diem < 2.5).astype(int)
    x = [[troi[a], so(b), gio[c], so(d)] for a, b, c, d in zip(t, am, g, nhiet)]
    cot = [
        {"ten": "Trời", "kieu": "chu", "giaTri": troi},
        {"ten": "Độ ẩm", "kieu": "so"},
        {"ten": "Gió", "kieu": "chu", "giaTri": gio},
        {"ten": "Nhiệt độ", "kieu": "so"},
    ]
    return cot, x, y, ["Có", "Không"]


def xor(rng):
    # Lần chia đầu không làm Gini giảm, nhưng tầng sau tách sạch: scikit-learn vẫn chia ở gốc.
    # Học trên đủ 24 dòng, vì lấy 80% thì hai bên lệch nhau và Gini lại giảm.
    goc = [[0.0, 0.0], [0.0, 1.0], [1.0, 0.0], [1.0, 1.0]]
    x = [goc[i % 4] for i in range(24)]
    y = [int(a != b) for a, b in x]
    return [{"ten": "Mây", "kieu": "so"}, {"ten": "Gió", "kieu": "so"}], x, y, ["Có", "Không"]


def ma_hoa(cot_vao, x):
    """Giống maHoaDong bên TypeScript: cột chữ thành one-hot theo thứ tự giaTri."""
    ra = []
    for dong in x:
        hang = []
        for c, o in zip(cot_vao, dong):
            if c["kieu"] == "so":
                hang.append(float(o))
            else:
                hang.extend(1.0 if o == g else 0.0 for g in c["giaTri"])
        ra.append(hang)
    return np.array(ra)


def cau_truc(cay, nut=0):
    t = cay.tree_
    if t.children_left[nut] == -1:
        return {"la": True}
    return {
        "dacTrung": int(t.feature[nut]),
        "nguong": float(t.threshold[nut]),
        "trai": cau_truc(cay, int(t.children_left[nut])),
        "phai": cau_truc(cay, int(t.children_right[nut])),
    }


def xac_suat_day_du(cay, x, so_lop):
    p = np.zeros((len(x), so_lop))
    p[:, cay.classes_.astype(int)] = cay.predict_proba(x)
    return p


def mot_ca(ten, cot_vao, x, y, lop, do_sau, chi_so_hoc):
    xs = ma_hoa(cot_vao, x)
    cac_cay = {}
    bien_the = {}
    for rs in range(SO_RANDOM_STATE):
        cay = DecisionTreeClassifier(criterion="gini", max_depth=do_sau, random_state=rs)
        cay.fit(xs[chi_so_hoc], y[chi_so_hoc])
        cac_cay[json.dumps(cau_truc(cay))] = cay
        p = xac_suat_day_du(cay, xs, len(lop))
        bien_the[p.tobytes()] = p
    on_dinh = len(cac_cay) == 1
    return {
        "ten": f"{ten}-sau-{do_sau}",
        "doSau": do_sau,
        "cotVao": cot_vao,
        "x": x,
        "y": [int(v) for v in y],
        "lop": lop,
        "chiSoHoc": [int(i) for i in chi_so_hoc],
        "onDinh": on_dinh,
        "soCayKhacNhau": len(cac_cay),
        "cacCay": [json.loads(k) for k in cac_cay],
        # feature_importances_ của từng cây trong cacCay, cùng thứ tự (việc 2B.3).
        "doQuanTrong": [c.feature_importances_.tolist() for c in cac_cay.values()],
        "bienThe": [{"nhan": [int(v) for v in p.argmax(axis=1)], "xacSuat": p.tolist()} for p in bien_the.values()],
    }


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    rng = np.random.default_rng(HAT_GIONG)
    ca = []
    for ten, tao in (
        ("tach-ro", tach_ro),
        ("chong-lan", chong_lan),
        ("dong-trung", dong_trung),
        ("cot-hang", cot_hang),
        ("cot-chu", cot_chu),
        ("xor", xor),
    ):
        cot_vao, x, y, lop = tao(rng)
        y = np.asarray(y)
        chi_so_hoc = np.sort(rng.permutation(len(x))[: int(len(x) * 0.8)])
        if ten == "xor":
            chi_so_hoc = np.arange(len(x))
        for do_sau in (3, 4):
            ca.append(mot_ca(ten, cot_vao, x, y, lop, do_sau, chi_so_hoc))
    ket_qua = {
        "ghiChu": "Sinh bởi tools/doi-chieu/cay_quyet_dinh.py, đừng sửa tay.",
        "phienBan": {"scikit-learn": sklearn.__version__, "numpy": np.__version__},
        "ca": ca,
    }
    RA.write_text(json.dumps(ket_qua, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    for c in ca:
        print(c["ten"], "ổn định" if c["onDinh"] else f"{c['soCayKhacNhau']} cây, {len(c['bienThe'])} biến thể")


if __name__ == "__main__":
    main()
