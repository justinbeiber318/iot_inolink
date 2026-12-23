/**
 * Cửa duy nhất để web thật import thư viện. Mỗi chức năng chỉ mở ra ngoài qua đây.
 */
export { CAU_HINH, type CauHinh } from './chung/cau-hinh.js';
export {
  CAC_CHUC_NANG,
  TEN_CHUC_NANG,
  ketQuaKiemTra,
  nemLoiNeuDaDung,
  type GoiMoHinh,
  type IdChucNang,
  type KetQuaKiemTra,
  type ModuleChucNang,
  type TienTrien,
} from './chung/khuon-module.js';
export {
  chayTungPhan,
  dieuTietTienTrien,
  nhuongLuot,
  taoPhienHuanLuyen,
  type ModuleHuanLuyen,
  type PhienHuanLuyen,
  type TrangThaiPhien,
  type TuyChonChayTungPhan,
  type TuyChonDieuTiet,
  type TuyChonPhien,
} from './chung/chay-nen.js';
export {
  kiemTraCauHinhMay,
  type KetQuaCauHinhMay,
  type KhaNangMay,
  type MoiTruongMay,
} from './chung/kiem-tra-may.js';
export {
  backendDangDung,
  datLaiLopMl,
  khoiDongBackend,
  thongTinBoNho,
  THU_TU_BACKEND,
  type KetQuaBackend,
  type LanThuBackend,
  type LyDoBackendHong,
  type TenBackend,
  type TuyChonBackend,
} from './ml/backend.js';
export {
  CAC_MO_HINH_NEN,
  caiDatMoHinhNen,
  napMoHinhNen,
  type BoDemMoHinh,
  type CaiDatMoHinhNen,
  type MaMoHinhNen,
  type MoTaMoHinhNen,
  type TepMoHinh,
  type ThongTinMoHinhNen,
  type TuyChonNap,
} from './ml/mo-hinh-nen.js';
export {
  baoCaoLoi,
  LoiHuanLuyenMay,
  loiDaDung,
  type BaoCaoLoi,
  type LoiDuLieu,
  type MaLoi,
  type ViTriLoi,
} from './chung/loi.js';
export { docBang, taoBang, tenO, type Bang, type GiaTriO } from './chung/doc-bang.js';
export { KhoBai, moKho, type TinhTrangKho, type TrangThaiXuat, type TuyChonKho } from './chung/luu-tru/index.js';
export {
  chuanBiBangDuDoan,
  phanTichCot,
  type BangDuDoan,
  type CotDauVao,
  type KieuCot,
  type LuaChonCot,
  type ThongTinCot,
} from './modules/du-doan/index.js';
export {
  CAC_HUONG,
  chayThu,
  datO,
  huanLuyenQ,
  kiemTraBanCo,
  luatMacDinh,
  soBuocToiDa,
  taoBanCo,
  thamSoMacDinh,
  timO,
  type BanCo,
  type BangQ,
  type Huong,
  type KetQuaHuanLuyenQ,
  type KetQuaKiemTraBanCo,
  type KetThucLuot,
  type LoaiO,
  type LuatThuong,
  type Luot,
  type ThamSoHoc,
  type TuyChonHuanLuyenQ,
  type ViTri,
  banDoTriNho,
  canhBaoBanDaDoi,
  moduleTuChoi,
  type DuLieuTuChoi,
  type KetQuaTuChoi,
  type MoHinhTuChoi,
  soSanhBan,
  type OTriNho,
  type ThayDoiBan,
} from './modules/tu-choi/index.js';
export {
  docFileHlm,
  taoFileHlm,
  type KetQuaNhap,
  type ManifestHlm,
  type TuyChonNhap,
  type TuyChonXuat,
} from './chung/hlm/index.js';
