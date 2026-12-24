/**
 * Chọn backend TF.js và tự chuyển khi lỗi (NFR-02), dọn tensor (NFR-03). Phiên bản TF.js khóa
 * đúng 4.22.0 trong package.json (NFR-12).
 *
 * Thứ tự thử: WebGPU → WebGL → WASM. Mỗi backend phải chạy đúng một phép tính thật mới được dùng,
 * vì có máy khởi tạo được WebGL nhưng tính ra số sai hoặc treo. Không dùng backend CPU thuần của
 * TF.js: quá chậm để huấn luyện, WASM đã thay chỗ của nó.
 *
 * Mọi chỗ trong thư viện cần TF.js phải gọi `khoiDongBackend()` hoặc `chayCoDuPhong()` trước phép
 * tính đầu tiên, nếu không TF.js sẽ tự chọn backend theo ý nó.
 */
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-webgpu';
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm';
import { CAU_HINH } from '../chung/cau-hinh.js';
import { nemLoiNeuDaDung } from '../chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../chung/loi.js';

export const THU_TU_BACKEND = ['webgpu', 'webgl', 'wasm'] as const;
export type TenBackend = (typeof THU_TU_BACKEND)[number];

/**
 * Vì sao một backend không dùng được:
 * `khong-co` trình duyệt không có; `khoi-tao-loi` có nhưng không khởi tạo được;
 * `tinh-loi` phép tính thử ném lỗi; `tinh-sai` phép tính thử ra số sai;
 * `qua-thoi-gian` quá `CAU_HINH.may.thoiGianThuBackendMs`; `loi-giua-chung` đang chạy thì hỏng.
 */
export type LyDoBackendHong =
  | 'khong-co'
  | 'khoi-tao-loi'
  | 'tinh-loi'
  | 'tinh-sai'
  | 'qua-thoi-gian'
  | 'loi-giua-chung';

export interface LanThuBackend {
  readonly ten: TenBackend;
  readonly dungDuoc: boolean;
  readonly lyDo?: LyDoBackendHong;
}

export interface KetQuaBackend {
  readonly ten: TenBackend;
  /** WebGPU, WebGL chạy trên card đồ họa; WASM chạy trên bộ xử lý, chậm hơn. */
  readonly coGpu: boolean;
  /** Mọi lần thử từ lúc mở trang (hoặc từ lần `datLaiLopMl()` gần nhất), theo thứ tự. */
  readonly daThu: readonly LanThuBackend[];
}

export interface TuyChonBackend {
  /** Chỉ thử các backend này, vẫn theo thứ tự WebGPU → WebGL → WASM. Mặc định cả ba. */
  readonly thuTu?: readonly TenBackend[];
  /**
   * Thư mục chứa file `.wasm` của `tfjs-backend-wasm`, phải nằm trên server của trang (quy tắc 7).
   * Ví dụ `/tfjs-wasm/`. Bỏ trống thì TF.js tìm cạnh file script.
   */
  readonly duongDanWasm?: string;
  /** Thời gian tối đa cho mỗi bước thử (khởi tạo, phép tính thử). */
  readonly thoiGianThuMs?: number;
}

export interface TuyChonChay {
  readonly tinHieuDung?: AbortSignal;
  /** Báo cho giao diện khi phải chuyển backend và chạy lại từ đầu. */
  readonly khiChuyenBackend?: (tu: TenBackend, sang: TenBackend) => void;
}

let dangDung: KetQuaBackend | null = null;
let dangKhoiDong: Promise<KetQuaBackend> | null = null;
let tuyChonDaDung: TuyChonBackend = {};
let daThu: LanThuBackend[] = [];
const hong = new Set<TenBackend>();
/** Tăng mỗi lần đặt lại, để lần khởi động đang dở không ghi đè trạng thái mới. */
let theHe = 0;
const viecKhiDatLai: Array<() => void> = [];

/** Chỉ cho các file khác trong `ml/`: quên đồ đã nạp (mô hình nền) khi đặt lại lớp ML. */
export function khiDatLaiLopMl(viec: () => void): void {
  viecKhiDatLai.push(viec);
}

/** Chỉ cho các file khác trong `ml/`: số lần đã đặt lại, để biết việc đang dở có bị cắt ngang không. */
export function theHeLopMl(): number {
  return theHe;
}

/**
 * Chọn backend chạy được đầu tiên. Gọi nhiều lần chỉ thử một lần; tùy chọn chỉ có tác dụng ở lần
 * khởi động đầu tiên sau khi mở trang hoặc sau `datLaiLopMl()`, các lần chuyển backend sau dùng lại.
 * Không backend nào chạy được thì ném `NFR-05`; đường dẫn WASM khác server của trang thì ném `NFR-11`;
 * bị `datLaiLopMl()` cắt ngang thì ném `DA-DUNG`.
 */
export function khoiDongBackend(tuyChon?: TuyChonBackend): Promise<KetQuaBackend> {
  if (dangDung !== null && tf.getBackend() === dangDung.ten) return Promise.resolve(dangDung);
  if (dangKhoiDong !== null) return dangKhoiDong;
  if (tuyChon !== undefined && daThu.length === 0) tuyChonDaDung = tuyChon;
  const lanNay = thuLanLuot(tuyChonDaDung, theHe).finally(() => {
    if (dangKhoiDong === lanNay) dangKhoiDong = null;
  });
  dangKhoiDong = lanNay;
  return lanNay;
}

/** Backend đang dùng, `null` nếu chưa khởi động hoặc vừa hỏng. */
export function backendDangDung(): TenBackend | null {
  return dangDung?.ten ?? null;
}

/** Mọi lần thử backend, để kiểm tra cấu hình máy và báo lỗi. */
export function lichSuThuBackend(): readonly LanThuBackend[] {
  return [...daThu];
}

/**
 * Chỉ cho các file khác trong `ml/`: gọi hàm báo tiến độ của bên ngoài từ trong `chayCoDuPhong`. Lỗi của
 * giao diện bị bỏ qua, để không bị coi là backend hỏng (lỗi thường làm `chayCoDuPhong` bỏ backend).
 */
export function baoAnToan<T>(ham: ((giaTri: T) => void) | undefined, giaTri: T): void {
  try {
    ham?.(giaTri);
  } catch {
    // Lỗi của giao diện, không phải của backend.
  }
}

/** Chỉ cho các file khác trong `ml/`: nhả luồng bằng hàm của bên ngoài; lỗi của nó thành `NOI-BO`, không làm hỏng backend. */
export async function nhuongAnToan(nhuongLuot: () => Promise<void>): Promise<void> {
  try {
    await nhuongLuot();
  } catch (loi) {
    if (loi instanceof LoiHuanLuyenMay) throw loi;
    throw new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Lỗi khi nhả luồng cho trang vẽ lại.' });
  }
}

/**
 * Chạy một việc dùng TF.js. Lỗi giữa chừng mà không phải `LoiHuanLuyenMay` thì coi là backend
 * hỏng (P35): bỏ backend đó, chuyển xuống backend sau và chạy lại `viec` từ đầu. `viec` phải tự
 * tạo lại mọi tensor nó cần, không dùng tensor của lần chạy trước.
 *
 * Lỗi dữ liệu và `DA-DUNG` được ném ra ngay. Hỏng hết backend thì ném `NFR-02`.
 */
export async function chayCoDuPhong<T>(
  viec: (backend: TenBackend) => Promise<T>,
  tuyChon: TuyChonChay = {},
): Promise<T> {
  const { tinHieuDung, khiChuyenBackend } = tuyChon;
  if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
  const theHeLuc = theHe;
  let backend = (await khoiDongBackend()).ten;
  for (;;) {
    try {
      return await viec(backend);
    } catch (loi) {
      if (loi instanceof LoiHuanLuyenMay) throw loi;
      // Đã kết thúc buổi giữa chừng: lỗi do tensor bị xóa, không phải backend hỏng. Không chạy lại.
      if (theHeLuc !== theHe) throw loiDaDatLai();
      if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
      danhDauHong(backend);
      const cu = backend;
      try {
        backend = (await khoiDongBackend()).ten;
      } catch (loiKhoiDong) {
        if (loiKhoiDong instanceof LoiHuanLuyenMay && loiKhoiDong.ma === 'NFR-05') throw loiHetBackend();
        throw loiKhoiDong;
      }
      khiChuyenBackend?.(cu, backend);
      if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
    }
  }
}

/** Số tensor và số byte TF.js đang giữ. Chưa khởi động thì trả 0, không để TF.js tự bật backend. */
export function thongTinBoNho(): { soTensor: number; soByte: number } {
  if (!tf.engine().backendName) return { soTensor: 0, soByte: 0 };
  const { numTensors, numBytes } = tf.memory();
  return { soTensor: numTensors, soByte: numBytes };
}

/**
 * Xóa mọi tensor, biến và backend của TF.js, quên lịch sử thử. Lần dùng sau sẽ khởi động lại từ đầu.
 * Mô hình đang mở sẽ không dùng được nữa. Dùng khi kết thúc buổi học.
 */
export function datLaiLopMl(): void {
  theHe++;
  for (const viec of viecKhiDatLai) viec();
  tf.engine().reset();
  dangDung = null;
  dangKhoiDong = null;
  tuyChonDaDung = {};
  daThu = [];
  hong.clear();
}

/**
 * Đường dẫn có trỏ về đúng server của trang không (quy tắc 7). `goc` là `location.origin`;
 * không có `goc` (chạy ngoài trình duyệt) thì chỉ nhận đường dẫn tương đối.
 */
export function laDuongDanCungMay(duongDan: string, goc: string | undefined): boolean {
  const coSo = goc ?? 'http://cung-may.invalid';
  try {
    // Phân giải như trình duyệt, để bắt cả `//ngoai`, `/\ngoai`, `data:`.
    return new URL(duongDan, `${coSo}/`).origin === new URL(coSo).origin;
  } catch {
    return false;
  }
}

async function thuLanLuot(tuyChon: TuyChonBackend, theHeLuc: number): Promise<KetQuaBackend> {
  if (tuyChon.duongDanWasm !== undefined) datDuongDanWasm(tuyChon.duongDanWasm);
  const thoiGian = tuyChon.thoiGianThuMs ?? CAU_HINH.may.thoiGianThuBackendMs;
  const duocThu = tuyChon.thuTu ?? THU_TU_BACKEND;
  for (const ten of THU_TU_BACKEND) {
    if (!duocThu.includes(ten) || hong.has(ten)) continue;
    const lan = await thuMotBackend(ten, thoiGian);
    if (theHeLuc !== theHe) throw loiDaDatLai();
    daThu.push(lan);
    if (lan.dungDuoc) {
      dangDung = { ten, coGpu: ten !== 'wasm', daThu: [...daThu] };
      return dangDung;
    }
    boBackendHong(ten);
  }
  throw loiKhongChayDuoc();
}

async function thuMotBackend(ten: TenBackend, thoiGianMs: number): Promise<LanThuBackend> {
  if (tf.findBackendFactory(ten) === null) return { ten, dungDuoc: false, lyDo: 'khong-co' };
  try {
    if (!(await voiHanGio(tf.setBackend(ten), thoiGianMs))) return { ten, dungDuoc: false, lyDo: 'khoi-tao-loi' };
  } catch (loi) {
    return { ten, dungDuoc: false, lyDo: loi instanceof QuaThoiGian ? 'qua-thoi-gian' : 'khoi-tao-loi' };
  }
  let ketQua: tf.Tensor | undefined;
  try {
    ketQua = tf.tidy(() =>
      tf.relu(tf.matMul(tf.tensor2d([[1, -2], [3, 4]]), tf.tensor2d([[5, 6], [7, 8]]))),
    );
    const so = await voiHanGio(ketQua.data(), thoiGianMs);
    const dung = so.length === KET_QUA_THU.length && KET_QUA_THU.every((v, i) => Math.abs((so[i] ?? NaN) - v) < 1e-3);
    return dung ? { ten, dungDuoc: true } : { ten, dungDuoc: false, lyDo: 'tinh-sai' };
  } catch (loi) {
    return { ten, dungDuoc: false, lyDo: loi instanceof QuaThoiGian ? 'qua-thoi-gian' : 'tinh-loi' };
  } finally {
    // Dọn cả khi đọc kết quả bị treo, để số tensor không lệch mốc suốt phiên (NFR-03).
    ketQua?.dispose();
  }
}

/** relu([[1,−2],[3,4]] × [[5,6],[7,8]]): có nhân ma trận, số âm và đọc kết quả về như khi huấn luyện. */
const KET_QUA_THU = [0, 0, 43, 50];

function danhDauHong(ten: TenBackend): void {
  daThu.push({ ten, dungDuoc: false, lyDo: 'loi-giua-chung' });
  if (dangDung?.ten === ten) dangDung = null;
  boBackendHong(ten);
}

/**
 * Không dùng backend này nữa cho tới `datLaiLopMl()`. Gỡ hẳn khỏi TF.js rồi đăng ký lại nhà máy:
 * gỡ thì lời hứa khởi tạo còn treo bị bỏ (không âm thầm giành lại chỗ của backend sau) và bộ nhớ
 * GPU của nó được trả; đăng ký lại để lần đặt lại sau vẫn thử được.
 */
function boBackendHong(ten: TenBackend): void {
  hong.add(ten);
  const dangKy = (tf.engine().registryFactory as Partial<Record<string, { factory: NhaMayBackend; priority: number }>>)[ten];
  if (dangKy === undefined) return;
  tf.removeBackend(ten);
  tf.registerBackend(ten, dangKy.factory, dangKy.priority);
}

type NhaMayBackend = () => tf.KernelBackend | Promise<tf.KernelBackend>;

function datDuongDanWasm(duongDan: string): void {
  const goc = (globalThis as { location?: { origin?: string } }).location?.origin;
  if (!laDuongDanCungMay(duongDan, goc)) {
    throw new LoiHuanLuyenMay({
      ma: 'NFR-11',
      thongBao: 'File chạy học máy (WASM) phải lấy từ server của trang này, không lấy từ trang ngoài.',
    });
  }
  try {
    setWasmPaths(duongDan.endsWith('/') ? duongDan : `${duongDan}/`);
  } catch {
    // WASM đã thử khởi tạo trước đó: đường dẫn mới không còn tác dụng, lần thử dưới sẽ báo nếu hỏng.
  }
}

class QuaThoiGian extends Error {
  override readonly name = 'QuaThoiGian';
}

async function voiHanGio<T>(viec: Promise<T>, ms: number): Promise<T> {
  let hen: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      viec,
      new Promise<never>((_, tuChoi) => {
        hen = setTimeout(() => tuChoi(new QuaThoiGian()), ms);
      }),
    ]);
  } finally {
    clearTimeout(hen);
  }
}

function loiKhongChayDuoc(): LoiHuanLuyenMay {
  return new LoiHuanLuyenMay({
    ma: 'NFR-05',
    thongBao:
      'Máy này chưa chạy được phần học máy. Hãy mở trang bằng Chrome, Edge hoặc Firefox bản mới, hoặc dùng máy khác.',
  });
}

export function loiDaDatLai(): LoiHuanLuyenMay {
  return new LoiHuanLuyenMay({ ma: 'DA-DUNG', thongBao: 'Buổi học đã kết thúc nên việc đang chạy đã dừng.' });
}

function loiHetBackend(): LoiHuanLuyenMay {
  return new LoiHuanLuyenMay({
    ma: 'NFR-02',
    thongBao: 'Máy gặp lỗi khi tính toán và đã thử hết các cách chạy. Hãy tải lại trang rồi thử lại, hoặc dùng máy khác.',
  });
}
