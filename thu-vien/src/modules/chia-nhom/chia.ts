/**
 * Chia nhóm và gợi ý K cho bảng số (UC-G2, UC-G3, P45), chạy từng phần không đơ trang (NFR-04, P39):
 * chuẩn hóa (BR-G03), chọn tâm ban đầu theo hạt giống, K-means từng vòng, PCA để vẽ, chấm silhouette.
 * Trả tâm sau từng vòng cả trong không gian đã chuẩn hóa lẫn trên mặt phẳng PCA để giao diện vẽ hoạt ảnh.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { chayTheoBuoc, type TuyChonChayTungPhan } from '../../chung/chay-nen.js';
import type { TienTrien } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../chung/loi.js';
import { apChuanHoa, hocChuanHoa, type ThongSoChuanHoa } from './chuan-hoa.js';
import type { BangChiaNhom } from './du-lieu.js';
import { chonTamBanDauTungBuoc, kMeansTungVong, soMauKhacNhau, type KetQuaKMeans } from './k-means.js';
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

export interface KetQuaChiaNhom {
  readonly cot: readonly string[];
  readonly soDongTrongFile: readonly number[];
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

function* chiaNhomTungBuoc({ bang, k, hatGiong }: DuLieuChiaNhom): Generator<TienTrien, KetQuaChiaNhom, void> {
  const { chuanHoa, xs } = yield* chuanHoaTungBuoc(bang.x);
  const km = yield* kMeansCoTien(xs, k, hatGiong, 'Đang chia nhóm');
  const soChieu = Math.min(xs.length, xs[0]?.length ?? 0);
  const pca = yield* baoTien(hocPCATungBuoc(xs), 'Đang tính vị trí để vẽ', soChieu * 11);
  const mau = chonMauSilhouette(xs.length, hatGiong);
  const kc = yield* baoTien(maTranKhoangCachTungBuoc(mau.map((i) => xs[i] ?? [])), 'Đang đo khoảng cách', mau.length);
  const silhouette = yield* silhouetteMau(kc, mau, km.nhan);
  const chieu = (d: readonly number[]): ToaDo => chieuPCA(pca, d);
  return {
    cot: bang.cot,
    soDongTrongFile: bang.soDongTrongFile,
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

/** Chia nhóm bảng số theo K và hạt giống (UC-G2). Bấm Dừng thì từ chối `DA-DUNG`. */
export function chiaNhom(duLieu: DuLieuChiaNhom, tuyChon: TuyChonChiaNhom = {}): Promise<KetQuaChiaNhom> {
  const { khiCoTienTrien, ...chay } = tuyChon;
  return chayTheoBuoc(chiaNhomTungBuoc(duLieu), { ...chay, ...(khiCoTienTrien ? { khiNhaGiaTri: khiCoTienTrien } : {}) });
}

export interface GoiYK {
  /** K nên chọn: silhouette cao nhất, bằng nhau thì K nhỏ hơn. */
  readonly kTot: number;
  readonly cacK: readonly { readonly k: number; readonly silhouette: number | null }[];
}

function* goiYKTungBuoc(bang: BangChiaNhom, hatGiong: number): Generator<TienTrien, GoiYK, void> {
  const n = bang.x.length;
  const khacNhau = soMauKhacNhau(bang.x, CN.goiYK.den);
  const cacK: number[] = [];
  for (let k = CN.goiYK.tu; k <= CN.goiYK.den; k++) if (n >= CN.soMauMoiNhom * k && khacNhau >= k) cacK.push(k);
  if (cacK.length === 0) {
    const can = CN.soMauMoiNhom * CN.goiYK.tu;
    throw new LoiHuanLuyenMay({ ma: 'BR-G02', thongBao: `Để máy gợi ý số nhóm cần ít nhất ${can} mẫu khác nhau, đang có ${khacNhau}.` });
  }
  const { xs } = yield* chuanHoaTungBuoc(bang.x);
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
  const { khiCoTienTrien, ...chay } = tuyChon;
  return chayTheoBuoc(goiYKTungBuoc(bang, hatGiong), { ...chay, ...(khiCoTienTrien ? { khiNhaGiaTri: khiCoTienTrien } : {}) });
}
