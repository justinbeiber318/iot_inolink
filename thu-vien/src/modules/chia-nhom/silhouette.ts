/**
 * Điểm silhouette (UC-G3): mỗi mẫu gần nhóm mình và xa nhóm khác tới đâu, từ −1 tới 1, lấy trung bình.
 * Như `silhouette_score` của scikit-learn: mẫu một mình một nhóm tính 0; cần từ 2 đến n − 1 nhóm, không
 * thì trả null. Cần khoảng cách từng cặp (n²), nên nhiều mẫu thì chấm trên một phần mẫu chọn theo hạt
 * giống, như tham số `sample_size` của scikit-learn (P45). Chạy được từng bước. Hàm TypeScript thuần.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { taoNgauNhien } from '../../chung/ngau-nhien.js';

type MaTran = readonly (readonly number[])[];

/** Các mẫu dùng để chấm: đủ cả nếu không quá giới hạn, không thì chọn ngẫu nhiên theo hạt giống, xếp tăng dần. */
export function chonMauSilhouette(soMau: number, hatGiong: number): number[] {
  const tatCa = Array.from({ length: soMau }, (_, i) => i);
  const toiDa = CAU_HINH.chiaNhom.silhouetteMauToiDa;
  if (soMau <= toiDa) return tatCa;
  const ngauNhien = taoNgauNhien(hatGiong);
  for (let i = 0; i < toiDa; i++) {
    const j = i + Math.floor(ngauNhien() * (soMau - i));
    [tatCa[i], tatCa[j]] = [tatCa[j] ?? 0, tatCa[i] ?? 0];
  }
  return tatCa.slice(0, toiDa).sort((a, b) => a - b);
}

/** Khoảng cách Euclid từng cặp, n × n. Mỗi bước một hàng. */
export function* maTranKhoangCachTungBuoc(x: MaTran): Generator<void, Float64Array, void> {
  const n = x.length;
  const kc = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    const xi = x[i] ?? [];
    for (let j = i + 1; j < n; j++) {
      const xj = x[j] ?? [];
      let s = 0;
      for (let k = 0; k < xi.length; k++) s += ((xi[k] ?? 0) - (xj[k] ?? 0)) ** 2;
      const d = Math.sqrt(s);
      kc[i * n + j] = d;
      kc[j * n + i] = d;
    }
    yield;
  }
  return kc;
}

/** Silhouette từ ma trận khoảng cách. Mỗi bước một mẫu. */
export function* silhouetteTungBuoc(kc: Float64Array, nhan: readonly number[]): Generator<void, number | null, void> {
  const n = nhan.length;
  const cacNhom = [...new Set(nhan)];
  if (cacNhom.length < 2 || cacNhom.length > n - 1) return null;
  const viTri = new Map(cacNhom.map((c, i) => [c, i]));
  const soMau = cacNhom.map((c) => nhan.filter((v) => v === c).length);
  let tong = 0;
  for (let i = 0; i < n; i++) {
    const tongKc = new Array<number>(cacNhom.length).fill(0);
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const c = viTri.get(nhan[j] ?? 0) ?? 0;
      tongKc[c] = (tongKc[c] ?? 0) + (kc[i * n + j] ?? 0);
    }
    const cua = viTri.get(nhan[i] ?? 0) ?? 0;
    const soCua = soMau[cua] ?? 0;
    if (soCua > 1) {
      const a = (tongKc[cua] ?? 0) / (soCua - 1);
      let b = Number.POSITIVE_INFINITY;
      tongKc.forEach((t, c) => {
        if (c !== cua) b = Math.min(b, t / (soMau[c] ?? 1));
      });
      const lon = Math.max(a, b);
      if (lon > 0) tong += (b - a) / lon;
    }
    yield;
  }
  return tong / n;
}

function chayHet<T>(buoc: Generator<void, T, void>): T {
  for (;;) {
    const r = buoc.next();
    if (r.done === true) return r.value;
  }
}

/** Silhouette trên đủ mọi mẫu, liền một mạch (dùng để đối chiếu và cho dữ liệu nhỏ). */
export function diemSilhouette(x: MaTran, nhan: readonly number[]): number | null {
  return chayHet(silhouetteTungBuoc(chayHet(maTranKhoangCachTungBuoc(x)), nhan));
}
