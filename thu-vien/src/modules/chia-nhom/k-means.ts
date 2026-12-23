/**
 * K-means kiểu Lloyd (BA mục 9), giống `KMeans(algorithm='lloyd', tol=0, n_init=1)` của scikit-learn khi
 * cùng tâm ban đầu (P43). Nhận tâm ban đầu từ ngoài, trả tâm sau từng vòng để giao diện vẽ hoạt ảnh, xử lý
 * nhóm rỗng. Chạy từng vòng (generator) để module chia nhỏ được (P39). Hàm TypeScript thuần.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../chung/loi.js';
import { taoNgauNhien } from '../../chung/ngau-nhien.js';

const CN = CAU_HINH.chiaNhom;
type MaTran = readonly (readonly number[])[];

export interface KetQuaKMeans {
  /** Nhóm của từng mẫu, từ 0 tới K − 1. */
  readonly nhan: number[];
  readonly tam: number[][];
  /** Tâm ban đầu rồi tâm sau mỗi vòng; phần tử cuối bằng `tam`. */
  readonly cacVong: number[][][];
  readonly soVong: number;
  /** Tổng bình phương khoảng cách từ mẫu tới tâm nhóm của nó. */
  readonly quanTinh: number;
}

function binhPhuongKhoangCach(a: readonly number[], b: readonly number[]): number {
  let s = 0;
  for (let j = 0; j < a.length; j++) s += ((a[j] ?? 0) - (b[j] ?? 0)) ** 2;
  return s;
}

/** Nhóm có tâm gần nhất; cách đều thì lấy nhóm đứng trước (UC-G2 bước 7). */
export function nhomGanNhat(tam: MaTran, dong: readonly number[]): number {
  let tot = 0;
  let ganNhat = Number.POSITIVE_INFINITY;
  for (let c = 0; c < tam.length; c++) {
    const d = binhPhuongKhoangCach(dong, tam[c] ?? []);
    if (d < ganNhat) {
      ganNhat = d;
      tot = c;
    }
  }
  return tot;
}

/** Số mẫu khác nhau, đếm tới `toiDa` thì thôi (đủ để biết chia được K nhóm không, không phải so cả bảng). */
export function soMauKhacNhau(x: MaTran, toiDa: number): number {
  const dai: (readonly number[])[] = [];
  for (const dong of x) {
    if (!dai.some((m) => m.every((v, j) => v === dong[j]))) dai.push(dong);
    if (dai.length >= toiDa) break;
  }
  return dai.length;
}

/** BR-G01: K từ 2 đến 8. BR-G02 (P9): ít nhất 3 × K mẫu. */
export function kiemTraK(soMau: number, k: number): void {
  if (!Number.isInteger(k) || k < CN.kNhoNhat || k > CN.kLonNhat) {
    throw new LoiHuanLuyenMay({ ma: 'BR-G01', thongBao: `Số nhóm K phải là số nguyên từ ${CN.kNhoNhat} đến ${CN.kLonNhat}.` });
  }
  const can = CN.soMauMoiNhom * k;
  if (soMau < can) {
    throw new LoiHuanLuyenMay({
      ma: 'BR-G02',
      thongBao: `Chia ${k} nhóm cần ít nhất ${can} mẫu, đang có ${soMau}. Hãy thêm mẫu hoặc giảm K.`,
    });
  }
}

function kiemTraMaTran(x: MaTran, tam: MaTran): void {
  const d = x[0]?.length ?? 0;
  const hopLe =
    d > 0 && x.every((r) => r.length === d && r.every(Number.isFinite)) && tam.every((t) => t.length === d && t.every(Number.isFinite));
  if (!hopLe) throw new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Dữ liệu đưa vào K-means không hợp lệ.' });
}

/**
 * Chọn K tâm ban đầu kiểu k-means++ theo hạt giống (P43): tâm đầu là một mẫu ngẫu nhiên, mỗi tâm sau là
 * một mẫu, mẫu càng xa các tâm đã chọn càng dễ được chọn. Vẫn ngẫu nhiên nên "Chia lại" ra kết quả khác (BA 4a).
 */
export function* chonTamBanDauTungBuoc(x: MaTran, k: number, hatGiong: number): Generator<void, number[][], void> {
  kiemTraK(x.length, k);
  kiemTraMaTran(x, []);
  const khacNhau = soMauKhacNhau(x, k);
  if (khacNhau < k) {
    throw new LoiHuanLuyenMay({
      ma: 'BR-G02',
      thongBao: `Chỉ có ${khacNhau} mẫu khác nhau, không chia được ${k} nhóm. Hãy thêm mẫu khác hoặc giảm K.`,
    });
  }
  const ngauNhien = taoNgauNhien(hatGiong);
  const tam: number[][] = [[...(x[Math.floor(ngauNhien() * x.length)] ?? [])]];
  const ganNhat = x.map((r) => binhPhuongKhoangCach(r, tam[0] ?? []));
  while (tam.length < k) {
    const tong = ganNhat.reduce((a, b) => a + b, 0);
    let r = ngauNhien() * tong;
    let chon = ganNhat.findIndex((w) => w > 0);
    for (let i = 0; i < x.length; i++) {
      const w = ganNhat[i] ?? 0;
      if (w <= 0) continue;
      chon = i;
      if (r < w) break;
      r -= w;
    }
    const moi = [...(x[chon] ?? [])];
    tam.push(moi);
    for (let i = 0; i < x.length; i++) ganNhat[i] = Math.min(ganNhat[i] ?? 0, binhPhuongKhoangCach(x[i] ?? [], moi));
    yield;
  }
  return tam;
}

export function chonTamBanDau(x: MaTran, k: number, hatGiong: number): number[][] {
  const buoc = chonTamBanDauTungBuoc(x, k, hatGiong);
  for (;;) {
    const r = buoc.next();
    if (r.done === true) return r.value;
  }
}

/** Mỗi bước con của một vòng làm khoảng bấy nhiêu phép nhân cộng (vài ms), để vòng lớn không đơ trang. */
const PHEP_TINH_MOI_BUOC = 200_000;

/**
 * Chạy từng vòng: giá trị nhả ra là tâm sau mỗi vòng gán nhóm rồi dời tâm. Dữ liệu lớn thì giữa một vòng
 * còn nhả `null` sau mỗi khối dòng (P46), để chạy từng phần không đơ trang. Dừng khi tâm đứng yên hẳn
 * hoặc hết số vòng.
 */
export function* kMeansTungVong(
  x: MaTran,
  tamBanDau: MaTran,
  soVongToiDa: number = CN.soVongToiDa,
): Generator<number[][] | null, KetQuaKMeans, void> {
  const k = tamBanDau.length;
  kiemTraK(x.length, k);
  kiemTraMaTran(x, tamBanDau);
  const n = x.length;
  const d = x[0]?.length ?? 0;
  const khoi = Math.max(1, Math.floor(PHEP_TINH_MOI_BUOC / (k * d)));
  let tam = tamBanDau.map((t) => [...t]);
  const cacVong = [tam.map((t) => [...t])];
  const nhan = new Array<number>(n).fill(-1);
  let soVong = 0;

  while (soVong < Math.max(1, soVongToiDa)) {
    soVong++;
    const tong = tam.map(() => new Array<number>(d).fill(0));
    const dem = new Array<number>(k).fill(0);
    // Vòng nóng: viết bằng for cho nhanh, giữ thứ tự cộng như trước để vẫn khớp scikit-learn.
    for (let i = 0; i < n; i++) {
      const dong = x[i] ?? [];
      const c = nhomGanNhat(tam, dong);
      nhan[i] = c;
      dem[c] = (dem[c] ?? 0) + 1;
      const t = tong[c] ?? [];
      for (let j = 0; j < d; j++) t[j] = (t[j] ?? 0) + (dong[j] ?? 0);
      if ((i + 1) % khoi === 0 && i + 1 < n) yield null;
    }
    // Nhóm rỗng: lấy mẫu xa tâm cũ của nó nhất làm tâm mới (như scikit-learn); xa bằng nhau thì mẫu đứng trước.
    const rong = dem.flatMap((c, i) => (c === 0 ? [i] : []));
    if (rong.length > 0) {
      const xa = x
        .map((dong, i) => ({ i, d: binhPhuongKhoangCach(dong, tam[nhan[i] ?? 0] ?? []) }))
        .sort((a, b) => b.d - a.d || a.i - b.i);
      rong.forEach((c, thu) => {
        const { i } = xa[thu] ?? { i: 0 };
        const dong = x[i] ?? [];
        const cu = nhan[i] ?? 0;
        dong.forEach((v, j) => ((tong[cu] ?? [])[j] = ((tong[cu] ?? [])[j] ?? 0) - v));
        dem[cu] = (dem[cu] ?? 0) - 1;
        tong[c] = [...dong];
        dem[c] = 1;
      });
    }
    const tamMoi = tong.map((t, c) => ((dem[c] ?? 0) > 0 ? t.map((v) => v / (dem[c] ?? 1)) : t));
    const dichChuyen = tamMoi.reduce((s, t, c) => s + binhPhuongKhoangCach(t, tam[c] ?? []), 0);
    tam = tamMoi;
    cacVong.push(tam.map((t) => [...t]));
    yield tam.map((t) => [...t]);
    // scikit-learn dừng khi nhãn không đổi hoặc tâm đứng yên hẳn (tol=0); nhãn không đổi thì tâm tính lại
    // cũng y như cũ, nên hai điều kiện xảy ra cùng một vòng.
    if (dichChuyen <= 0) break;
  }
  // Gán nhóm lại theo tâm cuối để nhãn khớp tâm (cần khi dừng vì hết số vòng).
  let quanTinh = 0;
  for (let i = 0; i < n; i++) {
    const dong = x[i] ?? [];
    const c = nhomGanNhat(tam, dong);
    nhan[i] = c;
    quanTinh += binhPhuongKhoangCach(dong, tam[c] ?? []);
    if ((i + 1) % khoi === 0 && i + 1 < n) yield null;
  }
  return { nhan, tam, cacVong, soVong, quanTinh };
}

export function kMeans(x: MaTran, tamBanDau: MaTran, soVongToiDa?: number): KetQuaKMeans {
  const buoc = kMeansTungVong(x, tamBanDau, soVongToiDa);
  for (;;) {
    const r = buoc.next();
    if (r.done === true) return r.value;
  }
}
