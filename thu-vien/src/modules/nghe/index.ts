/** Dạy máy nghe (BA mục 6). Thu âm, đổi về 16 kHz một kênh, cắt mẫu 1 giây (P61). */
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
export { docWav, nhanDangTepAm, type AmNhieuKenh, type DinhDangAm } from './tep-am.js';
export {
  ghiMauAm,
  MOI_TRUONG_AM_TRINH_DUYET,
  nhanNhieuTepAm,
  nhanTepAm,
  type KetQuaNhanNhieuTepAm,
  type MoiTruongAm,
  type PhienThuAm,
  type TuyChonGhiMauAm,
  type TuyChonNhanNhieuTepAm,
} from './thu-am.js';
