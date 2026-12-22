/**
 * Chuyển file định dạng cũ lên định dạng hiện tại (BR-X04, quy tắc 6). Mỗi lần đổi cấu trúc
 * file thì tăng `phienBanDinhDang` trong cau-hinh.ts và thêm một bước n → n+1 vào CAC_BUOC_NANG.
 */
import { z } from 'zod';
import { CAU_HINH } from '../cau-hinh.js';
import { KHONG_HOP_LE, loiFile } from './bao-loi.js';

export interface NoiDungFile {
  readonly manifest: Readonly<Record<string, unknown>>;
  readonly tep: ReadonlyMap<string, Uint8Array>;
}

/** Bước n chuyển file từ phiên bản n lên n + 1. Bản 1 là bản đầu tiên nên chưa có bước nào. */
export const CAC_BUOC_NANG: Readonly<Record<number, (f: NoiDungFile) => NoiDungFile>> = Object.freeze({});

const schemaPhienBan = z.object({ formatVersion: z.int().min(1) });

export function nangPhienBan<T extends { readonly manifest: Readonly<Record<string, unknown>> }>(
  file: T,
  phienBanHienTai: number,
  cacBuoc: Readonly<Record<number, (f: T) => T>>,
): T {
  const doc = schemaPhienBan.safeParse(file.manifest);
  if (!doc.success) throw loiFile('BR-X06', `${KHONG_HOP_LE}: thiếu phiên bản định dạng.`);

  let phienBan = doc.data.formatVersion;
  if (phienBan > phienBanHienTai) {
    throw loiFile('BR-X04', 'File này được tạo bởi phiên bản ứng dụng mới hơn. Hãy cập nhật ứng dụng rồi mở lại.');
  }
  let ket = file;
  while (phienBan < phienBanHienTai) {
    const buoc = Object.hasOwn(cacBuoc, phienBan) ? cacBuoc[phienBan] : undefined;
    if (buoc === undefined) throw loiFile('BR-X04', 'File này thuộc phiên bản quá cũ, ứng dụng không mở được nữa.');
    ket = buoc(ket);
    phienBan += 1;
  }
  return ket;
}

export function nangLenBanHienTai(file: NoiDungFile): NoiDungFile {
  return nangPhienBan(file, CAU_HINH.fileHlm.phienBanDinhDang, CAC_BUOC_NANG);
}
