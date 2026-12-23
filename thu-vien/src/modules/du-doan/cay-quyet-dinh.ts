/**
 * Cây quyết định cho Dạy máy dự đoán (BA mục 7, BR-D04, BR-D05). Hàm TypeScript thuần, không TF.js.
 *
 * Chia nút giống `DecisionTreeClassifier(criterion='gini')` của scikit-learn để đối chiếu được (P37):
 * số đầu vào làm tròn về float32, ngưỡng là trung điểm hai giá trị liền nhau, nhánh trái là x <= ngưỡng,
 * vẫn chia khi Gini không giảm, hai cách chia tốt ngang nhau thì lấy cột đứng trước, ngưỡng nhỏ hơn.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../chung/loi.js';
import { chayTungPhan } from '../../chung/chay-nen.js';
import { taoNgauNhien } from '../../chung/ngau-nhien.js';
import type { BangDuDoan, CotDauVao } from './kiem-tra-bang.js';

const SO = CAU_HINH.duDoan;
/** Hai giá trị cách nhau không quá mức này coi là bằng nhau (FEATURE_THRESHOLD của scikit-learn). */
const SAI_SO_GIA_TRI = 1e-7;

/** Một cột số, hoặc một giá trị của cột chữ sau khi mã hóa one-hot. */
export type DacTrung =
  | { readonly cot: string; readonly kieu: 'so' }
  | { readonly cot: string; readonly kieu: 'chu'; readonly giaTri: string };

export interface NutLa {
  readonly loai: 'la';
  /** Số dòng học của từng lớp rơi vào nút. */
  readonly soMau: readonly number[];
}

export interface NutChia {
  readonly loai: 'chia';
  readonly soMau: readonly number[];
  readonly dacTrung: number;
  /** Dòng có giá trị <= ngưỡng đi sang trái. */
  readonly nguong: number;
  readonly trai: NutCay;
  readonly phai: NutCay;
}

export type NutCay = NutLa | NutChia;

export interface CayQuyetDinh {
  /** Tên và kiểu từng cột đầu vào, để dự đoán đúng cả khi mở ở máy khác (BR-D06). */
  readonly cotVao: readonly CotDauVao[];
  readonly dacTrung: readonly DacTrung[];
  readonly lop: readonly string[];
  readonly doSau: number;
  readonly goc: NutCay;
}

export function maHoaCot(cotVao: readonly CotDauVao[]): DacTrung[] {
  return cotVao.flatMap((c): DacTrung[] =>
    c.kieu === 'so' ? [{ cot: c.ten, kieu: 'so' }] : c.giaTri.map((g) => ({ cot: c.ten, kieu: 'chu', giaTri: g })),
  );
}

/**
 * Một dòng thành dãy số. Huấn luyện và dự đoán dùng chung hàm này (quy tắc 4). Cột chữ mã hóa one-hot,
 * giá trị không có trong cột cho toàn số 0. Số làm tròn về float32 như scikit-learn.
 */
export function maHoaDong(cotVao: readonly CotDauVao[], dong: readonly (number | string)[]): number[] {
  return cotVao.flatMap((c, i) => {
    const o = dong[i];
    if (c.kieu === 'so') return [Math.fround(typeof o === 'number' ? o : Number.NaN)];
    return c.giaTri.map((g) => (o === g ? 1 : 0));
  });
}

/**
 * Giấu 20% số dòng của mỗi lớp để kiểm tra (BR-D05, P37). Cùng hạt giống và cùng dữ liệu thì cùng cách
 * chia. Làm tròn 20% của n luôn nhỏ hơn n, nên lớp nào cũng còn dòng để học. Trả chỉ số dòng, xếp tăng dần.
 */
export function chiaHocKiemTra(y: readonly number[], soLop: number, hatGiong: number): { hoc: number[]; kiemTra: number[] } {
  const ngauNhien = taoNgauNhien(hatGiong);
  const kiemTra: number[] = [];
  for (let lop = 0; lop < soLop; lop++) {
    const dong = y.flatMap((v, i) => (v === lop ? [i] : []));
    for (let i = dong.length - 1; i > 0; i--) {
      const j = Math.floor(ngauNhien() * (i + 1));
      [dong[i], dong[j]] = [dong[j] ?? 0, dong[i] ?? 0];
    }
    kiemTra.push(...dong.slice(0, Math.round(dong.length * SO.tiLeKiemTra)));
  }
  const laKiem = new Set(kiemTra);
  return { hoc: y.flatMap((_, i) => (laKiem.has(i) ? [] : [i])), kiemTra: kiemTra.sort((a, b) => a - b) };
}

function kiemTraDoSau(doSau: number): void {
  if (!Number.isInteger(doSau) || doSau < 1 || doSau > SO.doSauToiDa) {
    throw new LoiHuanLuyenMay({ ma: 'BR-D04', thongBao: `Độ sâu cây phải là số nguyên từ 1 đến ${SO.doSauToiDa}.` });
  }
}

/** Độ lẫn Gini của một nút, cùng phép tính với scikit-learn. */
export function gini(dem: readonly number[], n: number): number {
  let binhPhuong = 0;
  for (const c of dem) binhPhuong += c * c;
  return 1 - binhPhuong / (n * n);
}

interface CachChia {
  readonly dacTrung: number;
  readonly nguong: number;
  readonly giniTrai: number;
  readonly giniPhai: number;
  readonly nTrai: number;
}

/** Cách chia tốt nhất của một nút, null khi mọi cột đều hằng số trong nút. Xét xong mỗi cột thì nhả một bước. */
function* timCachChia(
  x: readonly (readonly number[])[],
  y: readonly number[],
  soLop: number,
  chiSo: readonly number[],
): Generator<BuocXay, CachChia | null, void> {
  const n = chiSo.length;
  const tong = new Array<number>(soLop).fill(0);
  for (const i of chiSo) tong[y[i] ?? 0] = (tong[y[i] ?? 0] ?? 0) + 1;
  const soDacTrung = x[chiSo[0] ?? 0]?.length ?? 0;
  let tot: CachChia | null = null;
  let diemTot = Number.NEGATIVE_INFINITY;

  for (let f = 0; f < soDacTrung; f++) {
    if (f > 0) yield 'cot';
    const nhom = new Map<number, number[]>();
    for (const i of chiSo) {
      const v = x[i]?.[f] ?? 0;
      let dem = nhom.get(v);
      if (dem === undefined) {
        dem = new Array<number>(soLop).fill(0);
        nhom.set(v, dem);
      }
      dem[y[i] ?? 0] = (dem[y[i] ?? 0] ?? 0) + 1;
    }
    const giaTri = [...nhom.keys()].sort((a, b) => a - b);
    const nhoNhat = giaTri[0] ?? 0;
    if ((giaTri.at(-1) ?? 0) <= nhoNhat + SAI_SO_GIA_TRI) continue;

    const trai = new Array<number>(soLop).fill(0);
    const phai = new Array<number>(soLop).fill(0);
    let nTrai = 0;
    for (let k = 1; k < giaTri.length; k++) {
      const truoc = giaTri[k - 1] ?? 0;
      const sau = giaTri[k] ?? 0;
      for (const [lop, c] of (nhom.get(truoc) ?? []).entries()) {
        trai[lop] = (trai[lop] ?? 0) + c;
        nTrai += c;
      }
      if (sau <= truoc + SAI_SO_GIA_TRI) continue;
      for (let lop = 0; lop < soLop; lop++) phai[lop] = (tong[lop] ?? 0) - (trai[lop] ?? 0);
      const nPhai = n - nTrai;
      const giniTrai = gini(trai, nTrai);
      const giniPhai = gini(phai, nPhai);
      // Cùng phép tính và cùng thứ tự với proxy_impurity_improvement của scikit-learn, để hòa thì hòa như nhau.
      const diem = -nPhai * giniPhai - nTrai * giniTrai;
      if (diem > diemTot) {
        diemTot = diem;
        // Giá trị đã là float32 nên trung điểm tính bằng float64 luôn nằm hẳn giữa hai giá trị.
        tot = { dacTrung: f, nguong: truoc / 2 + sau / 2, giniTrai, giniPhai, nTrai };
      }
    }
  }
  return tot;
}

/** Một bước xây cây: vừa xét xong một cột ở một nút, hoặc vừa xong một nút. */
type BuocXay = 'cot' | 'nut';

/**
 * Xây cây Gini từ dãy số đã mã hóa, từng bước một để chạy được bằng `chayTungPhan` (P39). `y` là chỉ số
 * lớp từ 0 tới soLop − 1. Dữ liệu sai thì ném lỗi ngay ở bước đầu.
 */
function* xayCayTungBuoc(
  x: readonly (readonly number[])[],
  y: readonly number[],
  soLop: number,
  doSau: number,
): Generator<BuocXay, NutCay, void> {
  kiemTraDoSau(doSau);
  const rong = x[0]?.length ?? 0;
  const hopLe =
    x.length > 0 &&
    x.length === y.length &&
    Number.isInteger(soLop) &&
    soLop > 0 &&
    x.every((d) => d.length === rong && d.every(Number.isFinite)) &&
    y.every((v) => Number.isInteger(v) && v >= 0 && v < soLop);
  if (!hopLe) throw new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Dữ liệu đưa vào cây quyết định không hợp lệ.' });

  const nTong = x.length;
  function* xay(chiSo: readonly number[], tang: number, giniNut: number): Generator<BuocXay, NutCay, void> {
    yield 'nut';
    const soMau = new Array<number>(soLop).fill(0);
    for (const i of chiSo) soMau[y[i] ?? 0] = (soMau[y[i] ?? 0] ?? 0) + 1;
    const n = chiSo.length;
    if (tang >= doSau || n < 2 || giniNut <= Number.EPSILON) return { loai: 'la', soMau };
    const chia = yield* timCachChia(x, y, soLop, chiSo);
    if (chia === null) return { loai: 'la', soMau };
    const nPhai = n - chia.nTrai;
    const giam = (n / nTong) * (giniNut - (nPhai / n) * chia.giniPhai - (chia.nTrai / n) * chia.giniTrai);
    if (giam + Number.EPSILON < 0) return { loai: 'la', soMau };
    const trai = chiSo.filter((i) => (x[i]?.[chia.dacTrung] ?? 0) <= chia.nguong);
    const phai = chiSo.filter((i) => (x[i]?.[chia.dacTrung] ?? 0) > chia.nguong);
    const nutTrai = yield* xay(trai, tang + 1, chia.giniTrai);
    const nutPhai = yield* xay(phai, tang + 1, chia.giniPhai);
    return { loai: 'chia', soMau, dacTrung: chia.dacTrung, nguong: chia.nguong, trai: nutTrai, phai: nutPhai };
  }
  const tatCa = x.map((_, i) => i);
  const demGoc = new Array<number>(soLop).fill(0);
  for (const v of y) demGoc[v] = (demGoc[v] ?? 0) + 1;
  return yield* xay(tatCa, 0, gini(demGoc, nTong));
}

function chayHet<T>(buoc: Generator<BuocXay, T, void>): T {
  for (;;) {
    const r = buoc.next();
    if (r.done === true) return r.value;
  }
}

/** Xây cây liền một mạch. Bảng lớn nhất mất tới vài giây: giao diện dùng `huanLuyenCayTungPhan`. */
export function xayCay(x: readonly (readonly number[])[], y: readonly number[], soLop: number, doSau: number): NutCay {
  return chayHet(xayCayTungBuoc(x, y, soLop, doSau));
}

/** Số nút của cây con, để đánh số nút theo thứ tự trước (gốc, cây trái, cây phải) như `cayDeVe`. */
export function soNut(nut: NutCay): number {
  return nut.loai === 'la' ? 1 : 1 + soNut(nut.trai) + soNut(nut.phai);
}

/** Tỉ lệ các lớp trong một nút. */
export function tiLeLop(soMau: readonly number[]): number[] {
  const tong = soMau.reduce((a, b) => a + b, 0);
  return soMau.map((c) => c / tong);
}

/** Lớp có xác suất cao nhất; bằng nhau thì lấy lớp đứng trước, như scikit-learn. */
export function lopCaoNhat(lop: readonly string[], xacSuat: readonly number[]): string {
  return lop[xacSuat.indexOf(Math.max(...xacSuat))] ?? '';
}

/** Đi từ gốc tới lá cho một dòng đã mã hóa; trả số thứ tự các nút đã qua và lá cuối. */
function diXuong(goc: NutCay, x: readonly number[]): { duongDi: number[]; la: NutCay } {
  const duongDi = [0];
  let nut = goc;
  let id = 0;
  while (nut.loai === 'chia') {
    if ((x[nut.dacTrung] ?? 0) <= nut.nguong) {
      id += 1;
      nut = nut.trai;
    } else {
      id += 1 + soNut(nut.trai);
      nut = nut.phai;
    }
    duongDi.push(id);
  }
  return { duongDi, la: nut };
}

/** Xác suất từng lớp cho một dòng đã mã hóa: tỉ lệ các lớp trong lá mà dòng rơi vào. */
export function xacSuatCay(goc: NutCay, x: readonly number[]): number[] {
  return tiLeLop(diXuong(goc, x).la.soMau);
}

export interface DuDoanCay {
  readonly lop: string;
  readonly xacSuat: number[];
  /** Số thứ tự các nút đã đi qua, từ gốc tới lá, cùng cách đánh số với `cayDeVe` (UC-D5 tô nhánh). */
  readonly duongDi: number[];
}

/** Dự đoán một dòng đã đúng kiểu (học sinh nhập thì qua `duDoanNgayMoi` để kiểm trước). */
export function duDoanCay(cay: CayQuyetDinh, dong: readonly (number | string)[]): DuDoanCay {
  const { duongDi, la } = diXuong(cay.goc, maHoaDong(cay.cotVao, dong));
  const xacSuat = tiLeLop(la.soMau);
  return { lop: lopCaoNhat(cay.lop, xacSuat), xacSuat, duongDi };
}

export interface TuyChonCay {
  /** Hạt giống chia 80/20, lưu cùng dự án (BR-D05). */
  readonly hatGiong: number;
  readonly doSau?: number;
}

export interface KetQuaCay {
  readonly cay: CayQuyetDinh;
  /** Chỉ số dòng trong bảng dùng để học và để kiểm tra. */
  readonly hoc: readonly number[];
  readonly kiemTra: readonly number[];
}

function chuanBiHuanLuyen(bang: BangDuDoan, tuyChon: TuyChonCay) {
  const doSau = tuyChon.doSau ?? SO.doSauMacDinh;
  kiemTraDoSau(doSau);
  const dacTrung = maHoaCot(bang.cotVao);
  const x = bang.x.map((d) => maHoaDong(bang.cotVao, d));
  for (const d of x) {
    const f = d.findIndex((v) => !Number.isFinite(v));
    const cot = dacTrung[f]?.cot;
    if (cot !== undefined) {
      throw new LoiHuanLuyenMay({ ma: 'BR-D01', thongBao: `Cột "${cot}" có số quá lớn, máy không tính được.`, viTri: { cot } });
    }
  }
  const y = bang.y.map((v) => bang.lop.indexOf(v));
  const { hoc, kiemTra } = chiaHocKiemTra(y, bang.lop.length, tuyChon.hatGiong);
  const buoc = xayCayTungBuoc(
    hoc.map((i) => x[i] ?? []),
    hoc.map((i) => y[i] ?? -1),
    bang.lop.length,
    doSau,
  );
  const ketQua = (goc: NutCay): KetQuaCay => ({ cay: { cotVao: bang.cotVao, dacTrung, lop: bang.lop, doSau, goc }, hoc, kiemTra });
  return { buoc, ketQua, doSau, soDacTrung: dacTrung.length };
}

/** Chia 80/20 theo hạt giống rồi xây cây trên phần học (UC-D3 bước 4), liền một mạch. */
export function huanLuyenCay(bang: BangDuDoan, tuyChon: TuyChonCay): KetQuaCay {
  const { buoc, ketQua } = chuanBiHuanLuyen(bang, tuyChon);
  return ketQua(chayHet(buoc));
}

export interface TuyChonChayCay {
  /** Bấm Dừng thì từ chối `DA-DUNG` ở lần nhả luồng kế tiếp. */
  readonly tinHieuDung?: AbortSignal;
  /** Báo sau mỗi nút: số nút đã xét và số nút nhiều nhất cây có thể có. */
  readonly khiXongNut?: (soNutXong: number, soNutToiDa: number) => void;
  /** Cho test, chuyển tiếp cho `chayTungPhan`. */
  readonly thoiGianMoiPhanMs?: number;
  readonly nhuong?: () => Promise<void>;
}

/**
 * Như `huanLuyenCay` nhưng chia nhỏ bằng `chayTungPhan` (NFR-04, P39): mỗi bước xét một cột ở một nút,
 * cứ khoảng 12 ms nhả luồng cho trang vẽ lại và kiểm nút Dừng. Kết quả giống hệt bản liền một mạch.
 */
export async function huanLuyenCayTungPhan(bang: BangDuDoan, tuyChon: TuyChonCay, chay: TuyChonChayCay = {}): Promise<KetQuaCay> {
  const { buoc, ketQua, doSau, soDacTrung } = chuanBiHuanLuyen(bang, tuyChon);
  const soNutToiDa = 2 ** (doSau + 1) - 1;
  // Mỗi nút chia xét đủ các cột, mỗi nút (cả lá) báo một lần: đây là số bước nhiều nhất có thể có.
  const soBuocToiDa = (2 ** doSau - 1) * soDacTrung + soNutToiDa + 1;
  let goc: NutCay | undefined;
  let soNutXong = 0;
  const { khiXongNut, ...tuyChonChay } = chay;
  await chayTungPhan(
    soBuocToiDa,
    () => {
      if (goc !== undefined) return;
      const r = buoc.next();
      if (r.done === true) goc = r.value;
      else if (r.value === 'nut') khiXongNut?.(++soNutXong, soNutToiDa);
    },
    tuyChonChay,
  );
  return ketQua(goc ?? chayHet(buoc));
}
