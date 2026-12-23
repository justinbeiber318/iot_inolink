/**
 * Đọc một ô bảng thành số, dùng chung cho Dự đoán và Chia nhóm (P29). Nhận dấu phẩy thập phân kiểu Việt
 * Nam ("25,5"); số như "1.013" thì không đoán là một nghìn mười ba hay một phẩy không mười ba.
 */
import type { GiaTriO } from './doc-bang.js';

const DANG_SO = /^[+-]?\d+(?:[.,]\d+)?$/;
/** "1.013" hay "1,013": có thể là 1013 (dấu ngăn hàng nghìn) hoặc 1,013. "0.125" thì rõ. */
const MO_HO = /^[+-]?[1-9]\d{0,2}[.,]\d{3}$/;

/** Chữ như "1.013" mà không biết là một nghìn mười ba hay một phẩy không mười ba. */
export const laSoMoHo = (chu: string): boolean => MO_HO.test(chu);

/** Câu giải thích cho học sinh khi gặp số mơ hồ, ví dụ "máy không biết là 1013 hay 1,013 lẻ. …". */
export function giaiThichSoMoHo(chu: string): string {
  return `máy không biết là ${chu.replace(/[.,]/, '')} hay ${chu.replace('.', ',')} lẻ. Hãy ghi số không có dấu ngăn hàng nghìn.`;
}

/** Ô thành số nếu được, không thì null. */
export function docSo(o: GiaTriO): number | null {
  if (typeof o === 'number') return o;
  if (typeof o === 'string' && DANG_SO.test(o) && !MO_HO.test(o)) return Number(o.replace(',', '.'));
  return null;
}
