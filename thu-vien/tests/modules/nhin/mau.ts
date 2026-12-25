/** Ảnh mẫu và cài MobileNet từ đĩa cho các test của Nhìn. */
import { readFileSync } from 'node:fs';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import type { AnhVuong } from '../../../src/chung/nhan-anh.js';
import { themAnh, themLopAnh, type DuLieuNhin } from '../../../src/modules/nhin/du-lieu.js';

const THU_MUC = new URL('../../../../public-models/', import.meta.url);
export const GOC = '/mo-hinh-nen/';
export const CANH = CAU_HINH.nhin.canhAnh;

/** Đọc mô hình nền từ thư mục `public-models/` thay cho tải qua mạng. */
export function taiTep(url: string): Promise<ArrayBuffer> {
  const b = readFileSync(new URL(url.slice(GOC.length), THU_MUC));
  return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

/** Ảnh một màu chủ đạo (0 đỏ, 1 lục, 2 lam) có nhiễu theo hạt giống, để ba lớp khác nhau rõ. */
export function anhMau(mau: 0 | 1 | 2, hat: number): AnhVuong {
  const diem = new Uint8Array(CANH * CANH * 3);
  let s = hat * 2654435761 + mau * 97;
  for (let i = 0; i < diem.length; i++) {
    s = (s * 1103515245 + 12345) >>> 0;
    const nhieu = s % 60;
    diem[i] = i % 3 === mau ? 180 + (nhieu % 60) : nhieu;
  }
  return { canh: CANH, diem };
}

export function duLieuBaLop(soAnh = 8): DuLieuNhin {
  let d: DuLieuNhin = [];
  (['Đỏ', 'Lục', 'Lam'] as const).forEach((ten, mau) => {
    d = themLopAnh(d, ten);
    d = themAnh(
      d,
      mau,
      Array.from({ length: soAnh }, (_, k) => anhMau(mau as 0 | 1 | 2, k + 1)),
    );
  });
  return d;
}
