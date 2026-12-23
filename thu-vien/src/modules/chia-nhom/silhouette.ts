/**
 * Điểm silhouette (UC-G3): mỗi mẫu gần nhóm mình và xa nhóm khác tới đâu, từ −1 tới 1, lấy trung bình.
 * Như `silhouette_score` của scikit-learn: mẫu một mình một nhóm tính 0; cần từ 2 đến n − 1 nhóm, không
 * thì trả null. Tính đủ khoảng cách từng cặp, O(n² · số cột). Hàm TypeScript thuần.
 */

export function diemSilhouette(x: readonly (readonly number[])[], nhan: readonly number[]): number | null {
  const n = x.length;
  const cacNhom = [...new Set(nhan)];
  if (cacNhom.length < 2 || cacNhom.length > n - 1) return null;
  const viTri = new Map(cacNhom.map((c, i) => [c, i]));
  const soMau = cacNhom.map((c) => nhan.filter((v) => v === c).length);
  let tong = 0;
  for (let i = 0; i < n; i++) {
    const tongKc = new Array<number>(cacNhom.length).fill(0);
    const xi = x[i] ?? [];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const xj = x[j] ?? [];
      let s = 0;
      for (let k = 0; k < xi.length; k++) s += ((xi[k] ?? 0) - (xj[k] ?? 0)) ** 2;
      const c = viTri.get(nhan[j] ?? 0) ?? 0;
      tongKc[c] = (tongKc[c] ?? 0) + Math.sqrt(s);
    }
    const cua = viTri.get(nhan[i] ?? 0) ?? 0;
    const soCua = soMau[cua] ?? 0;
    if (soCua <= 1) continue;
    const a = (tongKc[cua] ?? 0) / (soCua - 1);
    let b = Number.POSITIVE_INFINITY;
    tongKc.forEach((t, c) => {
      if (c !== cua) b = Math.min(b, t / (soMau[c] ?? 1));
    });
    const lon = Math.max(a, b);
    if (lon > 0) tong += (b - a) / lon;
  }
  return tong / n;
}
