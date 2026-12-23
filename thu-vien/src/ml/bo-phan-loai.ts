/**
 * Bộ phân loại nhỏ dùng chung cho Đọc, Nhìn, Nghe (quy tắc 5, UC-V3): một lớp ẩn dense relu,
 * dropout, lớp ra softmax, học bằng Adam. Mỗi chức năng chỉ khác số đầu vào và số lớp.
 *
 * Tensor không ra khỏi lớp ML (quy tắc 4): bên ngoài chỉ cầm `BoPhanLoai`, một tay cầm không có
 * tensor; dữ liệu vào và kết quả ra là `Float32Array`. Gọi `giaiPhongBoPhanLoai` khi bỏ mô hình.
 *
 * Vòng huấn luyện tự viết thay cho `model.fit`, vì `fit` xáo dữ liệu và bỏ qua nơ-ron bằng
 * `Math.random` (quy tắc 3), không kiểm nút Dừng giữa các lô và không nhả luồng trên WASM.
 * Lớp ML không được import `chung/ngau-nhien.ts`, `chung/chay-nen.ts` (P25), nên nơi gọi truyền
 * vào hàm tạo bộ sinh số và hàm nhả luồng (P49).
 */
import * as tf from '@tensorflow/tfjs';
import { CAU_HINH } from '../chung/cau-hinh.js';
import { nemLoiNeuDaDung, type TienTrien } from '../chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../chung/loi.js';
import { chayCoDuPhong, loiDaDatLai, theHeLopMl, type TenBackend, type TuyChonChay } from './backend.js';

const SO = CAU_HINH.boPhanLoai;

export interface ThamSoBoPhanLoai {
  readonly soNoRon: number;
  /** Tỉ lệ nơ-ron lớp ẩn bị bỏ qua mỗi lô khi học, trong [0, 1). */
  readonly tiLeBoQua: number;
  readonly tocDoHoc: number;
  readonly soEpoch: number;
  readonly kichThuocLo: number;
}

export interface DuLieuBoPhanLoai {
  /** Mỗi mẫu một vectơ, cùng độ dài (số đầu vào). */
  readonly vecto: readonly Float32Array[];
  /** Nhãn từng mẫu, số nguyên từ 0 tới `soLop − 1`. */
  readonly nhan: readonly number[];
  readonly soLop: number;
}

export interface TuyChonHuanLuyenBoPhanLoai extends TuyChonChay {
  /**
   * Tạo bộ sinh số mới (thường là `() => taoNgauNhien(hatGiong)`). Được gọi lại mỗi lần học lại
   * từ đầu sau khi chuyển backend, để lần nào cũng cùng một dãy số.
   */
  readonly taoNgauNhien: () => () => number;
  readonly thamSo?: Partial<ThamSoBoPhanLoai>;
  /** Báo sau mỗi epoch. Học lại từ đầu sau khi chuyển backend thì báo lại từ epoch 1. */
  readonly khiTienTrien?: (tienTrien: TienTrien) => void;
  /**
   * Nhả luồng cho trang vẽ lại (`nhuongLuot` của `chung/chay-nen.ts`, NFR-04). Gọi sau mỗi epoch
   * và giữa các lô khi đã chạy liền quá `CAU_HINH.chayNen.thoiGianMoiPhanMs`.
   */
  readonly nhuongLuot?: () => Promise<void>;
}

/** Tay cầm mô hình đã học. Không chứa tensor; mô hình thật nằm trong lớp ML. */
export interface BoPhanLoai {
  readonly soDauVao: number;
  readonly soLop: number;
}

export interface KetQuaHuanLuyenBoPhanLoai {
  readonly boPhanLoai: BoPhanLoai;
  readonly backend: TenBackend;
  /** Độ mất mát trung bình từng epoch, để vẽ đường học. */
  readonly matMat: readonly number[];
  /** Tỉ lệ mẫu học được đoán đúng sau khi học xong, từ 0 tới 1. */
  readonly doChinhXac: number;
}

interface MoHinhBenTrong {
  moHinh: tf.Sequential | null;
  readonly theHe: number;
}

const benTrong = new WeakMap<BoPhanLoai, MoHinhBenTrong>();

const loiNoiBo = (thongBao: string): LoiHuanLuyenMay => new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao });

const laSoNguyenTrong = (x: number, nho: number, lon: number): boolean => Number.isInteger(x) && x >= nho && x <= lon;

function kiemThamSo(thamSo: Partial<ThamSoBoPhanLoai> = {}): ThamSoBoPhanLoai {
  const ts: ThamSoBoPhanLoai = {
    soNoRon: thamSo.soNoRon ?? SO.soNoRon,
    tiLeBoQua: thamSo.tiLeBoQua ?? SO.tiLeBoQua,
    tocDoHoc: thamSo.tocDoHoc ?? SO.tocDoHoc,
    soEpoch: thamSo.soEpoch ?? SO.soEpoch,
    kichThuocLo: thamSo.kichThuocLo ?? SO.kichThuocLo,
  };
  const dung =
    laSoNguyenTrong(ts.soNoRon, 1, 1024) &&
    ts.tiLeBoQua >= 0 &&
    ts.tiLeBoQua < 1 &&
    Number.isFinite(ts.tocDoHoc) &&
    ts.tocDoHoc > 0 &&
    laSoNguyenTrong(ts.soEpoch, 1, 1000) &&
    laSoNguyenTrong(ts.kichThuocLo, 1, SO.soMauToiDa);
  if (!dung) throw loiNoiBo('Tham số học của bộ phân loại không hợp lệ.');
  return ts;
}

/** Kiểm các vectơ cùng độ dài `soDauVao` và chỉ chứa số hữu hạn. */
function kiemVecto(vecto: readonly Float32Array[], soDauVao: number): void {
  for (const v of vecto) {
    if (v.length !== soDauVao) throw loiNoiBo(`Mỗi mẫu cần đúng ${soDauVao} số, có mẫu đang có ${v.length}.`);
    for (const x of v) if (!Number.isFinite(x)) throw loiNoiBo('Có mẫu chứa số không hợp lệ (NaN hoặc vô cực).');
  }
}

function kiemDuLieu(duLieu: DuLieuBoPhanLoai): number {
  const { vecto, nhan, soLop } = duLieu;
  if (!laSoNguyenTrong(soLop, 2, CAU_HINH.fileHlm.soLopToiDa)) {
    throw loiNoiBo(`Bộ phân loại cần từ 2 đến ${CAU_HINH.fileHlm.soLopToiDa} lớp.`);
  }
  if (vecto.length === 0 || vecto.length > SO.soMauToiDa) throw loiNoiBo(`Cần từ 1 đến ${SO.soMauToiDa} mẫu.`);
  if (nhan.length !== vecto.length) throw loiNoiBo('Số nhãn khác số mẫu.');
  const soDauVao = vecto[0]?.length ?? 0;
  if (!laSoNguyenTrong(soDauVao, 1, SO.soDauVaoToiDa)) throw loiNoiBo(`Mỗi mẫu cần từ 1 đến ${SO.soDauVaoToiDa} số.`);
  kiemVecto(vecto, soDauVao);
  for (const n of nhan) if (!laSoNguyenTrong(n, 0, soLop - 1)) throw loiNoiBo('Có nhãn nằm ngoài các lớp.');
  return soDauVao;
}

/** Ghép các mẫu theo chỉ số thành một tensor [số mẫu, số đầu vào]. */
function taoLo(vecto: readonly Float32Array[], chiSo: readonly number[], soDauVao: number): tf.Tensor2D {
  const dem = new Float32Array(chiSo.length * soDauVao);
  chiSo.forEach((i, hang) => dem.set(vecto[i] ?? [], hang * soDauVao));
  return tf.tensor2d(dem, [chiSo.length, soDauVao]);
}

/** Fisher–Yates theo bộ sinh số được truyền vào. */
function xaoTron(n: number, ngauNhien: () => number): number[] {
  const thuTu = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(ngauNhien() * (i + 1));
    [thuTu[i], thuTu[j]] = [thuTu[j] ?? j, thuTu[i] ?? i];
  }
  return thuTu;
}

/** Hạt giống số nguyên cho bộ khởi tạo trọng số và dropout của TF.js. */
const hatTu = (ngauNhien: () => number): number => Math.floor(ngauNhien() * 2 ** 31);

function taoMoHinh(soDauVao: number, soLop: number, ts: ThamSoBoPhanLoai, ngauNhien: () => number): tf.Sequential {
  return tf.sequential({
    layers: [
      tf.layers.dense({
        inputShape: [soDauVao],
        units: ts.soNoRon,
        activation: 'relu',
        kernelInitializer: tf.initializers.glorotUniform({ seed: hatTu(ngauNhien) }),
      }),
      // Chỉ để mô hình lưu ra đủ cấu trúc; lúc học, dropout được gọi tay với hạt giống từng lô.
      tf.layers.dropout({ rate: ts.tiLeBoQua }),
      tf.layers.dense({
        units: soLop,
        activation: 'softmax',
        kernelInitializer: tf.initializers.glorotUniform({ seed: hatTu(ngauNhien) }),
      }),
    ],
  });
}

async function duDoanNoiBo(moHinh: tf.Sequential, vecto: readonly Float32Array[], soDauVao: number, soLop: number) {
  const ketQua: Float32Array[] = [];
  for (let dau = 0; dau < vecto.length; dau += SO.loDuDoan) {
    const chiSo = Array.from({ length: Math.min(SO.loDuDoan, vecto.length - dau) }, (_, i) => dau + i);
    const xacSuat = tf.tidy(() => moHinh.predict(taoLo(vecto, chiSo, soDauVao)) as tf.Tensor);
    try {
      const so = (await xacSuat.data()) as Float32Array;
      for (let i = 0; i < chiSo.length; i++) ketQua.push(so.slice(i * soLop, (i + 1) * soLop));
    } finally {
      xacSuat.dispose();
    }
  }
  return ketQua;
}

const viTriLonNhat = (p: Float32Array): number => p.reduce((tot, x, i) => (x > (p[tot] ?? -Infinity) ? i : tot), 0);

/**
 * UC-V3: học bộ phân loại từ các vectơ đặc trưng đã rút sẵn (quy tắc 4: rút một lần, không chạy lại
 * mô hình nền mỗi epoch). Thành công mới trả mô hình; bấm Dừng thì ném `DA-DUNG` và dọn hết phần
 * học dở, mô hình lần trước (nếu nơi gọi còn giữ) không bị đụng tới. Dữ liệu sai thì ném `NOI-BO`
 * trước khi đụng tới TF.js. Backend hỏng giữa chừng thì chuyển và học lại từ đầu (NFR-02).
 */
export async function huanLuyenBoPhanLoai(
  duLieu: DuLieuBoPhanLoai,
  tuyChon: TuyChonHuanLuyenBoPhanLoai,
): Promise<KetQuaHuanLuyenBoPhanLoai> {
  const soDauVao = kiemDuLieu(duLieu);
  const ts = kiemThamSo(tuyChon.thamSo);
  const { tinHieuDung, khiTienTrien, nhuongLuot = () => Promise.resolve() } = tuyChon;
  const { vecto, nhan, soLop } = duLieu;
  const nhanLo = (chiSo: readonly number[]): number[] => chiSo.map((i) => nhan[i] ?? 0);

  return chayCoDuPhong(async (backend) => {
    const theHe = theHeLopMl();
    const kiemDung = (): void => {
      if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
      if (theHeLopMl() !== theHe) throw loiDaDatLai();
    };
    const ngauNhien = tuyChon.taoNgauNhien();
    let moHinh: tf.Sequential | null = null;
    let toiUu: tf.Optimizer | null = null;
    /** Tổng mất mát của epoch, cộng ngay trên GPU: đọc về mỗi lô sẽ bắt CPU chờ GPU hàng nghìn lần. */
    let tongMat: tf.Scalar | null = null;
    try {
      moHinh = taoMoHinh(soDauVao, soLop, ts, ngauNhien);
      const [lopAn, , lopRa] = moHinh.layers;
      if (lopAn === undefined || lopRa === undefined) throw loiNoiBo('Không dựng được bộ phân loại.');
      // Chỉ học trọng số của mô hình này, không đụng biến của mô hình khác đang mở.
      const bien = moHinh.trainableWeights.map((w) => w.read() as tf.Variable);
      toiUu = tf.train.adam(ts.tocDoHoc);
      const matMat: number[] = [];
      let lanNhuong = performance.now();

      for (let epoch = 1; epoch <= ts.soEpoch; epoch++) {
        kiemDung();
        const thuTu = xaoTron(vecto.length, ngauNhien);
        for (let dau = 0; dau < thuTu.length; dau += ts.kichThuocLo) {
          const chiSo = thuTu.slice(dau, dau + ts.kichThuocLo);
          const hatBoQua = hatTu(ngauNhien);
          const x = taoLo(vecto, chiSo, soDauVao);
          const y = tf.tidy(() => tf.oneHot(tf.tensor1d(nhanLo(chiSo), 'int32'), soLop));
          let mat: tf.Scalar | null = null;
          try {
            const an = lopAn;
            const ra = lopRa;
            mat = toiUu.minimize(
              () => {
                const h = an.apply(x) as tf.Tensor;
                const hBo = ts.tiLeBoQua > 0 ? tf.dropout(h, ts.tiLeBoQua, undefined, hatBoQua) : h;
                return tf.metrics.categoricalCrossentropy(y, ra.apply(hBo) as tf.Tensor).mean<tf.Scalar>();
              },
              true,
              bien,
            );
            const matLo: tf.Scalar | null = mat;
            const cu: tf.Scalar | null = tongMat;
            tongMat = tf.tidy((): tf.Scalar => {
              const phanLo = (matLo ?? tf.scalar(0)).mul<tf.Scalar>(chiSo.length);
              return cu === null ? phanLo : cu.add<tf.Scalar>(phanLo);
            });
            cu?.dispose();
          } finally {
            x.dispose();
            y.dispose();
            mat?.dispose();
          }
          kiemDung();
          if (performance.now() - lanNhuong >= CAU_HINH.chayNen.thoiGianMoiPhanMs) {
            await nhuongLuot();
            lanNhuong = performance.now();
          }
        }
        const matTrungBinh = ((await tongMat?.data())?.[0] ?? 0) / vecto.length;
        tongMat?.dispose();
        tongMat = null;
        matMat.push(matTrungBinh);
        khiTienTrien?.({ buoc: epoch, tongBuoc: ts.soEpoch, moTa: `Epoch ${epoch}/${ts.soEpoch}`, soLieu: { matMat: matTrungBinh } });
        await nhuongLuot();
        lanNhuong = performance.now();
      }
      kiemDung();

      const duDoan = await duDoanNoiBo(moHinh, vecto, soDauVao, soLop);
      const dung = duDoan.filter((p, i) => viTriLonNhat(p) === nhan[i]).length;
      kiemDung();
      const boPhanLoai: BoPhanLoai = Object.freeze({ soDauVao, soLop });
      benTrong.set(boPhanLoai, { moHinh, theHe });
      moHinh = null; // đã giao cho tay cầm, không dọn ở finally
      return { boPhanLoai, backend, matMat, doChinhXac: dung / vecto.length };
    } finally {
      // Sau datLaiLopMl() TF.js đã xóa hết: không dọn lại.
      if (theHeLopMl() === theHe) {
        tongMat?.dispose();
        toiUu?.dispose();
        moHinh?.dispose();
      }
    }
  }, tuyChon);
}

/**
 * Xác suất từng lớp cho mỗi vectơ (cộng lại bằng 1), cùng thứ tự với đầu vào. Chia lô
 * `CAU_HINH.boPhanLoai.loDuDoan` để dự đoán nhiều mẫu một lần không giữ tensor quá lớn.
 */
export async function duDoanBoPhanLoai(bo: BoPhanLoai, vecto: readonly Float32Array[]): Promise<Float32Array[]> {
  const ben = benTrong.get(bo);
  if (ben === undefined || ben.moHinh === null) throw loiNoiBo('Mô hình này đã được giải phóng hoặc không phải của thư viện.');
  if (ben.theHe !== theHeLopMl()) throw loiDaDatLai();
  kiemVecto(vecto, bo.soDauVao);
  return duDoanNoiBo(ben.moHinh, vecto, bo.soDauVao, bo.soLop);
}

/** Dọn mô hình khỏi bộ nhớ (NFR-03). Gọi nhiều lần không sao. */
export function giaiPhongBoPhanLoai(bo: BoPhanLoai): void {
  const ben = benTrong.get(bo);
  if (ben?.moHinh == null) return;
  // Sau datLaiLopMl() TF.js đã xóa hết biến: chỉ cần quên tay cầm.
  if (ben.theHe === theHeLopMl()) ben.moHinh.dispose();
  ben.moHinh = null;
}
