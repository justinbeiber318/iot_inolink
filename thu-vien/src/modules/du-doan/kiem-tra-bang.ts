/**
 * Chọn cột và kiểm tra bảng cho Dạy máy dự đoán (UC-D2, UC-K1 bước 3 của UC-D3): cột đầu vào là
 * số hoặc chữ thuộc vài giá trị cố định (BR-D01), cột cần đoán có ít nhất 2 giá trị (BR-D02),
 * đủ dòng (BR-D03), chỉ rõ ô trống và ô chữ trong cột số (luồng 3a, 3b). Hàm TypeScript thuần.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { tenO, type Bang, type GiaTriO } from '../../chung/doc-bang.js';
import { ketQuaKiemTra, type KetQuaKiemTra } from '../../chung/khuon-module.js';
import type { LoiDuLieu } from '../../chung/loi.js';

const { duDoan: SO } = CAU_HINH;
const DANG_SO = /^[+-]?\d+(?:[.,]\d+)?$/;
/** "1.013" hay "1,013": có thể là 1013 (dấu ngăn hàng nghìn) hoặc 1,013. Không đoán (P29). "0.125" thì rõ. */
const MO_HO = /^[+-]?[1-9]\d{0,2}[.,]\d{3}$/;
const xepChu = new Intl.Collator('vi').compare;

/** Chữ như "1.013" mà không biết là một nghìn mười ba hay một phẩy không mười ba (P29). */
export const laSoMoHo = (chu: string): boolean => MO_HO.test(chu);

/** Ô thành số nếu được. Nhận cả dấu phẩy thập phân kiểu Việt Nam ("25,5"). */
export function docSo(o: GiaTriO): number | null {
  if (typeof o === 'number') return o;
  if (typeof o === 'string' && DANG_SO.test(o) && !MO_HO.test(o)) return Number(o.replace(',', '.'));
  return null;
}

export type KieuCot = 'so' | 'chu';

/** Hai cách viết khác nhau của cùng một giá trị ("Có" và "có", 25.5 và "25,5"); không có thì null. */
function trungCachViet(cacO: readonly GiaTriO[]): [string, string] | null {
  const daGap = new Map<string, string>();
  for (const o of cacO) {
    if (o === null) continue;
    const viet = String(o);
    const so = docSo(o);
    const khoa = so === null ? viet.toLocaleLowerCase('vi').replace(/\s+/g, ' ') : `so:${so}`;
    const truoc = daGap.get(khoa);
    if (truoc === undefined) daGap.set(khoa, viet);
    else if (truoc !== viet) return [truoc, viet];
  }
  return null;
}

export interface ThongTinCot {
  readonly ten: string;
  readonly kieu: KieuCot;
  /** Số giá trị khác nhau trong cột. */
  readonly soGiaTri: number;
  readonly lamDauVaoDuoc: boolean;
}

export type CotDauVao =
  | { readonly ten: string; readonly kieu: 'so' }
  | { readonly ten: string; readonly kieu: 'chu'; readonly giaTri: readonly string[] };

/** Dữ liệu sẵn cho cây quyết định (2B.1). Cột chữ chưa mã hóa one-hot. */
export interface BangDuDoan {
  readonly cotVao: readonly CotDauVao[];
  readonly x: readonly (readonly (number | string)[])[];
  readonly y: readonly string[];
  readonly lop: readonly string[];
  readonly soDongTrongFile: readonly number[];
}

export interface LuaChonCot {
  readonly cotVao: readonly string[];
  readonly cotDoan: string;
  /** Số dòng trong file mà học sinh chọn bỏ (luồng 3a). */
  readonly boDong?: readonly number[];
}

/** Cột là số khi ít nhất một nửa ô có chữ của nó là số; khi đó ô chữ còn lại là ô lỗi. */
function xemCot(cacO: readonly GiaTriO[]): { kieu: KieuCot; giaTri: Set<string> } {
  const coChu = cacO.filter((o) => o !== null);
  const soLuongSo = coChu.filter((o) => docSo(o) !== null).length;
  const kieu: KieuCot = soLuongSo > 0 && soLuongSo * 2 >= coChu.length ? 'so' : 'chu';
  const giaTri = new Set(
    coChu.flatMap((o) => {
      if (kieu === 'chu') return [String(o)];
      const so = docSo(o);
      return so === null ? [] : [String(so)];
    }),
  );
  return { kieu, giaTri };
}

const lamDauVaoDuoc = (kieu: KieuCot, soGiaTri: number) =>
  kieu === 'so' || (soGiaTri > 0 && soGiaTri <= SO.soGiaTriChuToiDa);

export function phanTichCot(bang: Bang): ThongTinCot[] {
  return bang.tenCot.map((ten, cot) => {
    const { kieu, giaTri } = xemCot(bang.dong.map((d) => d[cot] ?? null));
    return { ten, kieu, soGiaTri: giaTri.size, lamDauVaoDuoc: lamDauVaoDuoc(kieu, giaTri.size) };
  });
}

function kiemTraLuaChon(bang: Bang, chon: LuaChonCot): LoiDuLieu[] {
  const loi: LoiDuLieu[] = [];
  const them = (thongBao: string) => loi.push({ ma: 'UC-D2', thongBao });
  if (chon.cotVao.length === 0) them('Hãy chọn ít nhất một cột đầu vào.');
  if (new Set(chon.cotVao).size !== chon.cotVao.length) them('Có cột đầu vào được chọn hai lần.');
  for (const ten of [...chon.cotVao, chon.cotDoan]) {
    if (!bang.tenCot.includes(ten)) them(`Bảng không có cột "${ten}".`);
  }
  if (chon.cotVao.includes(chon.cotDoan)) them(`Cột "${chon.cotDoan}" là cột cần đoán, không làm cột đầu vào được.`);
  return loi;
}

export function chuanBiBangDuDoan(bang: Bang, chon: LuaChonCot): { ketQua: KetQuaKiemTra; bang: BangDuDoan | null } {
  const loiChon = kiemTraLuaChon(bang, chon);
  if (loiChon.length > 0) return { ketQua: ketQuaKiemTra(loiChon), bang: null };

  const boDong = new Set(chon.boDong ?? []);
  const giu = bang.dong.flatMap((dong, i) => {
    const so = bang.soDongTrongFile[i] ?? 0;
    return boDong.has(so) ? [] : [{ dong, so }];
  });
  const viTriCot = (ten: string) => bang.tenCot.indexOf(ten);
  const oCua = (cot: number) => giu.map(({ dong }) => dong[cot] ?? null);

  const loiCot: LoiDuLieu[] = [];
  const cotVao = chon.cotVao.map((ten) => {
    const cot = viTriCot(ten);
    const { kieu, giaTri } = xemCot(oCua(cot));
    if (!lamDauVaoDuoc(kieu, giaTri.size)) {
      loiCot.push({
        ma: 'BR-D01',
        thongBao:
          giaTri.size === 0
            ? `Cột "${ten}" chưa có số liệu nào.`
            : `Cột "${ten}" có ${giaTri.size} giá trị chữ khác nhau, quá nhiều để làm đầu vào (tối đa ${SO.soGiaTriChuToiDa}). Hãy chọn cột khác.`,
        viTri: { cot: ten },
      });
    }
    const trung = kieu === 'chu' && lamDauVaoDuoc(kieu, giaTri.size) ? trungCachViet(oCua(cot)) : null;
    if (trung !== null) {
      loiCot.push({
        ma: 'BR-D01',
        thongBao: `Cột "${ten}" có cả "${trung[0]}" và "${trung[1]}". Nếu là cùng một giá trị, hãy viết giống nhau.`,
        viTri: { cot: ten },
      });
    }
    return { ten, cot, kieu, giaTri: [...giaTri].sort(xepChu) };
  });

  const cotDoan = viTriCot(chon.cotDoan);
  const lop = [...new Set(oCua(cotDoan).flatMap((o) => (o === null ? [] : [String(o)])))].sort(xepChu);
  const trungLop = trungCachViet(oCua(cotDoan));
  if (trungLop !== null) {
    loiCot.push({
      ma: 'BR-D02',
      thongBao: `Cột "${chon.cotDoan}" có cả "${trungLop[0]}" và "${trungLop[1]}". Nếu là cùng một kết quả, hãy viết giống nhau.`,
      viTri: { cot: chon.cotDoan },
    });
  }
  if (lop.length === 0) {
    loiCot.push({ ma: 'BR-D02', thongBao: `Cột "${chon.cotDoan}" chưa có số liệu nào.`, viTri: { cot: chon.cotDoan } });
  } else if (lop.length < 2) {
    loiCot.push({
      ma: 'BR-D02',
      thongBao: `Cột "${chon.cotDoan}" chỉ có 1 giá trị nên máy không học được. Hãy thêm dữ liệu có kết quả khác.`,
      viTri: { cot: chon.cotDoan },
    });
  } else if (lop.length > SO.soLopToiDa) {
    loiCot.push({
      ma: 'BR-D02',
      thongBao: `Cột "${chon.cotDoan}" có ${lop.length} giá trị khác nhau, quá nhiều để đoán (tối đa ${SO.soLopToiDa}).`,
      viTri: { cot: chon.cotDoan },
    });
  }
  if (giu.length < SO.soDongToiThieu) {
    loiCot.push({ ma: 'BR-D03', thongBao: `Cần ít nhất ${SO.soDongToiThieu} dòng số liệu, bảng đang có ${giu.length} dòng.` });
  }

  const loiO: LoiDuLieu[] = [];
  const loiCuaO = (o: GiaTriO, cotBang: number, ten: string, so: number, laSo: boolean): void => {
    const viTri = { cot: ten, dong: so };
    const cot = bang.cotTrongFile[cotBang] ?? cotBang;
    if (o === null) loiO.push({ ma: 'UC-D3', thongBao: `Ô ${tenO(cot, so)} đang trống.`, viTri });
    else if (laSo && docSo(o) === null) {
      const thongBao =
        typeof o === 'string' && MO_HO.test(o)
          ? `Ô ${tenO(cot, so)} ghi "${o}", máy không biết là ${o.replace(/[.,]/, '')} hay ${o.replace('.', ',')} lẻ. Hãy ghi số không có dấu ngăn hàng nghìn.`
          : `Ô ${tenO(cot, so)} có chữ "${String(o)}" trong cột số ${ten}.`;
      loiO.push({ ma: 'BR-D01', thongBao, viTri });
    }
  };
  const coTheKiemO = cotVao.filter((c) => lamDauVaoDuoc(c.kieu, c.giaTri.length));
  for (const { dong, so } of giu) {
    for (const c of coTheKiemO) loiCuaO(dong[c.cot] ?? null, c.cot, c.ten, so, c.kieu === 'so');
    if (lop.length > 0) loiCuaO(dong[cotDoan] ?? null, cotDoan, chon.cotDoan, so, false);
  }

  const tatCa = [...loiCot, ...loiO];
  if (tatCa.length > 0) {
    const bao = tatCa.slice(0, SO.soLoiBaoToiDa);
    if (tatCa.length > bao.length) bao.push({ ma: 'UC-D3', thongBao: `Còn ${tatCa.length - bao.length} ô lỗi khác.` });
    return { ketQua: ketQuaKiemTra(bao), bang: null };
  }

  return {
    ketQua: ketQuaKiemTra([]),
    bang: {
      cotVao: cotVao.map((c): CotDauVao => (c.kieu === 'so' ? { ten: c.ten, kieu: 'so' } : { ten: c.ten, kieu: 'chu', giaTri: c.giaTri })),
      x: giu.map(({ dong }) => cotVao.map((c) => (c.kieu === 'so' ? (docSo(dong[c.cot] ?? null) ?? 0) : String(dong[c.cot])))),
      y: giu.map(({ dong }) => String(dong[cotDoan])),
      lop,
      soDongTrongFile: giu.map(({ so }) => so),
    },
  };
}
