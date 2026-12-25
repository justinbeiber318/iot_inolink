/**
 * Lớp và mẫu của Dạy máy nghe (UC-N1, UC-N2) và kiểm tra trước khi huấn luyện (UC-K1: BR-N01 đến BR-N04).
 * Hàm TypeScript thuần: mỗi hàm trả dữ liệu mới, không sửa dữ liệu cũ, không chép mảng tiếng (để đặc trưng
 * YAMNet nhớ theo chính mảng đó, như ảnh ở P53). Tiếng ở lại trên máy (BR-N07): không gửi đi, không ghi log.
 * Mẫu vào lấy từ `nhanTepAm`, `nhanNhieuTepAm`, `ghiMauAm` (`thu-am.ts`, P61).
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import type { DoanAm } from './cat-mau.js';

const { nghe: SO, fileHlm } = CAU_HINH;

export interface LopAm {
  readonly ten: string;
  readonly mau: readonly DoanAm[];
}

/** Các lớp theo thứ tự học sinh tạo; lớp "Tiếng ồn nền" có sẵn ở đầu (BR-N01). */
export type DuLieuNghe = readonly LopAm[];

const SO_DIEM = SO.tanSoLayMau * SO.doDaiMauGiay;
const nfc = (chu: string): string => chu.normalize('NFC').trim();
/** Hai tên lớp coi là trùng khi chỉ khác hoa thường hay cách gõ dấu. */
const khoaTen = (ten: string): string => nfc(ten).toLowerCase();
const KHOA_LOP_NEN = khoaTen(SO.tenLopNen);
const tongMau = (d: DuLieuNghe): number => d.reduce((n, l) => n + l.mau.length, 0);
const nem = (loi: LoiDuLieu): never => {
  throw new LoiHuanLuyenMay(loi);
};

/** Tên này có phải lớp "Tiếng ồn nền" không (không phân biệt hoa thường, khoảng trắng, cách gõ dấu). */
export function laLopNen(ten: string): boolean {
  return khoaTen(ten) === KHOA_LOP_NEN;
}

/** Dự án Nghe mới: chỉ có lớp "Tiếng ồn nền", chưa có mẫu (UC-N3 bước 1, BR-N01). */
export function taoDuLieuNghe(): DuLieuNghe {
  return [{ ten: SO.tenLopNen, mau: [] }];
}

function loiTenLop(ten: string): string | null {
  if (ten === '') return 'Tên lớp đang trống.';
  if (ten.length > fileHlm.doDaiTenLopToiDa) return `Tên lớp dài quá ${fileHlm.doDaiTenLopToiDa} ký tự.`;
  return null;
}

/** Mẫu đúng 1 giây 16 kHz một kênh của `thu-am.ts`. */
function laMauDung(m: DoanAm): boolean {
  return m.diem instanceof Float32Array && m.diem.length === SO_DIEM;
}

function lopTai(d: DuLieuNghe, chiSo: number): LopAm {
  return d[chiSo] ?? nem({ ma: 'UC-N1', thongBao: 'Không tìm thấy lớp này.' });
}

function loiLopNen(viec: string): LoiDuLieu {
  return { ma: 'BR-N01', thongBao: `Lớp ${SO.tenLopNen} luôn phải có nên không ${viec} được.`, viTri: { lop: SO.tenLopNen } };
}

/** Lớp ở `chiSo` là lớp nền duy nhất: bỏ nó thì dữ liệu mất lớp nền (BR-N01). */
function laLopNenDuyNhat(d: DuLieuNghe, lop: LopAm): boolean {
  return laLopNen(lop.ten) && d.filter((l) => laLopNen(l.ten)).length === 1;
}

function kiemTenMoi(d: DuLieuNghe, ten: string, boQua?: number): void {
  const loi = loiTenLop(ten);
  if (loi !== null) nem({ ma: 'UC-N1', thongBao: loi });
  const khoa = khoaTen(ten);
  if (d.some((l, i) => i !== boQua && khoaTen(l.ten) === khoa)) {
    nem({ ma: 'UC-N1', thongBao: `Đã có lớp "${ten}". Hãy đặt tên khác.` });
  }
}

/** UC-N1: thêm lớp rỗng vào cuối. */
export function themLopAm(d: DuLieuNghe, ten: string): DuLieuNghe {
  const sach = nfc(ten);
  if (d.length >= fileHlm.soLopToiDa) nem({ ma: 'UC-N1', thongBao: `Tối đa ${fileHlm.soLopToiDa} lớp.` });
  kiemTenMoi(d, sach);
  return [...d, { ten: sach, mau: [] }];
}

/** UC-N1: đổi tên lớp, giữ mẫu. Lớp nền không đổi tên được (BR-N01), trừ khi còn một lớp nền khác (dữ liệu ghép tay). */
export function doiTenLopAm(d: DuLieuNghe, chiSo: number, tenMoi: string): DuLieuNghe {
  const lop = lopTai(d, chiSo);
  if (laLopNenDuyNhat(d, lop)) nem(loiLopNen('đổi tên'));
  const sach = nfc(tenMoi);
  kiemTenMoi(d, sach, chiSo);
  return d.map((l, i) => (i === chiSo ? { ten: sach, mau: lop.mau } : l));
}

/** UC-N1: xóa lớp và mẫu của lớp. Lớp nền không xóa được (BR-N01), trừ khi còn một lớp nền khác (dữ liệu ghép tay). */
export function xoaLopAm(d: DuLieuNghe, chiSo: number): DuLieuNghe {
  const lop = lopTai(d, chiSo);
  if (laLopNenDuyNhat(d, lop)) nem(loiLopNen('xóa'));
  return d.filter((_, i) => i !== chiSo);
}

/**
 * UC-N2: thêm mẫu (ghi âm hay tải lên) vào cuối lớp. Mẫu không đúng 1 giây 16 kHz báo `BR-N04`; quá tổng
 * `tongMauToiDa` thì không thêm mẫu nào và báo còn thêm được mấy mẫu (P62).
 */
export function themMauAm(d: DuLieuNghe, chiSoLop: number, mau: readonly DoanAm[]): DuLieuNghe {
  const lop = lopTai(d, chiSoLop);
  mau.forEach((m, k) => {
    if (!laMauDung(m)) {
      nem({ ma: 'BR-N04', thongBao: `Mẫu thứ ${k + 1} không dài đúng 1 giây.`, viTri: { lop: lop.ten } });
    }
  });
  const conLai = SO.tongMauToiDa - tongMau(d);
  if (mau.length > conLai) {
    nem({
      ma: 'UC-N2',
      thongBao:
        conLai <= 0
          ? `Đã đủ ${SO.tongMauToiDa} mẫu, không thêm được nữa.`
          : `Chỉ thêm được ${conLai} mẫu nữa (tối đa ${SO.tongMauToiDa} mẫu).`,
      viTri: { lop: lop.ten },
    });
  }
  return d.map((l, i) => (i === chiSoLop ? { ten: l.ten, mau: [...l.mau, ...mau] } : l));
}

export function xoaMauAm(d: DuLieuNghe, chiSoLop: number, chiSoMau: number): DuLieuNghe {
  const lop = lopTai(d, chiSoLop);
  if (lop.mau[chiSoMau] === undefined) nem({ ma: 'UC-N2', thongBao: 'Không tìm thấy mẫu này.', viTri: { lop: lop.ten } });
  return d.map((l, i) => (i === chiSoLop ? { ten: l.ten, mau: l.mau.filter((_, j) => j !== chiSoMau) } : l));
}

/** Xóa hết mẫu của một lớp, giữ lớp (ghi lại từ đầu). Lớp nền cũng xóa mẫu được. */
export function xoaHetMauLop(d: DuLieuNghe, chiSoLop: number): DuLieuNghe {
  lopTai(d, chiSoLop);
  return d.map((l, i) => (i === chiSoLop ? { ten: l.ten, mau: [] } : l));
}

/**
 * UC-K1 cho Nghe: mọi lỗi có mã và vị trí, không ném lỗi. `UC-N1` tên lớp; `BR-N01` thiếu lớp nền;
 * `BR-N02` ít hơn 2 lớp (tính cả lớp nền); `UC-N2` quá tổng số mẫu; `BR-N03` lớp thiếu mẫu (luồng 4a: báo
 * tên lớp và số mẫu còn thiếu); `BR-N04` mẫu không đúng 1 giây.
 */
export function kiemTraDuLieuNghe(d: DuLieuNghe): LoiDuLieu[] {
  const loi: LoiDuLieu[] = [];
  const ten = (lop: LopAm, i: number): string => (nfc(lop.ten) === '' ? `thứ ${i + 1}` : lop.ten);

  const daGapTen = new Set<string>();
  d.forEach((lop, i) => {
    const loiTen = loiTenLop(nfc(lop.ten));
    const khoa = khoaTen(lop.ten);
    if (loiTen !== null) loi.push({ ma: 'UC-N1', thongBao: `Lớp thứ ${i + 1}: ${loiTen}`, viTri: { lop: lop.ten } });
    else if (daGapTen.has(khoa)) loi.push({ ma: 'UC-N1', thongBao: `Có hai lớp cùng tên "${lop.ten}".`, viTri: { lop: lop.ten } });
    daGapTen.add(khoa);
  });
  if (d.length > fileHlm.soLopToiDa) loi.push({ ma: 'UC-N1', thongBao: `Tối đa ${fileHlm.soLopToiDa} lớp, đang có ${d.length}.` });

  if (!d.some((l) => laLopNen(l.ten))) {
    loi.push({ ma: 'BR-N01', thongBao: `Thiếu lớp ${SO.tenLopNen}. Thiếu lớp này, phòng im lặng máy vẫn báo một lớp khác.` });
  }
  if (d.length < SO.soLopToiThieu) {
    loi.push({ ma: 'BR-N02', thongBao: `Cần ít nhất ${SO.soLopToiThieu} lớp (tính cả ${SO.tenLopNen}), đang có ${d.length}.` });
  }
  const tong = tongMau(d);
  if (tong > SO.tongMauToiDa) loi.push({ ma: 'UC-N2', thongBao: `Tối đa ${SO.tongMauToiDa} mẫu, đang có ${tong}.` });

  d.forEach((lop, i) => {
    const thieu = SO.soMauToiThieu - lop.mau.length;
    if (thieu > 0) loi.push({ ma: 'BR-N03', thongBao: `Lớp ${ten(lop, i)} còn thiếu ${thieu} mẫu.`, viTri: { lop: lop.ten } });
  });

  d.forEach((lop, i) => {
    lop.mau.forEach((m, j) => {
      if (!laMauDung(m)) {
        loi.push({
          ma: 'BR-N04',
          thongBao: `Mẫu thứ ${j + 1} của lớp ${ten(lop, i)} không dài đúng 1 giây.`,
          viTri: { lop: lop.ten, mau: j + 1 },
        });
      }
    });
  });
  return loi;
}
