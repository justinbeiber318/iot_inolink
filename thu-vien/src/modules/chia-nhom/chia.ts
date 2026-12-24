/**
 * Chia nhóm và gợi ý K cho bảng số (UC-G2, UC-G3, P45), chạy từng phần không đơ trang (NFR-04, P39):
 * chuẩn hóa (BR-G03), chọn tâm ban đầu theo hạt giống, K-means từng vòng, PCA để vẽ, chấm silhouette.
 * Trả tâm sau từng vòng cả trong không gian đã chuẩn hóa lẫn trên mặt phẳng PCA để giao diện vẽ hoạt ảnh.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { chayTheoBuoc, nhuongLuot, type TuyChonChayTungPhan } from '../../chung/chay-nen.js';
import type { TienTrien } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../chung/loi.js';
import type { AnhVuong } from '../../chung/nhan-anh.js';
import { rutDacTrungAnh, SO_DAC_TRUNG_ANH } from '../../ml/dac-trung.js';
import { apChuanHoa, hocChuanHoa, type ThongSoChuanHoa } from './chuan-hoa.js';
import type { BangChiaNhom } from './du-lieu.js';
import { chonTamBanDauTungBuoc, kiemTraK, kMeansTungVong, soMauKhacNhau, type KetQuaKMeans } from './k-means.js';
import { chieuPCA, hocPCATungBuoc, type ThongSoPCA } from './pca.js';
import { chonMauSilhouette, maTranKhoangCachTungBuoc, silhouetteTungBuoc } from './silhouette.js';

const CN = CAU_HINH.chiaNhom;
type MaTran = readonly (readonly number[])[];
type ToaDo = [number, number];

export interface DuLieuChiaNhom {
  readonly bang: BangChiaNhom;
  /** Số nhóm, từ 2 đến 8 (BR-G01). */
  readonly k: number;
  /** Hạt giống chọn tâm ban đầu; "Chia lại" là đổi hạt giống (BA 4a). */
  readonly hatGiong: number;
}

/** Một ảnh học sinh đưa vào, kèm tên file để hiện lưới ảnh theo nhóm (nhận bằng `nhanNhieuTepAnh`, P52). */
export interface AnhCoTen {
  readonly tenTep: string;
  readonly anh: AnhVuong;
}

export interface DuLieuChiaNhomAnh {
  readonly anh: readonly AnhCoTen[];
  readonly k: number;
  readonly hatGiong: number;
}

export interface KetQuaChiaNhom {
  /** Bảng số (chuẩn hóa các cột) hay ảnh (đặc trưng MobileNet, không chuẩn hóa, P55). */
  readonly loai: 'bang' | 'anh';
  /** Tên cột của bảng; ảnh thì rỗng. */
  readonly cot: readonly string[];
  readonly soDongTrongFile: readonly number[];
  /** Tên file từng ảnh, cùng thứ tự `nhan`; bảng số thì rỗng. Không ghi vào file .hlm. */
  readonly tenAnh: readonly string[];
  readonly k: number;
  readonly hatGiong: number;
  /** Thông số chuẩn hóa và PCA, để mẫu mới xử lý đúng cách cũ (BR-G04). */
  readonly chuanHoa: ThongSoChuanHoa;
  readonly pca: ThongSoPCA;
  /** Tâm nhóm, trong không gian đã chuẩn hóa. */
  readonly tam: number[][];
  readonly nhan: number[];
  /** Tâm ban đầu rồi tâm sau mỗi vòng, đã chuẩn hóa. */
  readonly cacVong: number[][][];
  /** Như `cacVong` nhưng chiếu lên mặt phẳng PCA, cùng hệ tọa độ với `toaDo`. */
  readonly cacVongPCA: ToaDo[][];
  /** Vị trí từng mẫu trên mặt phẳng PCA. */
  readonly toaDo: ToaDo[];
  readonly soVong: number;
  readonly quanTinh: number;
  /** null khi không tính được (UC-G3). Nhiều mẫu thì tính trên một phần mẫu (P45). */
  readonly silhouette: number | null;
  /** Mặc định "Nhóm 1", "Nhóm 2"…; đổi bằng `datTenNhom` (UC-G4). */
  readonly tenNhom: readonly string[];
}

export interface TuyChonChiaNhom extends TuyChonChayTungPhan {
  readonly khiCoTienTrien?: (p: TienTrien) => void;
}

/** Đếm bước của một generator con thành tiến độ của một giai đoạn. Không biết trước số bước thì `tong` là ước lượng. */
function* baoTien<T>(buoc: Generator<unknown, T, void>, moTa: string, tong: number): Generator<TienTrien, T, void> {
  let dem = 0;
  for (;;) {
    const r = buoc.next();
    if (r.done === true) {
      yield { buoc: tong, tongBuoc: tong, moTa };
      return r.value;
    }
    dem++;
    yield { buoc: Math.min(dem, tong - 1), tongBuoc: tong, moTa };
  }
}

/** Chọn tâm rồi chạy K-means; tiến độ đếm theo vòng (bước con `null` giữa vòng không tăng số vòng). */
function* kMeansCoTien(xs: MaTran, k: number, hatGiong: number, moTa: string): Generator<TienTrien, KetQuaKMeans, void> {
  const tamDau = yield* baoTien(chonTamBanDauTungBuoc(xs, k, hatGiong), 'Đang chọn tâm ban đầu', k);
  const buoc = kMeansTungVong(xs, tamDau);
  const tong = CN.soVongToiDa;
  let vong = 0;
  for (;;) {
    const r = buoc.next();
    if (r.done === true) {
      yield { buoc: tong, tongBuoc: tong, moTa };
      return r.value;
    }
    if (r.value !== null) vong++;
    yield { buoc: Math.min(vong, tong - 1), tongBuoc: tong, moTa };
  }
}

/** Silhouette trên các mẫu `mau` (chỉ số), dùng ma trận khoảng cách đã tính sẵn của chính các mẫu đó. */
function* silhouetteMau(kc: Float64Array, mau: readonly number[], nhan: readonly number[]): Generator<TienTrien, number | null, void> {
  return yield* baoTien(
    silhouetteTungBuoc(
      kc,
      mau.map((i) => nhan[i] ?? 0),
    ),
    'Đang chấm điểm cách chia',
    mau.length,
  );
}

/** Chuẩn hóa từng phần: học thông số, rồi áp cho từng khối mẫu (bảng 5000 dòng mất vài chục ms). */
function* chuanHoaTungBuoc(x: MaTran): Generator<TienTrien, { chuanHoa: ThongSoChuanHoa; xs: number[][] }, void> {
  const moTa = 'Đang chuẩn hóa';
  const chuanHoa = hocChuanHoa(x);
  const xs: number[][] = [];
  const khoi = 500;
  for (let i = 0; i < x.length; i += khoi) {
    yield { buoc: i, tongBuoc: x.length, moTa };
    for (const dong of x.slice(i, i + khoi)) xs.push(apChuanHoa(chuanHoa, dong));
  }
  return { chuanHoa, xs };
}

/** Ảnh không chuẩn hóa (P55): trừ 0, chia 1, để mẫu mới vẫn đi cùng một đường `apChuanHoa`. */
function khongChuanHoa(x: MaTran): { chuanHoa: ThongSoChuanHoa; xs: number[][] } {
  const d = x[0]?.length ?? 0;
  return { chuanHoa: { trungBinh: new Array<number>(d).fill(0), doLech: new Array<number>(d).fill(1) }, xs: x.map((r) => [...r]) };
}

type PhanChung = Omit<KetQuaChiaNhom, 'loai' | 'cot' | 'soDongTrongFile' | 'tenAnh'>;

function* chiaTungBuoc(x: MaTran, coChuanHoa: boolean, k: number, hatGiong: number): Generator<TienTrien, PhanChung, void> {
  const { chuanHoa, xs } = coChuanHoa ? yield* chuanHoaTungBuoc(x) : khongChuanHoa(x);
  const km = yield* kMeansCoTien(xs, k, hatGiong, 'Đang chia nhóm');
  const soChieu = Math.min(xs.length, xs[0]?.length ?? 0);
  const pca = yield* baoTien(hocPCATungBuoc(xs), 'Đang tính vị trí để vẽ', soChieu * 11);
  const mau = chonMauSilhouette(xs.length, hatGiong);
  const kc = yield* baoTien(maTranKhoangCachTungBuoc(mau.map((i) => xs[i] ?? [])), 'Đang đo khoảng cách', mau.length);
  const silhouette = yield* silhouetteMau(kc, mau, km.nhan);
  const chieu = (d: readonly number[]): ToaDo => chieuPCA(pca, d);
  return {
    k,
    hatGiong,
    chuanHoa,
    pca,
    tam: km.tam,
    nhan: km.nhan,
    cacVong: km.cacVong,
    cacVongPCA: km.cacVong.map((vong) => vong.map(chieu)),
    toaDo: xs.map(chieu),
    soVong: km.soVong,
    quanTinh: km.quanTinh,
    silhouette,
    tenNhom: Array.from({ length: k }, (_, i) => `Nhóm ${i + 1}`),
  };
}

function chay<T>(buoc: Generator<TienTrien, T, void>, tuyChon: TuyChonChiaNhom): Promise<T> {
  const { khiCoTienTrien, ...con } = tuyChon;
  return chayTheoBuoc(buoc, { ...con, ...(khiCoTienTrien ? { khiNhaGiaTri: khiCoTienTrien } : {}) });
}

/** Chia nhóm bảng số theo K và hạt giống (UC-G2). Bấm Dừng thì từ chối `DA-DUNG`. */
export async function chiaNhom({ bang, k, hatGiong }: DuLieuChiaNhom, tuyChon: TuyChonChiaNhom = {}): Promise<KetQuaChiaNhom> {
  const phan = await chay(chiaTungBuoc(bang.x, true, k, hatGiong), tuyChon);
  return { loai: 'bang', cot: bang.cot, soDongTrongFile: bang.soDongTrongFile, tenAnh: [], ...phan };
}

/**
 * Đặc trưng MobileNet của các ảnh (P53: mỗi ảnh chạy một lần, lần sau lấy lại), mỗi ảnh 1.280 số.
 * Ảnh xử lý ngay trên máy (BR-G05). Báo tiến độ, nhả luồng sau mỗi lô, bấm Dừng được.
 */
export async function dacTrungAnh(anh: readonly AnhVuong[], tuyChon: TuyChonChiaNhom = {}): Promise<number[][]> {
  const so = await rutDacTrungAnh(anh, {
    ...(tuyChon.tinHieuDung === undefined ? {} : { tinHieuDung: tuyChon.tinHieuDung }),
    ...(tuyChon.khiCoTienTrien === undefined ? {} : { khiTienTrien: tuyChon.khiCoTienTrien }),
    nhuongLuot: tuyChon.nhuong ?? nhuongLuot,
  });
  return so.map((d) => Array.from(d));
}

/** Quá số ảnh tối đa (P55) thì báo `UC-G1`; module và hàm chia ảnh dùng chung câu này. */
export function loiQuaNhieuAnh(soAnh: number): LoiHuanLuyenMay | null {
  if (soAnh <= CN.anhToiDa) return null;
  return new LoiHuanLuyenMay({ ma: 'UC-G1', thongBao: `Chia nhóm nhận tối đa ${CN.anhToiDa} ảnh, đang có ${soAnh}. Hãy bớt ảnh.` });
}

/** Chia nhóm ảnh (UC-G1, UC-G2): rút đặc trưng MobileNet rồi K-means trên đặc trưng, không chuẩn hóa (P55). */
export async function chiaNhomAnh({ anh, k, hatGiong }: DuLieuChiaNhomAnh, tuyChon: TuyChonChiaNhom = {}): Promise<KetQuaChiaNhom> {
  // Số ảnh, BR-G01, BR-G02 trước khi chạy MobileNet (vài giây cho cả trăm ảnh).
  const quaNhieu = loiQuaNhieuAnh(anh.length);
  if (quaNhieu) throw quaNhieu;
  kiemTraK(anh.length, k);
  const x = await dacTrungAnh(
    anh.map((a) => a.anh),
    tuyChon,
  );
  const phan = await chay(chiaTungBuoc(x, false, k, hatGiong), tuyChon);
  return { loai: 'anh', cot: [], soDongTrongFile: [], tenAnh: anh.map((a) => a.tenTep), ...phan };
}

/** Số chiều đặc trưng ảnh, để module kiểm gói loại ảnh. */
export const SO_CHIEU_ANH = SO_DAC_TRUNG_ANH;

export interface GoiYK {
  /** K nên chọn: silhouette cao nhất, bằng nhau thì K nhỏ hơn. */
  readonly kTot: number;
  readonly cacK: readonly { readonly k: number; readonly silhouette: number | null }[];
}

function loiItMau(khacNhau: number): LoiHuanLuyenMay {
  const can = CN.soMauMoiNhom * CN.goiYK.tu;
  return new LoiHuanLuyenMay({ ma: 'BR-G02', thongBao: `Để máy gợi ý số nhóm cần ít nhất ${can} mẫu khác nhau, đang có ${khacNhau}.` });
}

function* goiYKTungBuoc(x: MaTran, coChuanHoa: boolean, hatGiong: number): Generator<TienTrien, GoiYK, void> {
  const n = x.length;
  const khacNhau = soMauKhacNhau(x, CN.goiYK.den);
  const cacK: number[] = [];
  for (let k = CN.goiYK.tu; k <= CN.goiYK.den; k++) if (n >= CN.soMauMoiNhom * k && khacNhau >= k) cacK.push(k);
  if (cacK.length === 0) throw loiItMau(khacNhau);
  const { xs } = coChuanHoa ? yield* chuanHoaTungBuoc(x) : khongChuanHoa(x);
  const mau = chonMauSilhouette(n, hatGiong);
  const kc = yield* baoTien(maTranKhoangCachTungBuoc(mau.map((i) => xs[i] ?? [])), 'Đang đo khoảng cách', mau.length);
  const ket: { k: number; silhouette: number | null }[] = [];
  for (const k of cacK) {
    const km = yield* kMeansCoTien(xs, k, hatGiong, `Đang thử chia ${k} nhóm`);
    ket.push({ k, silhouette: yield* silhouetteMau(kc, mau, km.nhan) });
  }
  return { kTot: chonKTot(ket), cacK: ket };
}

/** K có silhouette cao nhất; bằng nhau thì K nhỏ hơn (ít nhóm dễ hiểu hơn); không K nào chấm được thì K nhỏ nhất. */
export function chonKTot(cacK: readonly { readonly k: number; readonly silhouette: number | null }[]): number {
  const theoK = [...cacK].sort((a, b) => a.k - b.k);
  let kTot = theoK[0]?.k ?? CN.goiYK.tu;
  let diemTot = Number.NEGATIVE_INFINITY;
  for (const { k, silhouette } of theoK) {
    if (silhouette !== null && silhouette > diemTot) {
      diemTot = silhouette;
      kTot = k;
    }
  }
  return kTot;
}

/** "Để máy gợi ý" (UC-G3): thử K từ 2 đến 6 (chỉ K đủ 3 × K mẫu), chọn K có silhouette cao nhất. */
export function goiYK(bang: BangChiaNhom, hatGiong: number, tuyChon: TuyChonChiaNhom = {}): Promise<GoiYK> {
  return chay(goiYKTungBuoc(bang.x, true, hatGiong), tuyChon);
}

/** "Để máy gợi ý" cho ảnh: như `goiYK` nhưng trên đặc trưng MobileNet (rút một lần, P53). */
export async function goiYKAnh(anh: readonly AnhCoTen[], hatGiong: number, tuyChon: TuyChonChiaNhom = {}): Promise<GoiYK> {
  const quaNhieu = loiQuaNhieuAnh(anh.length);
  if (quaNhieu) throw quaNhieu;
  if (anh.length < CN.soMauMoiNhom * CN.goiYK.tu) throw loiItMau(anh.length);
  const x = await dacTrungAnh(
    anh.map((a) => a.anh),
    tuyChon,
  );
  return chay(goiYKTungBuoc(x, false, hatGiong), tuyChon);
}
