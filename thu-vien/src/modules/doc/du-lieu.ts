/**
 * Lớp và câu mẫu của Dạy máy đọc (UC-V1, UC-V2), nhập Excel/CSV hai cột (luồng 2a, P20) và kiểm
 * tra trước khi huấn luyện (UC-K1: BR-V01, V02, V03, V07). Hàm TypeScript thuần: mỗi hàm trả dữ
 * liệu mới, không sửa dữ liệu cũ. Câu mẫu ở lại trên máy (BR-V08): không có gì ở đây gửi đi hay ghi log.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { tenO, type Bang, type GiaTriO } from '../../chung/doc-bang.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import { chuanHoaCau } from './tach-tu.js';

const { doc: SO, fileHlm } = CAU_HINH;

export interface LopCau {
  readonly ten: string;
  readonly cau: readonly string[];
}

/** Các lớp theo thứ tự học sinh tạo. */
export type DuLieuDoc = readonly LopCau[];

const nfc = (chu: string): string => chu.normalize('NFC').trim();
/** Hai tên lớp coi là trùng khi chỉ khác hoa thường hay cách gõ dấu. */
const khoaTen = (ten: string): string => nfc(ten).toLowerCase();
const tongCau = (d: DuLieuDoc): number => d.reduce((n, l) => n + l.cau.length, 0);
const nem = (loi: LoiDuLieu): never => {
  throw new LoiHuanLuyenMay(loi);
};

/** Lỗi của tên lớp, không tính trùng; `null` là hợp lệ. */
function loiTenLop(ten: string): string | null {
  if (ten === '') return 'Tên lớp đang trống.';
  if (ten.length > fileHlm.doDaiTenLopToiDa) return `Tên lớp dài quá ${fileHlm.doDaiTenLopToiDa} ký tự.`;
  return null;
}

/** Lỗi của một câu đã cắt khoảng trắng (BR-V03, P48); `null` là hợp lệ. */
export function loiCau(cau: string): string | null {
  const { nhoNhat, lonNhat } = SO.doDaiCau;
  if (cau.length < nhoNhat) return 'câu đang trống.';
  if (cau.length > lonNhat) return `câu dài quá ${lonNhat} ký tự (đang có ${cau.length}).`;
  if (chuanHoaCau(cau) === '') return 'câu cần có ít nhất một chữ hoặc chữ số.';
  return null;
}

const viHoa = (chu: string): string => chu.charAt(0).toUpperCase() + chu.slice(1);

function lopTai(d: DuLieuDoc, chiSo: number): LopCau {
  return d[chiSo] ?? nem({ ma: 'UC-V1', thongBao: 'Không tìm thấy lớp này.' });
}

function kiemTenMoi(d: DuLieuDoc, ten: string, boQua?: number): void {
  const loi = loiTenLop(ten);
  if (loi !== null) nem({ ma: 'UC-V1', thongBao: loi });
  const khoa = khoaTen(ten);
  if (d.some((l, i) => i !== boQua && khoaTen(l.ten) === khoa)) {
    nem({ ma: 'UC-V1', thongBao: `Đã có lớp "${ten}". Hãy đặt tên khác.` });
  }
}

/** UC-V1: thêm lớp rỗng vào cuối. */
export function themLop(d: DuLieuDoc, ten: string): DuLieuDoc {
  const sach = nfc(ten);
  if (d.length >= fileHlm.soLopToiDa) nem({ ma: 'UC-V1', thongBao: `Tối đa ${fileHlm.soLopToiDa} lớp.` });
  kiemTenMoi(d, sach);
  return [...d, { ten: sach, cau: [] }];
}

export function doiTenLop(d: DuLieuDoc, chiSo: number, tenMoi: string): DuLieuDoc {
  const lop = lopTai(d, chiSo);
  const sach = nfc(tenMoi);
  kiemTenMoi(d, sach, chiSo);
  return d.map((l, i) => (i === chiSo ? { ten: sach, cau: lop.cau } : l));
}

export function xoaLop(d: DuLieuDoc, chiSo: number): DuLieuDoc {
  lopTai(d, chiSo);
  return d.filter((_, i) => i !== chiSo);
}

function cauSach(lop: LopCau, cau: string): string {
  const sach = nfc(cau);
  const loi = loiCau(sach);
  if (loi !== null) nem({ ma: 'BR-V03', thongBao: viHoa(loi), viTri: { lop: lop.ten } });
  return sach;
}

/** UC-V2: thêm câu vào cuối lớp. */
export function themCau(d: DuLieuDoc, chiSoLop: number, cau: string): DuLieuDoc {
  const lop = lopTai(d, chiSoLop);
  if (tongCau(d) >= SO.tongCauToiDa) {
    nem({ ma: 'UC-V2', thongBao: `Đã đủ ${SO.tongCauToiDa.toLocaleString('vi')} câu, không thêm được nữa.` });
  }
  const sach = cauSach(lop, cau);
  return d.map((l, i) => (i === chiSoLop ? { ten: l.ten, cau: [...l.cau, sach] } : l));
}

function cauTai(lop: LopCau, chiSoCau: number): void {
  if (lop.cau[chiSoCau] === undefined) nem({ ma: 'UC-V2', thongBao: 'Không tìm thấy câu này.', viTri: { lop: lop.ten } });
}

export function suaCau(d: DuLieuDoc, chiSoLop: number, chiSoCau: number, cau: string): DuLieuDoc {
  const lop = lopTai(d, chiSoLop);
  cauTai(lop, chiSoCau);
  const sach = cauSach(lop, cau);
  return d.map((l, i) => (i === chiSoLop ? { ten: l.ten, cau: l.cau.map((c, j) => (j === chiSoCau ? sach : c)) } : l));
}

export function xoaCau(d: DuLieuDoc, chiSoLop: number, chiSoCau: number): DuLieuDoc {
  const lop = lopTai(d, chiSoLop);
  cauTai(lop, chiSoCau);
  return d.map((l, i) => (i === chiSoLop ? { ten: l.ten, cau: l.cau.filter((_, j) => j !== chiSoCau) } : l));
}

/**
 * UC-K1 cho Đọc: mọi lỗi có mã và vị trí, không ném lỗi. Câu báo chỉ ghi tên lớp và số thứ tự câu,
 * không chép nội dung câu (quy tắc 1.4).
 */
export function kiemTraDuLieuDoc(d: DuLieuDoc): LoiDuLieu[] {
  const loi: LoiDuLieu[] = [];

  // Lớp tên trống thì gọi theo số thứ tự, để câu báo vẫn đọc được.
  const ten = (lop: LopCau, i: number): string => (nfc(lop.ten) === '' ? `thứ ${i + 1}` : lop.ten);
  const daGapTen = new Set<string>();
  d.forEach((lop, i) => {
    const loiTen = loiTenLop(nfc(lop.ten));
    const khoa = khoaTen(lop.ten);
    if (loiTen !== null) loi.push({ ma: 'UC-V1', thongBao: `Lớp thứ ${i + 1}: ${loiTen}`, viTri: { lop: lop.ten } });
    else if (daGapTen.has(khoa)) loi.push({ ma: 'UC-V1', thongBao: `Có hai lớp cùng tên "${lop.ten}".`, viTri: { lop: lop.ten } });
    daGapTen.add(khoa);
  });
  if (d.length > fileHlm.soLopToiDa) loi.push({ ma: 'UC-V1', thongBao: `Tối đa ${fileHlm.soLopToiDa} lớp, đang có ${d.length}.` });

  if (d.length < SO.soLopToiThieu) {
    loi.push({ ma: 'BR-V01', thongBao: `Cần ít nhất ${SO.soLopToiThieu} lớp, đang có ${d.length}.` });
  }
  const tong = tongCau(d);
  if (tong > SO.tongCauToiDa) {
    loi.push({ ma: 'UC-V2', thongBao: `Tối đa ${SO.tongCauToiDa.toLocaleString('vi')} câu, đang có ${tong.toLocaleString('vi')}.` });
  }

  d.forEach((lop, i) => {
    const thieu = SO.soCauToiThieu - lop.cau.length;
    if (thieu > 0) loi.push({ ma: 'BR-V02', thongBao: `Lớp ${ten(lop, i)} còn thiếu ${thieu} câu.`, viTri: { lop: lop.ten } });
  });

  d.forEach((lop, i) => {
    lop.cau.forEach((cau, j) => {
      const loiMot = loiCau(nfc(cau));
      if (loiMot !== null) {
        loi.push({ ma: 'BR-V03', thongBao: `Câu thứ ${j + 1} của lớp ${ten(lop, i)}: ${loiMot}`, viTri: { lop: lop.ten, mau: j + 1 } });
      }
    });
  });

  // BR-V07: so sau chuẩn hóa (cùng hàm với lúc tách từ, BR-V04). Lặp trong cùng một lớp thì không sao.
  const daGapCau = new Map<string, { lop: string; chiSoLop: number; mau: number }>();
  d.forEach((lop, i) => {
    lop.cau.forEach((cau, j) => {
      const khoa = chuanHoaCau(cau);
      if (khoa === '') return;
      const truoc = daGapCau.get(khoa);
      if (truoc === undefined) daGapCau.set(khoa, { lop: ten(lop, i), chiSoLop: i, mau: j + 1 });
      else if (truoc.chiSoLop !== i) {
        loi.push({
          ma: 'BR-V07',
          thongBao: `Câu thứ ${j + 1} của lớp ${ten(lop, i)} giống câu thứ ${truoc.mau} của lớp ${truoc.lop}. Một câu chỉ được nằm ở một lớp.`,
          viTri: { lop: lop.ten, mau: j + 1 },
        });
      }
    });
  });
  return loi;
}

export interface ChonCotDoc {
  readonly cotCau: string;
  readonly cotLop: string;
}

const TU_COT_CAU = ['câu', 'cau', 'nội dung', 'noi dung', 'văn bản', 'van ban'];
const TU_COT_LOP = ['lớp', 'lop', 'loại', 'loai', 'nhãn', 'nhan'];

function coTu(tenCot: string, cacTu: readonly string[]): boolean {
  const ten = ` ${chuanHoaCau(tenCot)} `;
  return cacTu.some((tu) => ten.includes(` ${tu} `));
}

/** Đoán cột câu và cột lớp: theo tên cột trước, không được thì cột ít giá trị khác nhau hơn là cột lớp. */
export function goiYCotCauLop(bang: Bang): ChonCotDoc {
  const { tenCot } = bang;
  if (tenCot.length < 2) nem({ ma: 'UC-V2', thongBao: 'File cần có một cột câu và một cột lớp.' });
  const theoTenCau = tenCot.find((t) => coTu(t, TU_COT_CAU));
  const theoTenLop = tenCot.find((t) => t !== theoTenCau && coTu(t, TU_COT_LOP));
  const soGiaTri = (t: string): number => {
    const c = tenCot.indexOf(t);
    return new Set(bang.dong.map((dong) => dong[c]).filter((o) => o !== null && o !== undefined)).size;
  };
  const cotLop =
    theoTenLop ?? [...tenCot].filter((t) => t !== theoTenCau).sort((a, b) => soGiaTri(a) - soGiaTri(b))[0] ?? '';
  const cotCau = theoTenCau ?? tenCot.find((t) => t !== cotLop) ?? '';
  return { cotCau, cotLop };
}

export interface KetQuaNhapCau {
  /** Dữ liệu sau khi gộp; còn lỗi thì chính là dữ liệu cũ, không đổi gì (luồng 2a). */
  readonly duLieu: DuLieuDoc;
  readonly loi: readonly LoiDuLieu[];
}

const chuO = (o: GiaTriO | undefined): string | null => (o === null || o === undefined ? null : nfc(String(o)));

/**
 * UC-V2: gộp câu từ bảng (đã đọc bằng `docBang(…, 'UC-V2')`) vào dữ liệu đang có. Lớp trùng tên
 * (không phân biệt hoa thường) thì thêm câu vào lớp đó, lớp mới thì tạo ở cuối. Có ô lỗi thì không
 * nhận dòng nào và báo từng ô.
 */
export function nhapTuBang(cu: DuLieuDoc, bang: Bang, chon: ChonCotDoc): KetQuaNhapCau {
  const cCau = bang.tenCot.indexOf(chon.cotCau);
  const cLop = bang.tenCot.indexOf(chon.cotLop);
  for (const [c, ten] of [
    [cCau, chon.cotCau],
    [cLop, chon.cotLop],
  ] as const) {
    if (c < 0) nem({ ma: 'UC-V2', thongBao: `Bảng không có cột "${ten}".` });
  }
  if (cCau === cLop) nem({ ma: 'UC-V2', thongBao: 'Cột câu và cột lớp phải là hai cột khác nhau.' });

  const loi: LoiDuLieu[] = [];
  const oCuaCot = (c: number, i: number): string => tenO(bang.cotTrongFile[c] ?? c, bang.soDongTrongFile[i] ?? i + 2);
  const dongDung: { cau: string; lop: string }[] = [];
  bang.dong.forEach((dong, i) => {
    const soDong = bang.soDongTrongFile[i] ?? i + 2;
    const cau = chuO(dong[cCau]);
    const lop = chuO(dong[cLop]);
    if (lop === null || lop === '') {
      loi.push({ ma: 'UC-V2', thongBao: `Ô ${oCuaCot(cLop, i)} đang trống: dòng này chưa có lớp.`, viTri: { cot: chon.cotLop, dong: soDong } });
    } else {
      const loiTen = loiTenLop(lop);
      if (loiTen !== null) loi.push({ ma: 'UC-V2', thongBao: `Ô ${oCuaCot(cLop, i)}: ${loiTen}`, viTri: { cot: chon.cotLop, dong: soDong } });
    }
    if (cau === null || cau === '') {
      loi.push({ ma: 'UC-V2', thongBao: `Ô ${oCuaCot(cCau, i)} đang trống: dòng này chưa có câu.`, viTri: { cot: chon.cotCau, dong: soDong } });
    } else {
      const loiMot = loiCau(cau);
      if (loiMot !== null) loi.push({ ma: 'BR-V03', thongBao: `Ô ${oCuaCot(cCau, i)}: ${loiMot}`, viTri: { cot: chon.cotCau, dong: soDong } });
    }
    if (cau && lop) dongDung.push({ cau, lop });
  });

  const moi = cu.map((l) => ({ ten: l.ten, cau: [...l.cau] }));
  const theoKhoa = new Map(moi.map((l) => [khoaTen(l.ten), l]));
  for (const { cau, lop } of dongDung) {
    let dich = theoKhoa.get(khoaTen(lop));
    if (dich === undefined) {
      dich = { ten: lop, cau: [] };
      moi.push(dich);
      theoKhoa.set(khoaTen(lop), dich);
    }
    dich.cau.push(cau);
  }
  if (moi.length > fileHlm.soLopToiDa) {
    loi.push({ ma: 'UC-V2', thongBao: `Sau khi nhập sẽ có ${moi.length} lớp, tối đa ${fileHlm.soLopToiDa} lớp.` });
  }
  const tong = tongCau(moi);
  if (tong > SO.tongCauToiDa) {
    loi.push({ ma: 'UC-V2', thongBao: `Sau khi nhập sẽ có ${tong.toLocaleString('vi')} câu, tối đa ${SO.tongCauToiDa.toLocaleString('vi')} câu.` });
  }
  return loi.length > 0 ? { duLieu: cu, loi } : { duLieu: moi, loi };
}
