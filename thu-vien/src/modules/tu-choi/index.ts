/** Dạy máy tự chơi (BA mục 8). Q-learning và khuôn module thêm ở 2A.2 đến 2A.4. */
export {
  datO,
  kiemTraBanCo,
  taoBanCo,
  timO,
  type BanCo,
  type KetQuaKiemTraBanCo,
  type LoaiO,
  type ViTri,
} from './ban-co.js';
export {
  CAC_HUONG,
  chayThu,
  huanLuyenQ,
  luatMacDinh,
  soBuocToiDa,
  thamSoMacDinh,
  type BangQ,
  type Huong,
  type KetQuaHuanLuyenQ,
  type KetThucLuot,
  type LuatThuong,
  type Luot,
  type ThamSoHoc,
  type TuyChonHuanLuyenQ,
} from './q-learning.js';
export { moduleTuChoi, type DuLieuTuChoi, type KetQuaTuChoi, type MoHinhTuChoi } from './module.js';
export { banDoTriNho, canhBaoBanDaDoi, soSanhBan, type OTriNho, type ThayDoiBan } from './tri-nho.js';
