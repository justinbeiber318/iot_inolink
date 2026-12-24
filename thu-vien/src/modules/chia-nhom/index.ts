/** Dạy máy tự chia nhóm (BA mục 9). Khuôn module, ảnh và xuất nhập thêm ở 2E.2 đến 2E.4. */
export { apChuanHoa, hocChuanHoa, type ThongSoChuanHoa } from './chuan-hoa.js';
export { chonTamBanDau, chonTamBanDauTungBuoc, kiemTraK, kMeans, kMeansTungVong, nhomGanNhat, soMauKhacNhau, type KetQuaKMeans } from './k-means.js';
export { chieuPCA, hocPCA, type ThongSoPCA } from './pca.js';
export { diemSilhouette } from './silhouette.js';
export { chuanBiBangChiaNhom, type BangChiaNhom, type LuaChonCotChiaNhom } from './du-lieu.js';
export {
  chiaNhom,
  chiaNhomAnh,
  chonKTot,
  dacTrungAnh,
  goiYK,
  goiYKAnh,
  loiQuaNhieuAnh,
  type AnhCoTen,
  type DuLieuChiaNhom,
  type DuLieuChiaNhomAnh,
  type GoiYK,
  type KetQuaChiaNhom,
  type TuyChonChiaNhom,
} from './chia.js';
export { datTenNhom, xepAnhMoi, xepMauMoi, type XepMau } from './nhom.js';
export { moduleChiaNhom, type DuLieuModuleChiaNhom, type KetQuaXepMau, type MauMoiChiaNhom, type MoHinhChiaNhom } from './module.js';
