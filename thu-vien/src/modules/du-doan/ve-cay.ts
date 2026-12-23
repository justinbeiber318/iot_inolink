/**
 * Cây để giao diện vẽ (UC-D4): danh sách nút phẳng, đánh số theo thứ tự trước như `duongDi` của
 * dự đoán, đủ mọi nhánh. Mỗi nút chia có câu hỏi có/không bằng tiếng Việt (P40). Thư viện không tự vẽ.
 */
import { lopCaoNhat, maHoaCot, tiLeLop, type CayQuyetDinh, type NutCay } from './cay-quyet-dinh.js';

export type CauHoi =
  | { readonly cot: string; readonly kieu: 'so'; readonly nguong: number; readonly nguongHienThi: number; readonly chu: string }
  | { readonly cot: string; readonly kieu: 'chu'; readonly giaTri: string; readonly chu: string };

export interface NutVe {
  readonly id: number;
  /** Gốc ở tầng 0. */
  readonly tang: number;
  readonly cha: number | null;
  /** Số dòng học rơi vào nút. */
  readonly soDong: number;
  readonly soMau: readonly number[];
  /** Kết quả chiếm nhiều nhất trong nút, cũng là kết quả đoán nếu là lá. */
  readonly lop: string;
  readonly xacSuat: readonly number[];
  /** null khi là lá. */
  readonly cauHoi: CauHoi | null;
  /** Nút con khi trả lời Có và Không; null khi là lá. */
  readonly co: number | null;
  readonly khong: number | null;
}

const VIET_SO = new Intl.NumberFormat('vi-VN', { useGrouping: false, maximumFractionDigits: 20 });

/**
 * Ngưỡng là trung điểm hai số float32 nên có đuôi lẻ (23,750000476...). Giữ 8 chữ số có nghĩa: đủ nằm
 * giữa hai giá trị kề nhau của float32, mà bỏ được đuôi lẻ.
 */
export function nguongGon(nguong: number): number {
  return Number(nguong.toPrecision(8));
}

export function cayDeVe(cay: CayQuyetDinh): NutVe[] {
  const ra: NutVe[] = [];
  const dacTrung = maHoaCot(cay.cotVao);
  const ve = (nut: NutCay, tang: number, cha: number | null): number => {
    const id = ra.length;
    const xacSuat = tiLeLop(nut.soMau);
    const chung = { id, tang, cha, soDong: nut.soMau.reduce((a, b) => a + b, 0), soMau: nut.soMau, lop: lopCaoNhat(cay.lop, xacSuat), xacSuat };
    if (nut.loai === 'la') {
      ra.push({ ...chung, cauHoi: null, co: null, khong: null });
      return id;
    }
    const dt = dacTrung[nut.dacTrung];
    // Cột số: hỏi "> ngưỡng?", Có là nhánh phải. Cột chữ (one-hot, ngưỡng 0,5): hỏi "là giá trị?", Có cũng là nhánh phải.
    const cauHoi: CauHoi =
      dt?.kieu === 'chu'
        ? { cot: dt.cot, kieu: 'chu', giaTri: dt.giaTri, chu: `${dt.cot} là "${dt.giaTri}"?` }
        : {
            cot: dt?.cot ?? '',
            kieu: 'so',
            nguong: nut.nguong,
            nguongHienThi: nguongGon(nut.nguong),
            chu: `${dt?.cot ?? ''} > ${VIET_SO.format(nguongGon(nut.nguong))}?`,
          };
    const viTri = ra.push({ ...chung, cauHoi, co: null, khong: null }) - 1;
    const khong = ve(nut.trai, tang + 1, id);
    const co = ve(nut.phai, tang + 1, id);
    ra[viTri] = { ...chung, cauHoi, co, khong };
    return id;
  };
  ve(cay.goc, 0, null);
  return ra;
}
