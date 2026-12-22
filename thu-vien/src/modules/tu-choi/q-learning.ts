/**
 * Q-learning cho Dạy máy tự chơi (BA mục 8, UC-C3, UC-C5). Hàm TypeScript thuần, số ngẫu nhiên từ
 * bộ sinh số có hạt giống (quy tắc 3, P8). Điểm: đi sang ô trống −1, tới đích +10 và hết lượt, đâm
 * vật cản hoặc ra ngoài bàn −50, đứng yên và hết lượt (BR-C03, P3, P5, P33). Mỗi lượt tối đa
 * 2 × số ô bước (BR-C04, P33). Độ tò mò giảm đều về mức cuối ở nửa số lượt rồi giữ (BR-C05, P4, P33).
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { nemLoiNeuDaDung } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import { taoNgauNhien } from '../../chung/ngau-nhien.js';
import { kiemTraBanCo, timO, type BanCo, type ViTri } from './ban-co.js';

const TC = CAU_HINH.tuChoi;

export const CAC_HUONG = ['len', 'xuong', 'trai', 'phai'] as const;
export type Huong = (typeof CAC_HUONG)[number];
const BUOC: Readonly<Record<Huong, ViTri>> = {
  len: { hang: -1, cot: 0 },
  xuong: { hang: 1, cot: 0 },
  trai: { hang: 0, cot: -1 },
  phai: { hang: 0, cot: 1 },
};

/** Luật thưởng phạt học sinh sửa được (UC-C2). */
export interface LuatThuong {
  readonly toiDich: number;
  readonly moiBuoc: number;
  readonly dam: number;
}

export interface ThamSoHoc {
  readonly soLuot: number;
  /** Tốc độ học. */
  readonly alpha: number;
  readonly gamma: number;
  /** Độ tò mò ở lượt đầu và lượt cuối. */
  readonly epsilonDau: number;
  readonly epsilonCuoi: number;
  /** Lưu cùng bài để chạy lại ra đúng kết quả (P8). */
  readonly hatGiong: number;
}

export type KetThucLuot = 'toi-dich' | 'dam' | 'het-buoc';

/** Một lượt chơi, đủ để giao diện vẽ hoạt ảnh: các ô xe đi qua (gồm ô đầu) và hướng mỗi bước. */
export interface Luot {
  readonly duong: readonly ViTri[];
  readonly huong: readonly Huong[];
  readonly tongDiem: number;
  readonly ketThuc: KetThucLuot;
}

/** Sổ ghi điểm: `gia[(hang * soCot + cot) * 4 + chỉ số hướng]` theo thứ tự `CAC_HUONG`. */
export interface BangQ {
  readonly soHang: number;
  readonly soCot: number;
  readonly gia: Float64Array;
}

export interface KetQuaHuanLuyenQ {
  readonly bangQ: BangQ;
  readonly tongDiemMoiLuot: readonly number[];
  readonly ketThucMoiLuot: readonly KetThucLuot[];
}

export interface TuyChonHuanLuyenQ {
  /** Gọi sau mỗi lượt: lượt vừa chơi, độ tò mò đã dùng, số thứ tự lượt (từ 1). */
  readonly khiXongLuot?: (luot: Luot, epsilon: number, soThuTu: number) => void;
  readonly tinHieuDung?: AbortSignal;
  /** P12: huấn luyện tiếp từ bảng cũ. Bảng cũ không bị sửa. */
  readonly bangQBanDau?: BangQ;
}

export const luatMacDinh = (): LuatThuong => ({ ...TC.diem });

export function thamSoMacDinh(ban: BanCo, hatGiong: number): ThamSoHoc {
  const canhLon = Math.max(ban.o.length, ban.o[0]?.length ?? 0);
  return {
    soLuot: canhLon <= TC.soLuot.canhBanNhoToiDa ? TC.soLuot.banNho : TC.soLuot.banLon,
    alpha: TC.alpha,
    gamma: TC.gamma,
    epsilonDau: TC.epsilon.dau,
    epsilonCuoi: TC.epsilon.cuoi,
    hatGiong,
  };
}

/** BR-C04, P33: số bước tối đa mỗi lượt, cả khi chạy thử. */
export function soBuocToiDa(ban: BanCo): number {
  return TC.buocToiDaMoiO * ban.o.length * (ban.o[0]?.length ?? 0);
}

export function kiemTraLuat(luat: LuatThuong): LoiDuLieu | null {
  const ok = [luat.toiDich, luat.moiBuoc, luat.dam].every((d) => Number.isFinite(d) && Math.abs(d) <= TC.diemTuyetDoiToiDa);
  return ok ? null : { ma: 'UC-C2', thongBao: `Điểm thưởng phạt phải là số từ −${TC.diemTuyetDoiToiDa} đến ${TC.diemTuyetDoiToiDa}.` };
}

export function kiemTraThamSo(t: ThamSoHoc): LoiDuLieu | null {
  const trongDoan = (x: number, a: number, b: number) => Number.isFinite(x) && x >= a && x <= b;
  const loi = (thongBao: string): LoiDuLieu => ({ ma: 'UC-C3', thongBao });
  if (!Number.isInteger(t.soLuot) || t.soLuot < 1 || t.soLuot > TC.soLuotToiDa) return loi(`Số lượt phải từ 1 đến ${TC.soLuotToiDa}.`);
  if (!trongDoan(t.alpha, 0, 1) || t.alpha === 0) return loi('Tốc độ học phải lớn hơn 0 và không quá 1.');
  if (!trongDoan(t.gamma, 0, 1) || t.gamma === 1) return loi('Hệ số nhìn xa (gamma) phải từ 0 tới dưới 1.');
  if (!trongDoan(t.epsilonDau, 0, 1) || !trongDoan(t.epsilonCuoi, 0, t.epsilonDau)) {
    return loi('Độ tò mò phải từ 0 đến 1, và lúc cuối không lớn hơn lúc đầu.');
  }
  if (!Number.isInteger(t.hatGiong) || t.hatGiong < 0 || t.hatGiong >= 2 ** 32) return loi('Hạt giống ngẫu nhiên không hợp lệ.');
  return null;
}

const chiSo = (bang: BangQ, o: ViTri) => (o.hang * bang.soCot + o.cot) * CAC_HUONG.length;

/** Bước đi: ô mới (đứng yên nếu đâm), điểm nhận, lượt có kết thúc không. */
function diMotBuoc(ban: BanCo, tu: ViTri, huong: Huong, luat: LuatThuong) {
  const toi = { hang: tu.hang + BUOC[huong].hang, cot: tu.cot + BUOC[huong].cot };
  const o = ban.o[toi.hang]?.[toi.cot];
  if (o === undefined || o === 'vat-can') return { o: tu, diem: luat.dam, ketThuc: 'dam' as const };
  if (o === 'dich') return { o: toi, diem: luat.toiDich, ketThuc: 'toi-dich' as const };
  return { o: toi, diem: luat.moiBuoc, ketThuc: null };
}

/** Hướng có điểm cao nhất. `chonNgauNhien` để phá thế hòa lúc học; không có thì lấy hướng đầu tiên. */
function huongTotNhat(bang: BangQ, o: ViTri, chonNgauNhien?: () => number): number {
  const goc = chiSo(bang, o);
  let max = -Infinity;
  const cacMax: number[] = [];
  for (let a = 0; a < CAC_HUONG.length; a++) {
    const q = bang.gia[goc + a] ?? 0;
    if (q > max) {
      max = q;
      cacMax.length = 0;
    }
    if (q === max) cacMax.push(a);
  }
  if (chonNgauNhien === undefined || cacMax.length === 1) return cacMax[0] ?? 0;
  return cacMax[Math.floor(chonNgauNhien() * cacMax.length)] ?? 0;
}

function maxQ(bang: BangQ, o: ViTri): number {
  const goc = chiSo(bang, o);
  return Math.max(...CAC_HUONG.map((_h, a) => bang.gia[goc + a] ?? 0));
}

function kiemTraDauVao(ban: BanCo, luat: LuatThuong, thamSo: ThamSoHoc, bangQBanDau?: BangQ): ViTri {
  const ketBan = kiemTraBanCo(ban);
  const loi = ketBan.loi[0] ?? kiemTraLuat(luat) ?? kiemTraThamSo(thamSo);
  if (loi) throw new LoiHuanLuyenMay(loi);
  if (bangQBanDau && (bangQBanDau.soHang !== ban.o.length || bangQBanDau.soCot !== ban.o[0]?.length)) {
    throw new LoiHuanLuyenMay({ ma: 'UC-C3', thongBao: 'Sổ ghi nhớ cũ là của bàn cờ khác kích thước, không học tiếp được.' });
  }
  const [xe] = timO(ban, 'xe');
  if (xe === undefined) throw new LoiHuanLuyenMay({ ma: 'BR-C02', thongBao: 'Bàn cờ chưa có xe.' });
  return xe;
}

/** UC-C3: huấn luyện xe. Đồng bộ; bàn tối đa 100 ô, 5.000 lượt chạy trong tích tắc. */
export function huanLuyenQ(
  ban: BanCo,
  luat: LuatThuong,
  thamSo: ThamSoHoc,
  tuyChon: TuyChonHuanLuyenQ = {},
): KetQuaHuanLuyenQ {
  const xe = kiemTraDauVao(ban, luat, thamSo, tuyChon.bangQBanDau);
  const soHang = ban.o.length;
  const soCot = ban.o[0]?.length ?? 0;
  const bangQ: BangQ = {
    soHang,
    soCot,
    gia: tuyChon.bangQBanDau ? Float64Array.from(tuyChon.bangQBanDau.gia) : new Float64Array(soHang * soCot * CAC_HUONG.length),
  };
  const ngauNhien = taoNgauNhien(thamSo.hatGiong);
  const gioiHan = soBuocToiDa(ban);
  const tongDiemMoiLuot: number[] = [];
  const ketThucMoiLuot: KetThucLuot[] = [];
  const { soLuot, alpha, gamma, epsilonDau, epsilonCuoi } = thamSo;

  for (let lan = 0; lan < soLuot; lan++) {
    if (tuyChon.tinHieuDung) nemLoiNeuDaDung(tuyChon.tinHieuDung);
    // P33: giảm đều tới epsilonCuoi ở nửa số lượt rồi giữ. Giảm đều suốt cả quãng thì xe học không ra (đã đo).
    const epsilon = Math.max(epsilonCuoi, epsilonDau + ((epsilonCuoi - epsilonDau) * lan) / Math.max(1, (soLuot - 1) * TC.epsilon.giamHetSauTiLe));
    let o = xe;
    const duong: ViTri[] = [o];
    const huong: Huong[] = [];
    let tongDiem = 0;
    let ketThuc: KetThucLuot = 'het-buoc';

    while (huong.length < gioiHan) {
      const a = ngauNhien() < epsilon ? Math.floor(ngauNhien() * CAC_HUONG.length) : huongTotNhat(bangQ, o, ngauNhien);
      const h = CAC_HUONG[a] ?? 'len';
      const buoc = diMotBuoc(ban, o, h, luat);
      const k = chiSo(bangQ, o) + a;
      const dich = buoc.ketThuc === null ? buoc.diem + gamma * maxQ(bangQ, buoc.o) : buoc.diem;
      bangQ.gia[k] = (bangQ.gia[k] ?? 0) + alpha * (dich - (bangQ.gia[k] ?? 0));
      huong.push(h);
      tongDiem += buoc.diem;
      if (buoc.ketThuc === 'dam') {
        ketThuc = 'dam';
        break;
      }
      o = buoc.o;
      duong.push(o);
      if (buoc.ketThuc === 'toi-dich') {
        ketThuc = 'toi-dich';
        break;
      }
    }
    const luot: Luot = { duong, huong, tongDiem, ketThuc };
    tongDiemMoiLuot.push(tongDiem);
    ketThucMoiLuot.push(ketThuc);
    tuyChon.khiXongLuot?.(luot, epsilon, lan + 1);
  }
  if (tuyChon.tinHieuDung) nemLoiNeuDaDung(tuyChon.tinHieuDung);
  return { bangQ, tongDiemMoiLuot, ketThucMoiLuot };
}

/** UC-C5: xe đi theo sổ, độ tò mò 0, vẫn giới hạn số bước (quy tắc 5). Hòa điểm thì lấy hướng đầu tiên. */
export function chayThu(ban: BanCo, bangQ: BangQ, luat: LuatThuong): Luot {
  const [xe] = timO(ban, 'xe');
  if (xe === undefined) throw new LoiHuanLuyenMay({ ma: 'BR-C02', thongBao: 'Bàn cờ chưa có xe.' });
  if (bangQ.soHang !== ban.o.length || bangQ.soCot !== ban.o[0]?.length) {
    throw new LoiHuanLuyenMay({ ma: 'UC-C3', thongBao: 'Sổ ghi nhớ là của bàn cờ khác kích thước.' });
  }
  let o = xe;
  const duong: ViTri[] = [o];
  const huong: Huong[] = [];
  let tongDiem = 0;
  const gioiHan = soBuocToiDa(ban);
  while (huong.length < gioiHan) {
    const h = CAC_HUONG[huongTotNhat(bangQ, o)] ?? 'len';
    const buoc = diMotBuoc(ban, o, h, luat);
    huong.push(h);
    tongDiem += buoc.diem;
    if (buoc.ketThuc === 'dam') return { duong, huong, tongDiem, ketThuc: 'dam' };
    o = buoc.o;
    duong.push(o);
    if (buoc.ketThuc === 'toi-dich') return { duong, huong, tongDiem, ketThuc: 'toi-dich' };
  }
  return { duong, huong, tongDiem, ketThuc: 'het-buoc' };
}
