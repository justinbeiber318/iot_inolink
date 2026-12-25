/** Dạy máy nghe (BA mục 6). Thu âm, đổi về 16 kHz một kênh, cắt mẫu 1 giây (P61); lớp và mẫu (P62); huấn luyện bằng YAMNet (P64). */
export {
  catMau,
  doiTanSo,
  songAm,
  taoBoDoiTanSo,
  taoBoVe16kMono,
  ve16kMono,
  veMono,
  type BoDoiTanSo,
  type DoanAm,
} from './cat-mau.js';
export {
  doiTenLopAm,
  kiemTraDuLieuNghe,
  laLopNen,
  taoDuLieuNghe,
  themLopAm,
  themMauAm,
  xoaHetMauLop,
  xoaLopAm,
  xoaMauAm,
  type DuLieuNghe,
  type LopAm,
} from './du-lieu.js';
export { giaiPhongMoHinhNghe, huanLuyenNghe, type MoHinhNghe, type TuyChonHuanLuyenNghe } from './nghe-thu.js';
export { docWav, nhanDangTepAm, type AmNhieuKenh, type DinhDangAm } from './tep-am.js';
export {
  ghiMauAm,
  loiMicro,
  MOI_TRUONG_AM_TRINH_DUYET,
  nhanNhieuTepAm,
  nhanTepAm,
  type KetQuaNhanNhieuTepAm,
  type MoiTruongAm,
  type PhienThuAm,
  type TuyChonGhiMauAm,
  type TuyChonNhanNhieuTepAm,
} from './thu-am.js';
