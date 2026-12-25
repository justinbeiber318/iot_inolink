// vi-du/nhin.ts: ảnh tải lên hay webcam → học → nhìn thử liên tục.
import {
  batDauNhinThu,
  huanLuyenNhin,
  nhanKhungHinh,
  nhanNhieuTepAnh,
  taoHatGiong,
  themAnh,
  themLopAnh,
  type DuLieuNhin,
  type NhinThuLienTuc,
} from '@huan-luyen-may/thu-vien';

export async function hocNhin(tepMeo: File[], tepCho: File[], dung: AbortSignal): Promise<DuLieuNhin> {
  let d: DuLieuNhin = themLopAnh(themLopAnh([], 'Mèo'), 'Chó');
  // Ảnh được thu về 224×224 ngay lúc nhận. File hỏng thì nằm trong loi, các file khác vẫn nhận.
  const meo = await nhanNhieuTepAnh(tepMeo, { tinHieuDung: dung });
  const cho = await nhanNhieuTepAnh(tepCho, { tinHieuDung: dung });
  d = themAnh(d, 0, meo.anh.map((a) => a.anh));
  d = themAnh(d, 1, cho.anh.map((a) => a.anh));
  return d;
}

export async function nhinThuWebcam(d: DuLieuNhin, video: HTMLVideoElement, dung: AbortSignal): Promise<NhinThuLienTuc> {
  // MobileNet chạy mỗi ảnh một lần; học lại chỉ chạy ảnh mới.
  const moHinh = await huanLuyenNhin(d, { hatGiong: taoHatGiong(), tinHieuDung: dung });
  return batDauNhinThu(moHinh, {
    layKhung: () => nhanKhungHinh(video),
    nguongTinCay: 0.8,
    khiCoKetQua: (kq) => console.log(kq.tenLopDungDau, kq.phanTram, kq.vuotNguong),
    khiLoi: (loi) => console.warn(loi.ma, loi.thongBao),
  }); // gọi .dung() trước khi giải phóng mô hình
}
