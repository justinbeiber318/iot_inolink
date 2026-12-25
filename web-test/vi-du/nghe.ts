// vi-du/nghe.ts: ghi mẫu 1 giây từ micro → học → nghe thử liên tục.
import {
  batDauNgheThu,
  ghiMauAm,
  huanLuyenNghe,
  loiMicro,
  taoDuLieuNghe,
  taoHatGiong,
  themLopAm,
  themMauAm,
  type DuLieuNghe,
  type NgheThuLienTuc,
} from '@huan-luyen-may/thu-vien';

/** Web thật tự xin quyền micro; thư viện không mở micro. */
export async function batMicro(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (loi) {
    throw loiMicro(loi); // câu chỉ cách cấp lại quyền và nhắc tải file thay micro
  }
}

export async function ghiVaoLop(d: DuLieuNghe, luong: MediaStream, tenLop: string, dung: AbortSignal): Promise<DuLieuNghe> {
  if (!d.some((l) => l.ten === tenLop)) d = themLopAm(d, tenLop);
  const mau = await ghiMauAm(luong, { tinHieuDung: dung, khiTienTrien: (t) => console.log(t) }); // 16 kHz, 1 giây
  return themMauAm(d, d.findIndex((l) => l.ten === tenLop), [mau]);
}

export async function ngheThu(d: DuLieuNghe, luong: MediaStream, dung: AbortSignal): Promise<NgheThuLienTuc> {
  const moHinh = await huanLuyenNghe(d, { hatGiong: taoHatGiong(), tinHieuDung: dung });
  return batDauNgheThu(moHinh, luong, {
    nguongTinCay: 0.8,
    khiCoKetQua: (kq) => console.log(kq.vuotNguong ? kq.tenLopDungDau : 'Máy chưa chắc chắn', kq.phanTram),
    khiLoi: (loi) => console.warn(loi.ma, loi.thongBao), // ví dụ micro không gửi tiếng (UC-N2)
  });
}

export const baiMoi = (): DuLieuNghe => taoDuLieuNghe(); // luôn có lớp "Tiếng ồn nền"
