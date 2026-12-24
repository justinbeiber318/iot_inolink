/**
 * Đặt tên nhóm (UC-G4) và xếp mẫu mới vào nhóm (UC-G2 bước 7) sau khi đã chia (P45). Mẫu mới chuẩn hóa
 * và chiếu PCA bằng thông số đã lưu (BR-G04). Tên nhóm là dữ liệu học sinh: không ghi log. Hàm thuần.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import type { GiaTriO } from '../../chung/doc-bang.js';
import { docSo, giaiThichSoMoHo, laSoMoHo } from '../../chung/doc-so.js';
import { ketQuaKiemTra, type KetQuaKiemTra } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import type { AnhVuong } from '../../chung/nhan-anh.js';
import { dacTrungAnh, type KetQuaChiaNhom, type TuyChonChiaNhom } from './chia.js';
import { apChuanHoa } from './chuan-hoa.js';
import { nhomGanNhat } from './k-means.js';
import { chieuPCA } from './pca.js';

const CN = CAU_HINH.chiaNhom;
const soSanh = (ten: string) => ten.normalize('NFC').toLocaleLowerCase('vi');

/** Đổi tên nhóm thứ `viTri`. Lỗi thì `tenNhom` là null và tên cũ giữ nguyên. */
export function datTenNhom(tenNhom: readonly string[], viTri: number, tenMoi: string): { ketQua: KetQuaKiemTra; tenNhom: string[] | null } {
  const loi = (thongBao: string) => ({ ketQua: ketQuaKiemTra([{ ma: 'UC-G4', thongBao }]), tenNhom: null });
  if (!Number.isInteger(viTri) || viTri < 0 || viTri >= tenNhom.length) return loi('Nhóm này không có.');
  const ten = tenMoi.trim().normalize('NFC');
  if (ten === '') return loi('Tên nhóm không được để trống.');
  if ([...ten].length > CN.doDaiTenNhomToiDa) return loi(`Tên nhóm dài tối đa ${CN.doDaiTenNhomToiDa} ký tự.`);
  if (tenNhom.some((t, i) => i !== viTri && soSanh(t) === soSanh(ten))) return loi(`Đã có nhóm tên "${ten}". Hãy đặt tên khác.`);
  return { ketQua: ketQuaKiemTra([]), tenNhom: tenNhom.map((t, i) => (i === viTri ? ten : t)) };
}

export interface XepMau {
  readonly nhom: number;
  readonly tenNhom: string;
  /** Vị trí trên mặt phẳng PCA, để vẽ cùng các chấm cũ. */
  readonly toaDo: [number, number];
  /** Khoảng cách tới từng tâm, trong không gian đã chuẩn hóa. */
  readonly khoangCach: number[];
}

type MoHinhXep = Pick<KetQuaChiaNhom, 'cot' | 'chuanHoa' | 'pca' | 'tam' | 'tenNhom'>;

/** Xếp một mẫu đã thành dãy số (giá trị gốc, chưa chuẩn hóa). */
function xepSo(moHinh: MoHinhXep, so: readonly number[]): XepMau {
  const x = apChuanHoa(moHinh.chuanHoa, so);
  const nhom = nhomGanNhat(moHinh.tam, x);
  return {
    nhom,
    tenNhom: moHinh.tenNhom[nhom] ?? '',
    toaDo: chieuPCA(moHinh.pca, x),
    khoangCach: moHinh.tam.map((t) => Math.sqrt(t.reduce((s, v, j) => s + (v - (x[j] ?? 0)) ** 2, 0))),
  };
}

/** Ảnh mới vào nhóm có tâm gần nhất (UC-G2 bước 7): rút đặc trưng MobileNet rồi xếp như số liệu. */
export async function xepAnhMoi(
  moHinh: MoHinhXep & Pick<KetQuaChiaNhom, 'loai'>,
  anh: AnhVuong,
  tuyChon: TuyChonChiaNhom = {},
): Promise<XepMau> {
  if (moHinh.loai !== 'anh') {
    throw new LoiHuanLuyenMay({ ma: 'UC-G2', thongBao: 'Nhóm này chia theo bảng số, không xếp ảnh vào được.' });
  }
  const [so] = await dacTrungAnh([anh], tuyChon);
  return xepSo(moHinh, so ?? []);
}

/** `dong` theo thứ tự cột đã chọn khi chia. Lỗi thì `xep` là null và `ketQua` liệt kê từng ô sai. */
export function xepMauMoi(moHinh: MoHinhXep, dong: readonly GiaTriO[]): { ketQua: KetQuaKiemTra; xep: XepMau | null } {
  if (dong.length !== moHinh.cot.length) {
    const thongBao = `Cần nhập đủ ${moHinh.cot.length} giá trị: ${moHinh.cot.join(', ')}.`;
    return { ketQua: ketQuaKiemTra([{ ma: 'UC-G2', thongBao }]), xep: null };
  }
  const loi: LoiDuLieu[] = [];
  const so = moHinh.cot.map((cot, i) => {
    const o = dong[i] ?? null;
    const viet = typeof o === 'string' ? o.trim() : o;
    const bao = (thongBao: string) => loi.push({ ma: 'UC-G2', thongBao, viTri: { cot } });
    if (viet === null || viet === '') bao(`Hãy nhập ${cot}.`);
    else if (typeof viet === 'string' && laSoMoHo(viet)) bao(`${cot} ghi "${viet}", ${giaiThichSoMoHo(viet)}`);
    else {
      const v = docSo(viet);
      if (v === null || !Number.isFinite(v)) bao(`${cot} cần là số, đang ghi "${String(viet)}".`);
      else return v;
    }
    return 0;
  });
  if (loi.length > 0) return { ketQua: ketQuaKiemTra(loi), xep: null };
  return { ketQua: ketQuaKiemTra([]), xep: xepSo(moHinh, so) };
}
