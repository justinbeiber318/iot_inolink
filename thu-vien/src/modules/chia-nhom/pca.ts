/**
 * PCA nén mỗi mẫu xuống 2 số để vẽ lên mặt phẳng (BA mục 9). Chỉ để vẽ, K-means không dùng (quy tắc 5).
 * Kết quả như `PCA(n_components=2, svd_solver='full')` của scikit-learn, có thể ngược dấu từng trục (P43).
 * Tìm trục bằng phép quay Jacobi trên ma trận nhỏ hơn trong hai ma trận XᵀX (d × d) và XXᵀ (n × n),
 * nên dữ liệu ảnh nhiều cột mà ít mẫu vẫn nhanh. Hàm TypeScript thuần.
 */

export interface ThongSoPCA {
  readonly trungBinh: readonly number[];
  /** Hai trục chính, mỗi trục dài 1. Trục có phương sai 0 là toàn số 0. */
  readonly thanhPhan: readonly [readonly number[], readonly number[]];
}

/**
 * Trị riêng và vectơ riêng (cột của `vecto`) của ma trận đối xứng m × m, bằng phép quay Jacobi vòng.
 * Nhả một bước sau mỗi hàng p (khoảng m phép quay) để chạy được từng phần (P39).
 */
function* jacobi(a: Float64Array, m: number): Generator<void, { giaTri: number[]; vecto: Float64Array }, void> {
  const v = new Float64Array(m * m);
  for (let i = 0; i < m; i++) v[i * m + i] = 1;
  const o = (i: number, j: number) => a[i * m + j] ?? 0;
  let tongBinhPhuong = 0;
  for (let i = 0; i < m * m; i++) tongBinhPhuong += (a[i] ?? 0) ** 2;
  for (let vong = 0; vong < 100; vong++) {
    let ngoaiCheo = 0;
    for (let p = 0; p < m; p++) for (let q = p + 1; q < m; q++) ngoaiCheo += o(p, q) ** 2;
    if (ngoaiCheo <= 1e-30 * tongBinhPhuong || ngoaiCheo === 0) break;
    for (let p = 0; p < m; p++) {
      for (let q = p + 1; q < m; q++) {
        const apq = o(p, q);
        if (apq === 0) continue;
        const theta = (o(q, q) - o(p, p)) / (2 * apq);
        const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < m; k++) {
          const akp = o(k, p);
          const akq = o(k, q);
          a[k * m + p] = c * akp - s * akq;
          a[k * m + q] = s * akp + c * akq;
        }
        for (let k = 0; k < m; k++) {
          const apk = o(p, k);
          const aqk = o(q, k);
          a[p * m + k] = c * apk - s * aqk;
          a[q * m + k] = s * apk + c * aqk;
        }
        for (let k = 0; k < m; k++) {
          const vkp = v[k * m + p] ?? 0;
          const vkq = v[k * m + q] ?? 0;
          v[k * m + p] = c * vkp - s * vkq;
          v[k * m + q] = s * vkp + c * vkq;
        }
      }
      yield;
    }
  }
  return { giaTri: Array.from({ length: m }, (_, i) => o(i, i)), vecto: v };
}

/** Như svd_flip của scikit-learn: phần tử có trị tuyệt đối lớn nhất của mỗi trục là số dương. */
function latDau(truc: number[]): number[] {
  let lon = 0;
  truc.forEach((v, j) => {
    if (Math.abs(v) > Math.abs(truc[lon] ?? 0)) lon = j;
  });
  return (truc[lon] ?? 0) < 0 ? truc.map((v) => -v) : truc;
}

/** Học PCA từng bước: mỗi bước một hàng của ma trận XᵀX hoặc XXᵀ, hoặc một hàng phép quay Jacobi. */
export function* hocPCATungBuoc(x: readonly (readonly number[])[]): Generator<void, ThongSoPCA, void> {
  const n = x.length;
  const d = x[0]?.length ?? 0;
  const trungBinh = Array.from({ length: d }, (_, j) => x.reduce((s, r) => s + (r[j] ?? 0), 0) / n);
  const xc = x.map((r) => r.map((v, j) => v - (trungBinh[j] ?? 0)));
  const dungCot = d <= n;
  const m = dungCot ? d : n;
  const a = new Float64Array(m * m);
  for (let i = 0; i < m; i++) {
    for (let j = i; j < m; j++) {
      let s = 0;
      if (dungCot) for (let k = 0; k < n; k++) s += (xc[k]?.[i] ?? 0) * (xc[k]?.[j] ?? 0);
      else for (let k = 0; k < d; k++) s += (xc[i]?.[k] ?? 0) * (xc[j]?.[k] ?? 0);
      a[i * m + j] = s;
      a[j * m + i] = s;
    }
    yield;
  }
  const { giaTri, vecto } = yield* jacobi(a, m);
  const thuTu = giaTri.map((g, i) => ({ g, i })).sort((p, q) => q.g - p.g || p.i - q.i);
  const nho = 1e-12 * Math.max(1, Math.abs(thuTu[0]?.g ?? 0));
  const truc = (thu: number): number[] => {
    const { g, i } = thuTu[thu] ?? { g: 0, i: 0 };
    if (g <= nho) return new Array<number>(d).fill(0);
    const cot = Array.from({ length: m }, (_, k) => vecto[k * m + i] ?? 0);
    // Đi qua XXᵀ thì trục là Xᵀu chia √λ.
    const t = dungCot ? cot : Array.from({ length: d }, (_, j) => xc.reduce((s, r, k) => s + (r[j] ?? 0) * (cot[k] ?? 0), 0) / Math.sqrt(g));
    return latDau(t);
  };
  return { trungBinh, thanhPhan: [truc(0), truc(1)] };
}

export function hocPCA(x: readonly (readonly number[])[]): ThongSoPCA {
  const buoc = hocPCATungBuoc(x);
  for (;;) {
    const r = buoc.next();
    if (r.done === true) return r.value;
  }
}

/** Tọa độ 2 chiều của một mẫu, dùng trung bình và trục đã lưu (BR-G04). */
export function chieuPCA(ts: ThongSoPCA, dong: readonly number[]): [number, number] {
  const [t1, t2] = ts.thanhPhan;
  let a = 0;
  let b = 0;
  dong.forEach((v, j) => {
    const c = v - (ts.trungBinh[j] ?? 0);
    a += c * (t1[j] ?? 0);
    b += c * (t2[j] ?? 0);
  });
  return [a, b];
}
