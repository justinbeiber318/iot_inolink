/** Dạy máy đọc (DAC-TA-NHIN-DOC mục V): `moduleDoc` theo khuôn chung và các hàm bên dưới. */
export { CACH_CHUAN_HOA, moduleDoc, type DuLieuModuleDoc } from './module.js';
export { chuanHoaCau, PHIEN_BAN_TACH_TU, tachTu } from './tach-tu.js';
export {
  doiTenLop,
  goiYCotCauLop,
  kiemTraDuLieuDoc,
  nhapTuBang,
  suaCau,
  themCau,
  themLop,
  xoaCau,
  xoaLop,
  type ChonCotDoc,
  type DuLieuDoc,
  type KetQuaNhapCau,
  type LopCau,
} from './du-lieu.js';
export {
  docThu,
  giaiPhongMoHinhDoc,
  huanLuyenDoc,
  type KetQuaDocThu,
  type MoHinhDoc,
  type TuDuaVao,
  type TuyChonHuanLuyenDoc,
} from './doc-thu.js';
export { cauThanhDaySo, lapTuDien, type CauDaSo, type TuDien, type TuyChonTuDien } from './tu-dien.js';
