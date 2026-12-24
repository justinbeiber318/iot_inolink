/**
 * Lớp và ảnh của Dạy máy nhìn (UC-H1, UC-H2) và kiểm tra trước khi huấn luyện (UC-K1: BR-H01, BR-H02).
 * Hàm TypeScript thuần: mỗi hàm trả dữ liệu mới, không sửa dữ liệu cũ, không chép mảng điểm ảnh (đặc
 * trưng MobileNet được nhớ theo chính mảng đó, P53). Ảnh ở lại trên máy (BR-H06): không gửi đi, không ghi log.
 * Ảnh vào lấy từ `nhanTepAnh`, `nhanNhieuTepAnh`, `nhanKhungHinh` (`chung/nhan-anh.ts`, P52).
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import type { AnhVuong } from '../../chung/nhan-anh.js';

const { nhin: SO, fileHlm } = CAU_HINH;

export interface LopAnh {
  readonly ten: string;
  readonly anh: readonly AnhVuong[];
}

/** Các lớp theo thứ tự học sinh tạo. */
export type DuLieuNhin = readonly LopAnh[];

const SO_DIEM = SO.canhAnh * SO.canhAnh * 3;
const nfc = (chu: string): string => chu.normalize('NFC').trim();
/** Hai tên lớp coi là trùng khi chỉ khác hoa thường hay cách gõ dấu. */
const khoaTen = (ten: string): string => nfc(ten).toLowerCase();
const tongAnh = (d: DuLieuNhin): number => d.reduce((n, l) => n + l.anh.length, 0);
const nem = (loi: LoiDuLieu): never => {
  throw new LoiHuanLuyenMay(loi);
};

function loiTenLop(ten: string): string | null {
  if (ten === '') return 'Tên lớp đang trống.';
  if (ten.length > fileHlm.doDaiTenLopToiDa) return `Tên lớp dài quá ${fileHlm.doDaiTenLopToiDa} ký tự.`;
  return null;
}

/** Ảnh đúng dạng 224×224 RGB của `chung/nhan-anh.ts`. */
function laAnhVuong(anh: AnhVuong): boolean {
  return anh.canh === SO.canhAnh && anh.diem instanceof Uint8Array && anh.diem.length === SO_DIEM;
}

function lopTai(d: DuLieuNhin, chiSo: number): LopAnh {
  return d[chiSo] ?? nem({ ma: 'UC-H1', thongBao: 'Không tìm thấy lớp này.' });
}

function kiemTenMoi(d: DuLieuNhin, ten: string, boQua?: number): void {
  const loi = loiTenLop(ten);
  if (loi !== null) nem({ ma: 'UC-H1', thongBao: loi });
  const khoa = khoaTen(ten);
  if (d.some((l, i) => i !== boQua && khoaTen(l.ten) === khoa)) {
    nem({ ma: 'UC-H1', thongBao: `Đã có lớp "${ten}". Hãy đặt tên khác.` });
  }
}

/** UC-H1: thêm lớp rỗng vào cuối. */
export function themLopAnh(d: DuLieuNhin, ten: string): DuLieuNhin {
  const sach = nfc(ten);
  if (d.length >= fileHlm.soLopToiDa) nem({ ma: 'UC-H1', thongBao: `Tối đa ${fileHlm.soLopToiDa} lớp.` });
  kiemTenMoi(d, sach);
  return [...d, { ten: sach, anh: [] }];
}

export function doiTenLopAnh(d: DuLieuNhin, chiSo: number, tenMoi: string): DuLieuNhin {
  const lop = lopTai(d, chiSo);
  const sach = nfc(tenMoi);
  kiemTenMoi(d, sach, chiSo);
  return d.map((l, i) => (i === chiSo ? { ten: sach, anh: lop.anh } : l));
}

export function xoaLopAnh(d: DuLieuNhin, chiSo: number): DuLieuNhin {
  lopTai(d, chiSo);
  return d.filter((_, i) => i !== chiSo);
}

/**
 * UC-H2: thêm ảnh (chụp webcam hay tải lên) vào cuối lớp. Quá tổng `tongAnhToiDa` thì không thêm ảnh
 * nào và báo còn thêm được mấy ảnh (P54); ảnh không phải 224×224 của `nhan-anh.ts` báo `BR-H03`.
 */
export function themAnh(d: DuLieuNhin, chiSoLop: number, anh: readonly AnhVuong[]): DuLieuNhin {
  const lop = lopTai(d, chiSoLop);
  anh.forEach((a, k) => {
    if (!laAnhVuong(a)) {
      nem({ ma: 'BR-H03', thongBao: `Ảnh thứ ${k + 1} chưa được cắt về ${SO.canhAnh}×${SO.canhAnh}.`, viTri: { lop: lop.ten } });
    }
  });
  const conLai = SO.tongAnhToiDa - tongAnh(d);
  if (anh.length > conLai) {
    nem({
      ma: 'UC-H2',
      thongBao:
        conLai <= 0
          ? `Đã đủ ${SO.tongAnhToiDa} ảnh, không thêm được nữa.`
          : `Chỉ thêm được ${conLai} ảnh nữa (tối đa ${SO.tongAnhToiDa} ảnh).`,
      viTri: { lop: lop.ten },
    });
  }
  return d.map((l, i) => (i === chiSoLop ? { ten: l.ten, anh: [...l.anh, ...anh] } : l));
}

export function xoaAnh(d: DuLieuNhin, chiSoLop: number, chiSoAnh: number): DuLieuNhin {
  const lop = lopTai(d, chiSoLop);
  if (lop.anh[chiSoAnh] === undefined) nem({ ma: 'UC-H2', thongBao: 'Không tìm thấy ảnh này.', viTri: { lop: lop.ten } });
  return d.map((l, i) => (i === chiSoLop ? { ten: l.ten, anh: l.anh.filter((_, j) => j !== chiSoAnh) } : l));
}

/** Xóa hết ảnh của một lớp, giữ lớp (chụp lại từ đầu). */
export function xoaHetAnhLop(d: DuLieuNhin, chiSoLop: number): DuLieuNhin {
  lopTai(d, chiSoLop);
  return d.map((l, i) => (i === chiSoLop ? { ten: l.ten, anh: [] } : l));
}

/**
 * UC-K1 cho Nhìn: mọi lỗi có mã và vị trí, không ném lỗi. `BR-H01` ít hơn 2 lớp; `BR-H02` lớp thiếu ảnh
 * (luồng 3a: báo tên lớp và số ảnh còn thiếu); `UC-H1` tên lớp; `UC-H2` quá tổng số ảnh; `BR-H03` ảnh sai cỡ.
 */
export function kiemTraDuLieuNhin(d: DuLieuNhin): LoiDuLieu[] {
  const loi: LoiDuLieu[] = [];
  const ten = (lop: LopAnh, i: number): string => (nfc(lop.ten) === '' ? `thứ ${i + 1}` : lop.ten);

  const daGapTen = new Set<string>();
  d.forEach((lop, i) => {
    const loiTen = loiTenLop(nfc(lop.ten));
    const khoa = khoaTen(lop.ten);
    if (loiTen !== null) loi.push({ ma: 'UC-H1', thongBao: `Lớp thứ ${i + 1}: ${loiTen}`, viTri: { lop: lop.ten } });
    else if (daGapTen.has(khoa)) loi.push({ ma: 'UC-H1', thongBao: `Có hai lớp cùng tên "${lop.ten}".`, viTri: { lop: lop.ten } });
    daGapTen.add(khoa);
  });
  if (d.length > fileHlm.soLopToiDa) loi.push({ ma: 'UC-H1', thongBao: `Tối đa ${fileHlm.soLopToiDa} lớp, đang có ${d.length}.` });

  if (d.length < SO.soLopToiThieu) {
    loi.push({ ma: 'BR-H01', thongBao: `Cần ít nhất ${SO.soLopToiThieu} lớp, đang có ${d.length}.` });
  }
  const tong = tongAnh(d);
  if (tong > SO.tongAnhToiDa) loi.push({ ma: 'UC-H2', thongBao: `Tối đa ${SO.tongAnhToiDa} ảnh, đang có ${tong}.` });

  d.forEach((lop, i) => {
    const thieu = SO.soMauToiThieu - lop.anh.length;
    if (thieu > 0) loi.push({ ma: 'BR-H02', thongBao: `Lớp ${ten(lop, i)} còn thiếu ${thieu} ảnh.`, viTri: { lop: lop.ten } });
  });

  d.forEach((lop, i) => {
    lop.anh.forEach((a, j) => {
      if (!laAnhVuong(a)) {
        loi.push({
          ma: 'BR-H03',
          thongBao: `Ảnh thứ ${j + 1} của lớp ${ten(lop, i)} chưa được cắt về ${SO.canhAnh}×${SO.canhAnh}.`,
          viTri: { lop: lop.ten, mau: j + 1 },
        });
      }
    });
  });
  return loi;
}
