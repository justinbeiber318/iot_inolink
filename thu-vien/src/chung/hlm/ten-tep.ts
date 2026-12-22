/**
 * Tên tệp bên trong file .hlm (BR-X06, NFR-10). Tên do người gửi file đặt, nên chỉ nhận
 * đúng ba chỗ: manifest.json, model/..., samples/..., không cho thoát ra ngoài hay đè prototype.
 */
import { CAU_HINH } from '../cau-hinh.js';

const DOAN_CAM = new Set(['', '.', '..', '__proto__', 'constructor', 'prototype']);
/** Ký tự điều khiển, gạch chéo ngược (đường dẫn Windows), hai chấm (ổ đĩa, luồng phụ NTFS). */
function coKyTuCam(ten: string): boolean {
  for (const kyTu of ten) {
    const ma = kyTu.codePointAt(0) ?? 0;
    if (ma < 0x20 || ma === 0x7f || kyTu === '\\' || kyTu === ':') return true;
  }
  return false;
}

export type LoaiTep =
  | { readonly loai: 'manifest' }
  | { readonly loai: 'thu-muc' }
  | { readonly loai: 'model' | 'samples'; readonly duongDan: string };

/** Phân loại một tên tệp bên trong .hlm. Trả `null` nếu tên không được phép. */
export function phanLoaiTenTep(ten: string): LoaiTep | null {
  if (ten === 'manifest.json') return { loai: 'manifest' };
  const { doDaiTenTepToiDa, doSauTenTepToiDa } = CAU_HINH.fileHlm;
  if (ten.length === 0 || ten.length > doDaiTenTepToiDa) return null;

  const laThuMuc = ten.endsWith('/');
  const than = laThuMuc ? ten.slice(0, -1) : ten;
  if (coKyTuCam(than)) return null;

  const doan = than.split('/');
  if (doan.length > doSauTenTepToiDa || doan.some((d) => DOAN_CAM.has(d))) return null;

  const [goc, ...con] = doan;
  if (goc !== 'model' && goc !== 'samples') return null;
  if (laThuMuc) return { loai: 'thu-muc' };
  if (con.length === 0) return null;
  return { loai: goc, duongDan: con.join('/') };
}

/** Đường dẫn mà module đưa vào khi xuất có hợp lệ trong `model/` hay `samples/` không. */
export function duongDanHopLe(goc: 'model' | 'samples', duongDan: string): boolean {
  const loai = phanLoaiTenTep(`${goc}/${duongDan}`);
  return loai !== null && loai.loai === goc;
}
