/**
 * Đưa âm thanh về 16 kHz một kênh và cắt thành mẫu 1 giây (BR-N04, BR-N05, P11, P60). Hàm TypeScript thuần.
 *
 * `ve16kMono` là hàm duy nhất đưa âm thanh về dạng YAMNet cần, dùng cho cả file tải lên và tiếng micro, cả
 * lúc huấn luyện và lúc nghe thử. Đổi tần số tự viết (không nhờ trình duyệt) để cùng số vào thì mọi trình
 * duyệt cho cùng số ra (P8).
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../chung/loi.js';
import type { AmNhieuKenh } from './tep-am.js';

/** Một mẫu âm thanh: đúng 16.000 số trong [-1, 1] (1 giây ở 16 kHz, một kênh). */
export interface DoanAm {
  readonly diem: Float32Array;
}

/** Số không hữu hạn thành 0, số ngoài [-1, 1] chặn lại. */
function sach(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return x > 1 ? 1 : x < -1 ? -1 : x;
}

/** Gộp các kênh thành một bằng trung bình (BR-N05). Kênh dài khác nhau thì lấy theo kênh ngắn nhất. */
export function veMono(kenh: readonly Float32Array[]): Float32Array {
  if (kenh.length === 0) return new Float32Array(0);
  const doDai = Math.min(...kenh.map((k) => k.length));
  const ra = new Float32Array(doDai);
  for (let i = 0; i < doDai; i++) {
    let tong = 0;
    for (const k of kenh) tong += sach(k[i]!);
    ra[i] = tong / kenh.length;
  }
  return ra;
}

/** Số điểm không của hàm sinc mỗi bên (độ dài bộ lọc). */
const SO_NUT = 16;
/** Số điểm bảng tra giữa hai điểm không liền nhau. */
const MAU_MOI_NUT = 512;
/** Lọc bỏ từ 90% tần số Nyquist mới trở lên, chừa chỗ cho dải chuyển tiếp của bộ lọc. */
const HE_SO_CAT = 0.9;

let bangNhan: Float64Array | undefined;

/** sinc(u) nhân cửa sổ Blackman, u tính bằng số điểm không, tra bảng nội suy tuyến tính. */
function nhan(u: number): number {
  bangNhan ??= (() => {
    const n = SO_NUT * MAU_MOI_NUT;
    const b = new Float64Array(n + 2);
    for (let i = 0; i <= n; i++) {
      const x = i / MAU_MOI_NUT;
      const sinc = i === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const w = 0.42 + 0.5 * Math.cos((Math.PI * x) / SO_NUT) + 0.08 * Math.cos((2 * Math.PI * x) / SO_NUT);
      b[i] = sinc * w;
    }
    return b;
  })();
  const t = u * MAU_MOI_NUT;
  const i = Math.floor(t);
  if (i >= SO_NUT * MAU_MOI_NUT) return 0;
  const f = t - i;
  return bangNhan[i]! * (1 - f) + bangNhan[i + 1]! * f;
}

/** Chu kỳ pha tối đa để tính sẵn bảng trọng số (44,1 → 16 kHz là 160, 22,05 → 16 kHz là 320). */
const SO_PHA_TOI_DA = 1024;

function ucln(a: number, b: number): number {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

/** Số điểm ra mỗi đoạn khi đổi tần số từng phần: 0,1 giây, dưới 1 ms trên máy dev. */
const DIEM_MOI_DOAN = 1600;

/** Đổi tần số chia thành từng đoạn điểm ra, để file dài chạy từng phần mà không đơ trang. */
export interface BoDoiTanSo {
  /** Mảng kết quả; đầy đủ khi đã làm hết các đoạn. */
  readonly ra: Float32Array;
  readonly soDoan: number;
  /** Tính đoạn thứ `i` (điểm ra từ i·1600). Các đoạn độc lập, làm theo thứ tự nào cũng ra cùng số. */
  readonly lamDoan: (i: number) => void;
}

/**
 * Tỉ lệ là phân số p/q với q nhỏ: điểm ra thứ j ở vị trí j·p/q, phần lẻ chỉ có q giá trị nên trọng số
 * từng pha tính sẵn một lần, vòng trong chỉ còn nhân cộng (nhanh hơn khoảng 5 lần).
 */
function taoTheoPha(am: Float32Array, ra: Float32Array, p: number, q: number, catTan: number, banKinh: number) {
  const n = am.length;
  const k = Math.floor(banKinh) + 1;
  const soTap = 2 * k + 2;
  const bang = new Float64Array(q * soTap);
  const tongPha = new Float64Array(q);
  for (let r = 0; r < q; r++) {
    const le = r / q;
    let tong = 0;
    for (let t = 0; t < soTap; t++) {
      // Điểm vào thứ i0 − k + t cách vị trí điểm ra (i0 + le) một khoảng |le + k − t|.
      const w = nhan(Math.abs(le + k - t) * catTan);
      bang[r * soTap + t] = w;
      tong += w;
    }
    tongPha[r] = tong;
  }
  return (tu: number, den: number): void => {
    for (let j = tu; j < den; j++) {
      const viTri = j * p;
      const i0 = Math.floor(viTri / q);
      const r = viTri - i0 * q;
      const dau = i0 - k;
      const goc = r * soTap;
      let tong = 0;
      const batDau = Math.max(0, -dau);
      const ketThuc = Math.min(soTap, n - dau);
      for (let t = batDau; t < ketThuc; t++) tong += bang[goc + t]! * am[dau + t]!;
      ra[j] = tong / tongPha[r]!;
    }
  };
}

/** Tỉ lệ lẻ (chu kỳ pha quá dài): tính trọng số từng điểm. */
function taoTrucTiep(am: Float32Array, ra: Float32Array, buoc: number, catTan: number, banKinh: number) {
  const n = am.length;
  return (tu: number, den: number): void => {
    for (let j = tu; j < den; j++) {
      const t = j * buoc;
      const dau = Math.ceil(t - banKinh);
      const cuoi = Math.floor(t + banKinh);
      let tong = 0;
      let trongSo = 0;
      for (let i = dau; i <= cuoi; i++) {
        const w = nhan(Math.abs(t - i) * catTan);
        trongSo += w;
        if (i >= 0 && i < n) tong += w * am[i]!;
      }
      ra[j] = trongSo > 0 ? tong / trongSo : 0;
    }
  };
}

/**
 * Bộ đổi tần số lấy mẫu bằng bộ lọc sinc cửa sổ Blackman (P60). Hạ tần số thì lọc bỏ phần cao hơn Nyquist
 * mới để tiếng cao không dội thành tiếng giả. Mỗi điểm ra chia cho tổng trọng số nên tiếng một chiều giữ
 * đúng giá trị; hai đầu đoạn coi như im lặng.
 */
export function taoBoDoiTanSo(am: Float32Array, tanSoGoc: number, tanSoDich: number): BoDoiTanSo {
  if (!(tanSoGoc > 0) || !(tanSoDich > 0) || !Number.isFinite(tanSoGoc) || !Number.isFinite(tanSoDich)) {
    throw new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Tần số lấy mẫu không hợp lệ.' });
  }
  if (tanSoGoc === tanSoDich || am.length === 0) {
    const ra = tanSoGoc === tanSoDich ? am.slice() : new Float32Array(0);
    return { ra, soDoan: 0, lamDoan: () => {} };
  }
  const ra = new Float32Array(Math.round((am.length * tanSoDich) / tanSoGoc));
  // Tần số cắt tính theo Nyquist của tần số gốc: hạ tần số thì cắt thấp hơn theo tỉ lệ.
  const catTan = Math.min(1, tanSoDich / tanSoGoc) * HE_SO_CAT;
  const banKinh = SO_NUT / catTan;
  let lam: (tu: number, den: number) => void;
  const g = Number.isInteger(tanSoGoc) && Number.isInteger(tanSoDich) ? ucln(tanSoGoc, tanSoDich) : 0;
  if (g > 0 && tanSoDich / g <= SO_PHA_TOI_DA) lam = taoTheoPha(am, ra, tanSoGoc / g, tanSoDich / g, catTan, banKinh);
  else lam = taoTrucTiep(am, ra, tanSoGoc / tanSoDich, catTan, banKinh);
  return {
    ra,
    soDoan: Math.ceil(ra.length / DIEM_MOI_DOAN),
    lamDoan: (i) => lam(i * DIEM_MOI_DOAN, Math.min(ra.length, (i + 1) * DIEM_MOI_DOAN)),
  };
}

/** Đổi tần số một lượt (đồng bộ). */
export function doiTanSo(am: Float32Array, tanSoGoc: number, tanSoDich: number): Float32Array {
  const bo = taoBoDoiTanSo(am, tanSoGoc, tanSoDich);
  for (let i = 0; i < bo.soDoan; i++) bo.lamDoan(i);
  return bo.ra;
}

/**
 * Hàm duy nhất đưa âm thanh về 16 kHz một kênh (BR-N05), cho file, micro, huấn luyện và nghe thử. Trả bộ
 * đổi tần số để file dài chạy từng phần; `ve16kMono` chạy hết một lượt.
 */
export function taoBoVe16kMono(am: AmNhieuKenh): BoDoiTanSo {
  return taoBoDoiTanSo(veMono(am.kenh), am.tanSo, CAU_HINH.nghe.tanSoLayMau);
}

/** Đưa về 16 kHz một kênh một lượt, cho đoạn ngắn như 1 giây từ micro. */
export function ve16kMono(am: AmNhieuKenh): Float32Array {
  const bo = taoBoVe16kMono(am);
  for (let i = 0; i < bo.soDoan; i++) bo.lamDoan(i);
  return bo.ra;
}

/**
 * Cắt âm thanh 16 kHz thành các mẫu 1 giây (BR-N04). Phần thừa cuối từ 0,5 giây trở lên thì chèn im lặng
 * cho đủ 1 giây, ngắn hơn thì bỏ (P11). Mỗi mẫu là mảng riêng 16.000 số.
 */
export function catMau(am16k: Float32Array): Float32Array[] {
  const { tanSoLayMau, doDaiMauGiay, doanThuaToiThieuGiay } = CAU_HINH.nghe;
  const doDai = tanSoLayMau * doDaiMauGiay;
  const thuaToiThieu = Math.round(tanSoLayMau * doanThuaToiThieuGiay);
  const mau: Float32Array[] = [];
  for (let tu = 0; tu < am16k.length; tu += doDai) {
    const conLai = am16k.length - tu;
    if (conLai < doDai && conLai < thuaToiThieu) break;
    const m = new Float32Array(doDai);
    m.set(am16k.subarray(tu, tu + doDai));
    mau.push(m);
  }
  return mau;
}

/** Số liệu vẽ hình sóng âm (UC-N2): mỗi cột có điểm thấp nhất và cao nhất của phần âm thanh ứng với cột đó. */
export function songAm(am: Float32Array, soCot: number): { thap: number[]; cao: number[] } {
  const thap: number[] = [];
  const cao: number[] = [];
  const n = am.length;
  const cot = Math.min(Math.floor(soCot), n);
  for (let c = 0; c < cot; c++) {
    const tu = Math.floor((c * n) / cot);
    const den = Math.floor(((c + 1) * n) / cot);
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = tu; i < den; i++) {
      const x = am[i]!;
      if (x < lo) lo = x;
      if (x > hi) hi = x;
    }
    thap.push(lo);
    cao.push(hi);
  }
  return { thap, cao };
}
