/** Dạy máy dự đoán (BA mục 7). Khuôn module thêm ở 2B.3 đến 2B.5. */
export {
  chuanBiBangDuDoan,
  docSo,
  phanTichCot,
  type BangDuDoan,
  type CotDauVao,
  type KieuCot,
  type LuaChonCot,
  type ThongTinCot,
} from './kiem-tra-bang.js';
export {
  chiaHocKiemTra,
  duDoanCay,
  huanLuyenCay,
  huanLuyenCayTungPhan,
  maHoaCot,
  maHoaDong,
  xacSuatCay,
  xayCay,
  type CayQuyetDinh,
  type DacTrung,
  type DuDoanCay,
  type KetQuaCay,
  type NutCay,
  type NutChia,
  type NutLa,
  type TuyChonCay,
  type TuyChonChayCay,
} from './cay-quyet-dinh.js';
export {
  danhGiaCay,
  doQuanTrongCot,
  doQuanTrongDacTrung,
  type DongDanhGia,
  type KetQuaDanhGia,
  type MucQuanTrong,
} from './danh-gia.js';
export { cayDeVe, nguongGon, type CauHoi, type NutVe } from './ve-cay.js';
export { duDoanNgayMoi } from './du-doan-moi.js';
export { moduleDuDoan, type DuLieuDuDoan, type KetQuaDuDoanMoi, type MoHinhDuDoan } from './module.js';
