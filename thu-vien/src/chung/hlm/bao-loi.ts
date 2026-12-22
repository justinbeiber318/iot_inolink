import { LoiHuanLuyenMay, type MaLoi } from '../loi.js';

const DO_DAI_TEN_TEP_BAO = 100;

/** Lỗi khi đọc hay ghi file .hlm. Tên tệp lấy từ file lạ nên cắt ngắn trước khi đưa vào vị trí. */
export function loiFile(ma: MaLoi, thongBao: string, tenTep?: string): LoiHuanLuyenMay {
  return new LoiHuanLuyenMay({
    ma,
    thongBao,
    ...(tenTep === undefined ? {} : { viTri: { tep: tenTep.slice(0, DO_DAI_TEN_TEP_BAO) } }),
  });
}

export const KHONG_HOP_LE = 'File này không phải file .hlm hợp lệ';

const MB = 1024 * 1024;

/** Số byte thành chữ cho học sinh, ví dụ 52428800 → "50 MB" (P10, P16: số lấy từ cau-hinh.ts). */
export const soMB = (soByte: number): string => `${Math.round(soByte / MB)} MB`;

/** Số có dấu chấm ngăn hàng nghìn kiểu Việt Nam, ví dụ 2000 → "2.000". */
export const soVN = (so: number): string => String(so).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
