/**
 * Tờ khai manifest.json (BA 10.1). Chỉ nhận đúng các trường đã khai, đúng kiểu, có giới hạn
 * độ dài (BR-X06). Kiểm thêm chức năng (BR-X07) và mô hình nền (BR-X01).
 */
import { z } from 'zod';
import { CAU_HINH } from '../cau-hinh.js';
import { CAC_CHUC_NANG, TEN_CHUC_NANG, type IdChucNang } from '../khuon-module.js';
import { KHONG_HOP_LE, loiFile } from './bao-loi.js';

const { fileHlm } = CAU_HINH;

export const schemaManifest = z.strictObject({
  formatVersion: z.literal(fileHlm.phienBanDinhDang),
  feature: z.enum(CAC_CHUC_NANG),
  baseModel: z.string().min(1).max(64).nullable(),
  classes: z.array(z.string().min(1).max(fileHlm.doDaiTenLopToiDa)).max(fileHlm.soLopToiDa),
  appVersion: z.string().regex(/^[0-9A-Za-z.+-]{1,32}$/),
  createdAt: z.iso.date(),
  hasSamples: z.boolean(),
});

export type ManifestHlm = z.infer<typeof schemaManifest>;

/**
 * Kiểm tờ khai đã ở phiên bản hiện tại: cấu trúc, rồi chức năng, rồi mô hình nền (quy tắc 6).
 * Câu báo lỗi tự viết, không chép lỗi của Zod vì nó có thể trích nội dung file.
 */
export function kiemTraManifest(tho: unknown, chucNangMongDoi?: IdChucNang): ManifestHlm {
  const ketQua = schemaManifest.safeParse(tho);
  if (!ketQua.success) throw loiFile('BR-X06', `${KHONG_HOP_LE}: tờ khai bên trong sai cấu trúc.`);
  const manifest = ketQua.data;

  if (chucNangMongDoi !== undefined && manifest.feature !== chucNangMongDoi) {
    const ten = TEN_CHUC_NANG[manifest.feature];
    throw loiFile('BR-X07', `Đây là mô hình của ${ten}, hãy mở trong ${ten}.`);
  }

  const moHinhNenHopLe: readonly (string | null)[] = CAU_HINH.moHinhNen[manifest.feature];
  if (!moHinhNenHopLe.includes(manifest.baseModel)) {
    throw loiFile('BR-X01', 'Mô hình nền ghi trong file không khớp với ứng dụng này, nên không mở được.');
  }
  return manifest;
}
