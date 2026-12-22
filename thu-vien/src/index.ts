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
  baoCaoLoi,
  LoiHuanLuyenMay,
  loiDaDung,
  type BaoCaoLoi,
  type LoiDuLieu,
  type MaLoi,
  type ViTriLoi,
} from './chung/loi.js';
export {
  docFileHlm,
  taoFileHlm,
  type KetQuaNhap,
  type ManifestHlm,
  type TuyChonNhap,
  type TuyChonXuat,
} from './chung/hlm/index.js';
