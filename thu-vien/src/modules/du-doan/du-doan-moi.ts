/**
 * Dự đoán ngày mới (UC-D5): kiểm dòng học sinh nhập theo tên và kiểu cột đã lưu cùng cây (BR-D06),
 * rồi trả kết quả, xác suất từng lớp và các nút đã đi qua để tô nhánh (P40).
 */
import type { GiaTriO } from '../../chung/doc-bang.js';
import { ketQuaKiemTra, type KetQuaKiemTra } from '../../chung/khuon-module.js';
import type { LoiDuLieu } from '../../chung/loi.js';
import { duDoanCay, type CayQuyetDinh, type DuDoanCay } from './cay-quyet-dinh.js';
import { docSo, laSoMoHo, type CotDauVao } from './kiem-tra-bang.js';

const chuan = (chu: string) => chu.trim().normalize('NFC');
const chuThuong = (chu: string) => chuan(chu).toLocaleLowerCase('vi');

/** Giá trị đã lưu của cột chữ khớp với chữ học sinh gõ: trùng hẳn, không thì trùng khi bỏ hoa thường. */
function timGiaTri(cot: Extract<CotDauVao, { kieu: 'chu' }>, o: string): string | undefined {
  return cot.giaTri.find((g) => chuan(g) === chuan(o)) ?? cot.giaTri.find((g) => chuThuong(g) === chuThuong(o));
}

function docO(cot: CotDauVao, o: GiaTriO): { giaTri: number | string } | { loi: string } {
  const viet = typeof o === 'string' ? o.trim() : o;
  if (viet === null || viet === '') return { loi: `Hãy nhập ${cot.ten}.` };
  if (cot.kieu === 'so') {
    if (typeof viet === 'string' && laSoMoHo(viet)) {
      return { loi: `${cot.ten} ghi "${viet}", máy không biết là ${viet.replace(/[.,]/, '')} hay ${viet.replace('.', ',')} lẻ. Hãy ghi số không có dấu ngăn hàng nghìn.` };
    }
    const so = docSo(viet);
    if (so === null || Number.isNaN(so)) return { loi: `${cot.ten} cần là số, đang ghi "${String(viet)}".` };
    if (!Number.isFinite(Math.fround(so))) return { loi: `${cot.ten} có số quá lớn, máy không tính được.` };
    return { giaTri: so };
  }
  const giaTri = timGiaTri(cot, String(viet));
  if (giaTri === undefined) return { loi: `${cot.ten} chỉ nhận một trong các giá trị: ${cot.giaTri.join(', ')}.` };
  return { giaTri };
}

/** `dong` theo thứ tự cột đầu vào của cây. Lỗi thì `duDoan` là null và `ketQua` liệt kê mọi ô sai. */
export function duDoanNgayMoi(cay: CayQuyetDinh, dong: readonly GiaTriO[]): { ketQua: KetQuaKiemTra; duDoan: DuDoanCay | null } {
  if (dong.length !== cay.cotVao.length) {
    const ten = cay.cotVao.map((c) => c.ten).join(', ');
    return { ketQua: ketQuaKiemTra([{ ma: 'UC-D5', thongBao: `Cần nhập đủ ${cay.cotVao.length} giá trị: ${ten}.` }]), duDoan: null };
  }
  const loi: LoiDuLieu[] = [];
  const giaTri = cay.cotVao.map((cot, i) => {
    const ket = docO(cot, dong[i] ?? null);
    if ('loi' in ket) {
      loi.push({ ma: 'UC-D5', thongBao: ket.loi, viTri: { cot: cot.ten } });
      return 0;
    }
    return ket.giaTri;
  });
  if (loi.length > 0) return { ketQua: ketQuaKiemTra(loi), duDoan: null };
  return { ketQua: ketQuaKiemTra([]), duDoan: duDoanCay(cay, giaTri) };
}
