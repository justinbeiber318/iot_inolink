/**
 * Nhận bảng số cho Chia nhóm (UC-G1, P44): chọn các cột số, chỉ ra ô trống, ô có chữ và số viết mơ hồ,
 * cho học sinh bỏ dòng lỗi, báo khi chưa đủ mẫu tối thiểu (BR-G02 với K nhỏ nhất). Chia nhóm chỉ dùng
 * cột số (BR-G03). Phần ảnh (MobileNet) thêm khi có 2D.1, 2D.2. Hàm TypeScript thuần.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { tenO, type Bang, type GiaTriO } from '../../chung/doc-bang.js';
import { docSo, giaiThichSoMoHo, laSoMoHo } from '../../chung/doc-so.js';
import { ketQuaKiemTra, type KetQuaKiemTra } from '../../chung/khuon-module.js';
import type { LoiDuLieu } from '../../chung/loi.js';

const CN = CAU_HINH.chiaNhom;

export interface LuaChonCotChiaNhom {
  readonly cot: readonly string[];
  /** Số dòng trong file mà học sinh chọn bỏ. */
  readonly boDong?: readonly number[];
}

/** Bảng số sẵn để chuẩn hóa rồi chia nhóm: mỗi dòng là một mẫu. */
export interface BangChiaNhom {
  readonly cot: readonly string[];
  readonly x: readonly (readonly number[])[];
  /** Để giao diện chỉ đúng dòng học sinh thấy trong file. */
  readonly soDongTrongFile: readonly number[];
}

function loiChon(bang: Bang, chon: LuaChonCotChiaNhom): LoiDuLieu[] {
  const loi: LoiDuLieu[] = [];
  const them = (thongBao: string) => loi.push({ ma: 'UC-G1', thongBao });
  if (chon.cot.length === 0) them('Hãy chọn ít nhất một cột số để chia nhóm.');
  if (new Set(chon.cot).size !== chon.cot.length) them('Có cột được chọn hai lần.');
  for (const ten of chon.cot) if (!bang.tenCot.includes(ten)) them(`Bảng không có cột "${ten}".`);
  return loi;
}

/** Cột là số khi ít nhất một nửa ô có chữ của nó là số (như Dự đoán, P29). `so` là ô đã đọc thành số. */
function laCotSo(cacO: readonly GiaTriO[], so: readonly (number | null)[]): boolean {
  let coChu = 0;
  let soLuongSo = 0;
  cacO.forEach((o, i) => {
    if (o === null) return;
    coChu++;
    if (so[i] !== null) soLuongSo++;
  });
  return soLuongSo > 0 && soLuongSo * 2 >= coChu;
}

export function chuanBiBangChiaNhom(bang: Bang, chon: LuaChonCotChiaNhom): { ketQua: KetQuaKiemTra; bang: BangChiaNhom | null } {
  const loiLuaChon = loiChon(bang, chon);
  if (loiLuaChon.length > 0) return { ketQua: ketQuaKiemTra(loiLuaChon), bang: null };

  const boDong = new Set(chon.boDong ?? []);
  const giu = bang.dong.flatMap((dong, i) => {
    const so = bang.soDongTrongFile[i] ?? 0;
    return boDong.has(so) ? [] : [{ dong, so }];
  });
  // Mỗi ô đọc thành số đúng một lần (bảng 5000 × 50 có 250 nghìn ô).
  const cot = chon.cot.map((ten) => {
    const viTri = bang.tenCot.indexOf(ten);
    const o = giu.map(({ dong }) => dong[viTri] ?? null);
    return { ten, viTri, o, so: o.map(docSo) };
  });

  const loiCot: LoiDuLieu[] = [];
  const cotSo = cot.filter(({ ten, o, so }) => {
    if (laCotSo(o, so)) return true;
    loiCot.push({ ma: 'BR-G03', thongBao: `Cột "${ten}" không phải cột số. Chia nhóm chỉ dùng cột số.`, viTri: { cot: ten } });
    return false;
  });
  const toiThieu = CN.soMauMoiNhom * CN.kNhoNhat;
  if (giu.length < toiThieu) {
    loiCot.push({ ma: 'BR-G02', thongBao: `Chia nhóm cần ít nhất ${toiThieu} mẫu, bảng đang có ${giu.length} dòng.` });
  }

  const loiO: LoiDuLieu[] = [];
  giu.forEach(({ so: soDong }, i) => {
    for (const { ten, viTri, o: cacO, so } of cotSo) {
      const o = cacO[i] ?? null;
      if (so[i] !== null) continue;
      const oFile = tenO(bang.cotTrongFile[viTri] ?? viTri, soDong);
      const viTriLoi = { cot: ten, dong: soDong };
      if (o === null) loiO.push({ ma: 'UC-G1', thongBao: `Ô ${oFile} đang trống.`, viTri: viTriLoi });
      else if (typeof o === 'string' && laSoMoHo(o)) loiO.push({ ma: 'BR-G03', thongBao: `Ô ${oFile} ghi "${o}", ${giaiThichSoMoHo(o)}`, viTri: viTriLoi });
      else loiO.push({ ma: 'BR-G03', thongBao: `Ô ${oFile} có chữ "${String(o)}", Chia nhóm chỉ dùng cột số.`, viTri: viTriLoi });
    }
  });

  const tatCa = [...loiCot, ...loiO];
  if (tatCa.length > 0) {
    const bao = tatCa.slice(0, CN.soLoiBaoToiDa);
    if (tatCa.length > bao.length) bao.push({ ma: 'UC-G1', thongBao: `Còn ${tatCa.length - bao.length} ô lỗi khác.` });
    return { ketQua: ketQuaKiemTra(bao), bang: null };
  }
  return {
    ketQua: ketQuaKiemTra([]),
    bang: {
      cot: chon.cot,
      x: giu.map((_, i) => cot.map(({ so }) => so[i] ?? 0)),
      soDongTrongFile: giu.map(({ so }) => so),
    },
  };
}
