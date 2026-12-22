/**
 * Xuất file .hlm (UC-X1, UC-X2). Một định dạng cho cả xuất file, nhập file và lưu lên backend.
 * Kiểm cùng các luật như lúc nhập, để không bao giờ ghi ra file mà lúc mở lại bị từ chối.
 */
import { strToU8, zipSync, type Zippable } from 'fflate';
import { CAU_HINH } from '../cau-hinh.js';
import type { GoiMoHinh, IdChucNang } from '../khuon-module.js';
import { loiFile, soMB } from './bao-loi.js';
import { kiemTraManifest, type ManifestHlm } from './manifest.js';
import { duongDanHopLe } from './ten-tep.js';

const { fileHlm } = CAU_HINH;

export interface TuyChonXuat {
  readonly chucNang: IdChucNang;
  readonly goi: GoiMoHinh;
  /** Mẫu của học sinh, đường dẫn bên trong `samples/`. Chỉ ghi khi `kemDuLieuMau` là true. */
  readonly mau?: Readonly<Record<string, Uint8Array>>;
  /** Mặc định tắt (BR-X03, quy tắc 1.4): file nhỏ và không lộ giọng nói, hình ảnh. */
  readonly kemDuLieuMau?: boolean;
  readonly ngayTao?: Date;
  readonly phienBanUngDung?: string;
}

export function taoFileHlm(tuyChon: TuyChonXuat): Promise<Uint8Array> {
  try {
    return Promise.resolve(taoDongBo(tuyChon));
  } catch (loi) {
    return Promise.reject(loi as Error);
  }
}

function taoDongBo(tuyChon: TuyChonXuat): Uint8Array {
  const { chucNang, goi } = tuyChon;
  const ngayTao = tuyChon.ngayTao ?? new Date();
  const mau = tuyChon.kemDuLieuMau === true ? Object.entries(tuyChon.mau ?? {}) : [];
  const moHinh = Object.entries(goi.tep);
  if (moHinh.length === 0) throw loiFile('UC-X1', 'Chưa có mô hình để xuất. Hãy huấn luyện hoặc mở một mô hình trước.');
  if (goi.tenLop.length > fileHlm.soLopToiDa || goi.tenLop.some((t) => t.length === 0 || t.length > fileHlm.doDaiTenLopToiDa)) {
    throw loiFile(
      'UC-X1',
      `Tên lớp phải có chữ và dài tối đa ${fileHlm.doDaiTenLopToiDa} ký tự, tối đa ${fileHlm.soLopToiDa} lớp. Hãy sửa rồi xuất lại.`,
    );
  }

  const manifest: ManifestHlm = kiemTraManifest(
    {
      formatVersion: fileHlm.phienBanDinhDang,
      feature: chucNang,
      baseModel: goi.moHinhNen,
      classes: [...goi.tenLop],
      appVersion: tuyChon.phienBanUngDung ?? fileHlm.phienBanUngDung,
      createdAt: ngayTheoGioMay(ngayTao),
      hasSamples: mau.length > 0,
    },
    chucNang,
  );
  const toKhai = strToU8(JSON.stringify(manifest));
  if (toKhai.length > fileHlm.dungLuongManifestToiDa) throw loiFile('BR-X05', 'Tên các lớp quá dài để xuất.');

  const vao: Zippable = Object.create(null) as Zippable;
  vao['manifest.json'] = toKhai;
  let tongByte = toKhai.length;
  for (const [goc, cacTep] of [['model', moHinh], ['samples', mau]] as const) {
    for (const [duongDan, noiDung] of cacTep) {
      if (!duongDanHopLe(goc, duongDan)) throw loiFile('BR-X06', 'Tên tệp trong mô hình không hợp lệ.', duongDan);
      vao[`${goc}/${duongDan}`] = noiDung;
      tongByte += noiDung.length;
    }
  }
  if (1 + moHinh.length + mau.length > fileHlm.soTepToiDa || tongByte > fileHlm.dungLuongGiaiNenToiDa) {
    throw loiFile('BR-X05', 'Bài quá lớn để xuất. Thử bỏ bớt mẫu hoặc không kèm dữ liệu mẫu.');
  }

  const file = zipSync(vao, { level: 6, mtime: thoiGianTrongZip(ngayTao) });
  if (file.length > fileHlm.dungLuongNenToiDa) {
    throw loiFile('BR-X05', `Bài quá lớn để xuất (tối đa ${soMB(fileHlm.dungLuongNenToiDa)}). Thử không kèm dữ liệu mẫu.`);
  }
  return file;
}

/** Zip chỉ ghi được năm 1980 đến 2099; máy hết pin đồng hồ có thể báo năm 1970. */
function thoiGianTrongZip(ngay: Date): Date {
  const nam = ngay.getFullYear();
  if (Number.isNaN(nam) || nam < 1980) return new Date(1980, 0, 1);
  if (nam > 2099) return new Date(2099, 11, 31);
  return ngay;
}

/** BA 10.1 createdAt là ngày tạo theo giờ máy học sinh, không theo UTC (ở Việt Nam lệch 7 giờ). */
function ngayTheoGioMay(ngay: Date): string {
  const hai = (so: number) => String(so).padStart(2, '0');
  return `${ngay.getFullYear()}-${hai(ngay.getMonth() + 1)}-${hai(ngay.getDate())}`;
}
