/**
 * Chuẩn hóa bảng số trước khi chia nhóm (BR-G03), giống `StandardScaler` của scikit-learn: trừ trung bình,
 * chia độ lệch chuẩn tính trên n. Cột hằng số chia cho 1 thay vì 0. Thông số lưu cùng mô hình để mẫu mới
 * chuẩn hóa đúng cách cũ (BR-G04). Hàm TypeScript thuần.
 */

export interface ThongSoChuanHoa {
  readonly trungBinh: readonly number[];
  /** Độ lệch chuẩn từng cột; cột hằng số là 1. */
  readonly doLech: readonly number[];
}

/** Như `_is_constant_feature` của scikit-learn: phương sai chỉ còn là sai số làm tròn thì coi là hằng số. */
function laHangSo(phuongSai: number, trungBinh: number, n: number): boolean {
  const eps = Number.EPSILON;
  return phuongSai <= n * eps * phuongSai + (n * trungBinh * eps) ** 2;
}

export function hocChuanHoa(x: readonly (readonly number[])[]): ThongSoChuanHoa {
  const n = x.length;
  const d = x[0]?.length ?? 0;
  // Một lượt qua các dòng cho mỗi tổng; cộng theo đúng thứ tự dòng như trước.
  const tong = new Array<number>(d).fill(0);
  for (const dong of x) for (let j = 0; j < d; j++) tong[j] = (tong[j] ?? 0) + (dong[j] ?? 0);
  const trungBinh = tong.map((t) => t / n);
  const binhPhuong = new Array<number>(d).fill(0);
  for (const dong of x) for (let j = 0; j < d; j++) binhPhuong[j] = (binhPhuong[j] ?? 0) + ((dong[j] ?? 0) - (trungBinh[j] ?? 0)) ** 2;
  const doLech = trungBinh.map((tb, j) => {
    const phuongSai = (binhPhuong[j] ?? 0) / n;
    return laHangSo(phuongSai, tb, n) ? 1 : Math.sqrt(phuongSai);
  });
  return { trungBinh, doLech };
}

/** Huấn luyện và mẫu mới dùng chung hàm này (quy tắc 4). */
export function apChuanHoa(ts: ThongSoChuanHoa, dong: readonly number[]): number[] {
  return dong.map((v, j) => (v - (ts.trungBinh[j] ?? 0)) / (ts.doLech[j] ?? 1));
}
