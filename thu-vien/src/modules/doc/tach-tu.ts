/**
 * Chuẩn hóa và tách từ cho Dạy máy đọc (BR-V04, P17, P41). Huấn luyện và đọc thử đều đi qua
 * `tachTu`, không có đường nào khác. Đổi cách chuẩn hóa hay tách thì tăng `PHIEN_BAN_TACH_TU`, vì
 * mô hình cũ lưu từ điển theo cách cũ (BR-V09).
 */

/** Lưu cùng từ điển trong file .hlm (BR-V09). */
export const PHIEN_BAN_TACH_TU = 1;

/** Ký tự ẩn (zero-width, BOM, điều khiển hướng chữ): bỏ hẳn để không tách đôi một tiếng. */
const KY_TU_AN = /\p{Cf}/gu;
/** Không phải chữ, dấu ghép hay chữ số thì coi như khoảng trắng. */
const KHONG_PHAI_CHU = /[^\p{L}\p{M}\p{N}]+/gu;

/**
 * NFC (dựng sẵn và tổ hợp ra cùng mã), bỏ ký tự ẩn, chữ thường, giữ dấu tiếng Việt, dấu câu và ký
 * hiệu thành khoảng trắng, gộp khoảng trắng. Dùng cả để so câu trùng (BR-V07).
 */
export function chuanHoaCau(cau: string): string {
  return cau
    .normalize('NFC')
    .replace(KY_TU_AN, '')
    .toLowerCase()
    .normalize('NFC')
    .replace(KHONG_PHAI_CHU, ' ')
    .trim();
}

/** Các tiếng theo thứ tự trong câu, rồi các cặp hai tiếng liền nhau ("học sinh"). Có thể lặp. */
export function tachTu(cau: string): string[] {
  const chuan = chuanHoaCau(cau);
  if (chuan === '') return [];
  const tieng = chuan.split(' ');
  const cap: string[] = [];
  for (let i = 0; i + 1 < tieng.length; i++) cap.push(`${tieng[i] ?? ''} ${tieng[i + 1] ?? ''}`);
  return [...tieng, ...cap];
}
