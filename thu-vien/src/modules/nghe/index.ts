/** Dạy máy nghe (BA mục 6). Thu âm, đổi về 16 kHz một kênh, cắt mẫu 1 giây (P61); lớp và mẫu (P62); huấn luyện bằng YAMNet (P64); nghe thử (P65); xuất/nhập và tự lưu (P66). */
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
export {
  batDauNgheThu,
  giaiPhongMoHinhNghe,
  huanLuyenNghe,
  ngheThu,
  type KetQuaNgheThu,
  type MoHinhNghe,
  type NgheThuLienTuc,
  type TuyChonHuanLuyenNghe,
  type TuyChonNgheThuLienTuc,
} from './nghe-thu.js';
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
export { moduleNghe, TIEN_XU_LY_AM, type DuLieuModuleNghe } from './module.js';
export { KHOA_LOP_NGHE, taoBoTuLuuNghe, TIEN_TO_MAU_NGHE, type BoTuLuuNghe, type KetQuaKhoiPhucNghe } from './luu-tam.js';
