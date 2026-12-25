/** Mẫu âm và cài YAMNet từ đĩa cho các test Nghe cần mô hình nền. */
import { readFileSync } from 'node:fs';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { taoDuLieuNghe, themLopAm, themMauAm, type DuLieuNghe } from '../../../src/modules/nghe/du-lieu.js';

const THU_MUC = new URL('../../../../public-models/', import.meta.url);
export const GOC = '/mo-hinh-nen/';
const SO_DIEM = CAU_HINH.nghe.tanSoLayMau;

/** Đọc mô hình nền từ thư mục `public-models/` thay cho tải qua mạng. */
export function taiTep(url: string): Promise<ArrayBuffer> {
  const b = readFileSync(new URL(url.slice(GOC.length), THU_MUC));
  return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

/** Mẫu 1 giây: 0 tiếng ồn nhỏ, 1 tiếng trầm 150 Hz, 2 tiếng cao 2 kHz; nhiễu và tần số lệch theo hạt giống. */
export function mauAm(loai: 0 | 1 | 2, hat: number): { diem: Float32Array } {
  const diem = new Float32Array(SO_DIEM);
  let s = (hat * 2654435761 + loai * 97) >>> 0;
  const tan = loai === 1 ? 150 + hat * 3 : 2000 + hat * 20;
  for (let i = 0; i < SO_DIEM; i++) {
    s = (s * 1103515245 + 12345) >>> 0;
    const nhieu = (s / 2 ** 32 - 0.5) * 0.02;
    diem[i] = loai === 0 ? nhieu : 0.5 * Math.sin((2 * Math.PI * tan * i) / SO_DIEM) + nhieu;
  }
  return { diem };
}

/** Lớp nền có sẵn, thêm Trầm và Cao, mỗi lớp `soMau` mẫu. */
export function duLieuBaLop(soMau = 8): DuLieuNghe {
  let d = taoDuLieuNghe();
  d = themLopAm(d, 'Trầm');
  d = themLopAm(d, 'Cao');
  for (const loai of [0, 1, 2] as const) {
    d = themMauAm(
      d,
      loai,
      Array.from({ length: soMau }, (_, k) => mauAm(loai, k + 1)),
    );
  }
  return d;
}
