"""Đối chiếu Chia nhóm với scikit-learn (việc 2E.1, BA mục 9 tiêu chí 1).

Với mỗi bộ dữ liệu có hạt giống: StandardScaler, KMeans (n_init=1, init là tâm chung, algorithm='lloyd',
tol=0), PCA (n_components=2, svd_solver='full'), silhouette_score. Ghi ra
thu-vien/tests/du-lieu/doi-chieu-chia-nhom.json để Vitest so mà không cần Python.

Chạy ở gốc repo (cài venv: xem cay_quyet_dinh.py):
    tools/doi-chieu/.venv/Scripts/python -I tools/doi-chieu/chia_nhom.py
"""

import json
import sys
from pathlib import Path

import numpy as np
import sklearn
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

HAT_GIONG = 2027
RA = Path(__file__).resolve().parents[2] / "thu-vien" / "tests" / "du-lieu" / "doi-chieu-chia-nhom.json"


def tach_ro(rng):
    tam = np.array([[0, 0], [10, 0], [5, 9]])
    x = np.vstack([rng.normal(t, 1.0, (15, 2)) for t in tam])
    return x, 3


def chong_lan(rng):
    tam = np.array([[0, 0, 0], [2, 1, 0], [1, 2, 1], [3, 3, 2]])
    x = np.vstack([rng.normal(t, 1.2, (12, 3)) for t in tam])
    return x, 4


def dong_trung(rng):
    goc = rng.integers(0, 5, (12, 2)).astype(float)
    x = np.vstack([goc, goc[:8], goc[:4]])
    return x, 3


def cot_hang(rng):
    x = np.column_stack([np.full(30, 7.0), rng.normal(20, 5, 30), rng.normal(0, 1, 30)])
    return x, 2


def cot_chu(rng):
    # Cột chữ 3 giá trị đã mã hóa one-hot (0/1), cạnh hai cột số.
    loai = rng.integers(0, 3, 36)
    one_hot = np.eye(3)[loai]
    so = rng.normal(loai[:, None] * 3.0, 1.0, (36, 2))
    return np.column_stack([so, one_hot]), 3


def nhieu_chieu(rng):
    # Số cột nhiều hơn số mẫu, như đặc trưng ảnh MobileNet.
    tam = rng.normal(0, 3, (2, 40))
    x = np.vstack([rng.normal(t, 1.0, (12, 40)) for t in tam])
    return x, 2


def mot_ca(ten, x, k, rng):
    bo_chuan = StandardScaler().fit(x)
    xs = bo_chuan.transform(x)
    # Tâm ban đầu: k dòng khác nhau của dữ liệu đã chuẩn hóa.
    _, vi_tri_rieng = np.unique(xs, axis=0, return_index=True)
    chon = rng.choice(np.sort(vi_tri_rieng), k, replace=False)
    tam_dau = xs[chon]
    km = KMeans(n_clusters=k, init=tam_dau, n_init=1, algorithm="lloyd", tol=0, max_iter=300).fit(xs)
    pca = PCA(n_components=2, svd_solver="full").fit(xs)
    return {
        "ten": ten,
        "x": x.tolist(),
        "k": k,
        "trungBinh": bo_chuan.mean_.tolist(),
        "doLech": bo_chuan.scale_.tolist(),
        "tamBanDau": tam_dau.tolist(),
        "nhan": km.labels_.tolist(),
        "tam": km.cluster_centers_.tolist(),
        "soVong": int(km.n_iter_),
        "quanTinh": float(km.inertia_),
        "pcaToaDo": pca.transform(xs).tolist(),
        "silhouette": float(silhouette_score(xs, km.labels_)),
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
        ("nhieu-chieu", nhieu_chieu),
    ):
        x, k = tao(rng)
        ca.append(mot_ca(ten, x, k, rng))
    ket_qua = {
        "ghiChu": "Sinh bởi tools/doi-chieu/chia_nhom.py, đừng sửa tay.",
        "phienBan": {"scikit-learn": sklearn.__version__, "numpy": np.__version__},
        "ca": ca,
    }
    RA.write_text(json.dumps(ket_qua, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    for c in ca:
        print(c["ten"], "k =", c["k"], "vòng", c["soVong"], "silhouette", round(c["silhouette"], 4))


if __name__ == "__main__":
    main()
