/**
 * Từ điển của Dạy máy đọc và cách biến câu thành dãy số (BR-V04, BR-V05, BR-V06, P41).
 * Hàm TypeScript thuần, không đụng TF.js (quy tắc 3).
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { PHIEN_BAN_TACH_TU, tachTu } from './tach-tu.js';

export interface TuDien {
  /** Phiên bản bộ tách từ đã dùng để lập (BR-V09). */
  readonly phienBanTachTu: number;
  /** Mục thứ i ứng với số thứ i trong dãy số của câu. */
  readonly muc: readonly string[];
}

export interface TuyChonTuDien {
  /** Mặc định BR-V05. */
  readonly toiDa?: number;
}

/** So theo mã ký tự, không theo ngôn ngữ trình duyệt, để mọi máy ra cùng một thứ tự. */
const soMa = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Giữ tối đa `toiDa` mục có mặt trong nhiều câu nhất (đếm số câu, không đếm số lần lặp trong một câu).
 * Bằng nhau thì xếp theo mã ký tự, nên thứ tự câu mẫu không làm đổi từ điển.
 */
export function lapTuDien(cacCau: readonly string[], tuyChon: TuyChonTuDien = {}): TuDien {
  const toiDa = tuyChon.toiDa ?? CAU_HINH.doc.tuDienToiDa;
  // Map, không dùng object thường: chữ như "constructor" là mục hợp lệ.
  const soCau = new Map<string, number>();
  for (const cau of cacCau) {
    for (const muc of new Set(tachTu(cau))) soCau.set(muc, (soCau.get(muc) ?? 0) + 1);
  }
  const muc = [...soCau]
    .sort(([a, na], [b, nb]) => nb - na || soMa(a, b))
    .slice(0, toiDa)
    .map(([m]) => m);
  return Object.freeze({ phienBanTachTu: PHIEN_BAN_TACH_TU, muc: Object.freeze(muc) });
}

export interface CauDaSo {
  /** Dài bằng từ điển: 1 nếu câu có mục đó, 0 nếu không. */
  readonly vecto: Float32Array;
  /** Chỉ số các mục có trong câu, tăng dần. Rỗng là câu toàn từ lạ (BR-V06). */
  readonly cacMuc: readonly number[];
}

const chiSoTheoTuDien = new WeakMap<TuDien, ReadonlyMap<string, number>>();

function chiSo(tuDien: TuDien): ReadonlyMap<string, number> {
  let bang = chiSoTheoTuDien.get(tuDien);
  if (bang === undefined) {
    bang = new Map(tuDien.muc.map((m, i) => [m, i]));
    chiSoTheoTuDien.set(tuDien, bang);
  }
  return bang;
}

/** Một hàm cho cả huấn luyện và đọc thử (BR-V04). */
export function cauThanhDaySo(cau: string, tuDien: TuDien): CauDaSo {
  const bang = chiSo(tuDien);
  const vecto = new Float32Array(tuDien.muc.length);
  const coMat = new Set<number>();
  for (const muc of tachTu(cau)) {
    const i = bang.get(muc);
    if (i !== undefined) {
      vecto[i] = 1;
      coMat.add(i);
    }
  }
  return { vecto, cacMuc: [...coMat].sort((a, b) => a - b) };
}
