/**
 * Cửa duy nhất để web thật import thư viện. Mỗi chức năng chỉ mở ra ngoài qua đây.
 */
export { CAU_HINH, type CauHinh } from './chung/cau-hinh.js';
export {
  CAC_CHUC_NANG,
  ketQuaKiemTra,
  nemLoiNeuDaDung,
  type GoiMoHinh,
  type IdChucNang,
  type KetQuaKiemTra,
  type ModuleChucNang,
  type TienTrien,
} from './chung/khuon-module.js';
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
