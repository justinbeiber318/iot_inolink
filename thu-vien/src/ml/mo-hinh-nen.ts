/**
 * Nạp và lưu đệm mô hình nền MobileNet v2, YAMNet (NFR-11, P18, P24, P33).
 *
 * - Chỉ tải từ server của trang (quy tắc 7). Mỗi file được kiểm đủ byte và đúng mã SHA-256 ghi sẵn
 *   ở đây trước khi dùng hay lưu đệm, nên file tải dở, bị sửa hay bộ đệm hỏng đều bị bắt.
 * - Lưu đệm bằng Cache Storage của trình duyệt: lần sau, kể cả sau `datLaiLopMl()` hay tải lại trang,
 *   không tải lại qua mạng. Mô hình nền không phải dữ liệu học sinh nên `datLaiLopMl()` không xóa bộ đệm.
 * - Mô hình đã tạo được giữ trong bộ nhớ, gọi nhiều lần chỉ tạo một lần. Backend đổi thì tạo lại trên
 *   backend mới từ bộ đệm.
 *
 * Mô hình (tensor) không ra khỏi lớp ML: ngoài thư viện chỉ thấy `napMoHinhNen()` để tải trước và báo
 * tiến độ; các file khác trong `ml/` dùng `layMoHinhNen()`.
 */
import * as tf from '@tensorflow/tfjs';
import { CAU_HINH } from '../chung/cau-hinh.js';
import { nemLoiNeuDaDung, type TienTrien } from '../chung/khuon-module.js';
import { LoiHuanLuyenMay, loiDaDung } from '../chung/loi.js';
import {
  chayCoDuPhong,
  khiDatLaiLopMl,
  khoiDongBackend,
  laDuongDanCungMay,
  loiDaDatLai,
  theHeLopMl,
  type TenBackend,
} from './backend.js';

export interface TepMoHinh {
  readonly ten: string;
  readonly soByte: number;
  readonly sha256: string;
}

export interface MoTaMoHinhNen {
  /** Thư mục con dưới đường dẫn gốc, trùng tên thư mục trong `public-models/`. */
  readonly thuMuc: string;
  /** Số con số đặc trưng mỗi mẫu: mỗi ảnh, hoặc mỗi khung âm thanh dài 0,96 giây (các khung cách nhau 0,48 giây). */
  readonly soDacTrung: number;
  /** `model.json` đứng đầu. */
  readonly tep: readonly TepMoHinh[];
}

/** Mã là giá trị `baseModel` trong file `.hlm` (BR-X01). File lấy ngày 22/12/2026, xem public-models/README.md. */
export const CAC_MO_HINH_NEN = dongBangSau({
  'mobilenet-v2-1.0-224': {
    thuMuc: 'mobilenet-v2-1.0-224',
    soDacTrung: 1280,
    tep: [
      { ten: 'model.json', soByte: 84_896, sha256: '35c5046c717ec4ca9cec7893b68426356bfad17c59ed356a0083e0349b9bd139' },
      { ten: 'group1-shard1of3.bin', soByte: 4_194_304, sha256: '4b4a2c2b6b39ffd895e73ce9bf83139bacd8fab81ddfd5878ac05f47109b11e7' },
      { ten: 'group1-shard2of3.bin', soByte: 4_194_304, sha256: '8cb61cedfc032bdb0d3137487ded7bcd5d08b2c96e838804e1a42bde8b421e67' },
      { ten: 'group1-shard3of3.bin', soByte: 438_664, sha256: 'a6a78bd9318835b28cfb8abcdc2d092380ac7cbfcbdf201334bbd330ff7cccd1' },
    ],
  },
  'yamnet-v1': {
    thuMuc: 'yamnet-v1',
    soDacTrung: 1024,
    tep: [
      { ten: 'model.json', soByte: 100_759, sha256: '552a4e59884a7fad25dbdbc1bbe75af2a416bca44de12523081d4b55606d59d3' },
      { ten: 'group1-shard1of4.bin', soByte: 4_194_304, sha256: '2ba509dbfc875e0483e5e3f6935cd9be9f986dd1219796c649422fd337dde4ca' },
      { ten: 'group1-shard2of4.bin', soByte: 4_194_304, sha256: 'b789c08119ef33a534475b964c25447586e18328039c06322d4b5337887d1fca' },
      { ten: 'group1-shard3of4.bin', soByte: 4_194_304, sha256: '464a4a19cfb207c81bbd6ba079d2f36402902c07faa8b6d305f438dc0ab74212' },
      { ten: 'group1-shard4of4.bin', soByte: 3_455_404, sha256: '311fcb65f9985e825a9f162b7ef82bdc81a745bff11f90bd7b1eaabbd1f55e6b' },
    ],
  },
} satisfies Record<string, MoTaMoHinhNen>);

/** Đóng băng cả mảng và object con: không ai sửa được mã băm dùng để kiểm file lúc chạy. */
function dongBangSau<T extends object>(giaTri: T): T {
  for (const con of Object.values(giaTri)) {
    if (typeof con === 'object' && con !== null) dongBangSau(con as object);
  }
  return Object.freeze(giaTri);
}

export type MaMoHinhNen = keyof typeof CAC_MO_HINH_NEN;

/** Nơi lưu đệm file mô hình. Mặc định là Cache Storage; đóng gói app thì thay bằng kho file của app. */
export interface BoDemMoHinh {
  lay(url: string): Promise<ArrayBuffer | undefined>;
  luu(url: string, duLieu: ArrayBuffer): Promise<void>;
  xoa(url: string): Promise<void>;
}

export interface CaiDatMoHinhNen {
  /** Đường dẫn tới thư mục phát `public-models/`, phải cùng server với trang. Mặc định `/mo-hinh-nen/`. */
  readonly duongDanGoc?: string;
  /**
   * Thay cách tải một file (đóng gói app). Mặc định `fetch` cùng server, không gửi cookie, không theo
   * chuyển hướng, dừng khi nhận quá số byte. Thay thì tự lo các điều đó; mã băm vẫn luôn được kiểm.
   */
  readonly taiTep?: (url: string, soByte: number) => Promise<ArrayBuffer>;
  /** `null` là không lưu đệm. Bỏ trống thì dùng Cache Storage nếu trình duyệt có. */
  readonly boDem?: BoDemMoHinh | null;
}

export interface TuyChonNap {
  readonly khiCoTienTrien?: (p: TienTrien) => void;
  /** Bấm Dừng thì thôi chờ ngay (`DA-DUNG`). Việc tải vẫn chạy nốt để lần sau có sẵn. */
  readonly tinHieuDung?: AbortSignal;
}

export interface ThongTinMoHinhNen {
  readonly ma: MaMoHinhNen;
  readonly soByte: number;
  /** Mọi file đều lấy từ bộ đệm trên máy, không tải qua mạng. */
  readonly tuBoDem: boolean;
  readonly backend: TenBackend;
}

interface DaNap {
  readonly moHinh: tf.GraphModel;
  readonly backend: TenBackend;
  readonly tuBoDem: boolean;
}

interface MucDangNap {
  backend: TenBackend;
  /** Đã nạp xong. Đang nạp thì không thay, vì `chayCoDuPhong` bên trong tự theo backend mới. */
  xong: boolean;
  hua: Promise<DaNap>;
  readonly nghe: Set<(p: TienTrien) => void>;
  cuoi?: TienTrien;
}

let caiDat: CaiDatMoHinhNen = {};
const dangNap = new Map<MaMoHinhNen, MucDangNap>();
// Đặt lại lớp ML xóa mọi tensor, nên mô hình đã tạo không còn dùng được. Bộ đệm file vẫn giữ.
khiDatLaiLopMl(() => dangNap.clear());

/**
 * Web thật gọi một lần khi khởi động nếu không phát mô hình ở `/mo-hinh-nen/`. Mỗi lần nạp chụp cài đặt
 * lúc bắt đầu; mô hình đã nạp xong vẫn giữ (file giống hệt vì cùng mã băm).
 */
export function caiDatMoHinhNen(moi: CaiDatMoHinhNen): void {
  caiDat = { ...moi };
}

/**
 * Tải (hoặc lấy từ bộ đệm) và tạo mô hình nền, chạy thử một lần. Gọi sớm khi mở chức năng để học sinh
 * thấy thanh tiến độ, không phải chờ lúc huấn luyện. Lỗi: `NFR-11` (đường dẫn ngoài, mất mạng, file
 * hỏng), `NFR-08` (trang không có HTTPS nên không kiểm được file), `DA-DUNG` (bấm Dừng, kết thúc buổi),
 * và lỗi của lớp backend (P32): `NFR-05` không backend nào chạy, `NFR-02` hỏng hết backend.
 */
export async function napMoHinhNen(ma: MaMoHinhNen, tuyChon: TuyChonNap = {}): Promise<ThongTinMoHinhNen> {
  const kq = await napNoiBo(ma, tuyChon);
  const soByte = CAC_MO_HINH_NEN[ma].tep.reduce((n, t) => n + t.soByte, 0);
  return { ma, soByte, tuBoDem: kq.tuBoDem, backend: kq.backend };
}

/** Chỉ cho các file khác trong `ml/`. Mô hình thuộc lớp ML, không đưa ra ngoài và không tự dispose. */
export async function layMoHinhNen(ma: MaMoHinhNen, tuyChon: TuyChonNap = {}): Promise<tf.GraphModel> {
  return (await napNoiBo(ma, tuyChon)).moHinh;
}

async function napNoiBo(ma: MaMoHinhNen, { khiCoTienTrien, tinHieuDung }: TuyChonNap): Promise<DaNap> {
  if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
  const goc = duongDanGoc();
  const backend = (await khoiDongBackend()).ten;
  let muc = dangNap.get(ma);
  if (muc?.xong === true && muc.backend !== backend) {
    // Backend đã đổi (backend cũ hỏng): bỏ mô hình cũ, tạo lại trên backend mới từ bộ đệm.
    dangNap.delete(ma);
    void muc.hua.then(
      (cu) => {
        try {
          cu.moHinh.dispose();
        } catch {
          // Backend cũ đã bị gỡ, tensor của nó không còn gì để trả.
        }
      },
      () => undefined,
    );
    muc = undefined;
  }
  if (muc === undefined) {
    muc = batDauNap(ma, goc, backend, { ...caiDat });
    dangNap.set(ma, muc);
  }
  if (khiCoTienTrien === undefined) return choHoacDung(muc.hua, tinHieuDung);
  muc.nghe.add(khiCoTienTrien);
  if (muc.cuoi !== undefined) goiAnToan(khiCoTienTrien, muc.cuoi);
  try {
    return await choHoacDung(muc.hua, tinHieuDung);
  } finally {
    muc.nghe.delete(khiCoTienTrien);
  }
}

function batDauNap(ma: MaMoHinhNen, goc: string, backend: TenBackend, cd: CaiDatMoHinhNen): MucDangNap {
  const theHeLuc = theHeLopMl();
  // Tạo `muc` trước rồi mới chạy việc tải, vì việc tải cần `muc` để báo tiến độ.
  const muc = { backend, xong: false, nghe: new Set<(p: TienTrien) => void>() } as MucDangNap;
  muc.hua = (async () => {
    const { tep, tuBoDem } = await taiDuTep(ma, goc, cd, muc);
    if (theHeLopMl() !== theHeLuc) throw loiDaDatLai();
    const daTao = await taoMoHinh(ma, tep, theHeLuc, muc);
    if (theHeLopMl() !== theHeLuc) {
      daTao.moHinh.dispose();
      throw loiDaDatLai();
    }
    muc.backend = daTao.backend;
    muc.xong = true;
    baoTienTrien(muc, {
      buoc: CAC_MO_HINH_NEN[ma].tep.length + 1,
      tongBuoc: CAC_MO_HINH_NEN[ma].tep.length + 1,
      moTa: 'Mô hình nền đã sẵn sàng',
      soLieu: muc.cuoi?.soLieu ?? {},
    });
    return { ...daTao, tuBoDem };
  })();
  // Lỗi thì quên đi để lần sau thử lại. Gắn catch ở đây để lỗi không thành "unhandled" khi không ai chờ.
  muc.hua.catch(() => {
    if (dangNap.get(ma) === muc) dangNap.delete(ma);
  });
  return muc;
}

async function taiDuTep(
  ma: MaMoHinhNen,
  goc: string,
  cd: CaiDatMoHinhNen,
  muc: MucDangNap,
): Promise<{ tep: Map<string, ArrayBuffer>; tuBoDem: boolean }> {
  const moTa: MoTaMoHinhNen = CAC_MO_HINH_NEN[ma];
  const tongByte = moTa.tep.reduce((n, t) => n + t.soByte, 0);
  const boDem = cd.boDem === undefined ? boDemTrinhDuyet() : cd.boDem;
  const ketQua = new Map<string, ArrayBuffer>();
  let daCoByte = 0;
  let tuBoDem = true;
  // Thêm một bước cuối cho việc tạo và chạy thử mô hình, để thanh tiến độ không đầy khi còn việc.
  const bao = (buoc: number, chu = tuBoDem ? 'Đang mở mô hình nền đã lưu trên máy' : 'Đang tải mô hình nền') =>
    baoTienTrien(muc, { buoc, tongBuoc: moTa.tep.length + 1, moTa: chu, soLieu: { daCoByte, tongByte } });
  bao(0);
  for (const [i, tep] of moTa.tep.entries()) {
    const url = `${goc}${moTa.thuMuc}/${tep.ten}`;
    let duLieu = await layTuBoDem(boDem, url, tep);
    if (duLieu === undefined) {
      tuBoDem = false;
      duLieu = await taiVaKiem(url, tep, cd);
      if (boDem !== null) await khongLoi(() => boDem.luu(url, duLieu as ArrayBuffer));
    }
    ketQua.set(tep.ten, duLieu);
    daCoByte += tep.soByte;
    bao(i + 1);
  }
  bao(moTa.tep.length, 'Đang chuẩn bị mô hình nền');
  return { tep: ketQua, tuBoDem };
}

async function layTuBoDem(boDem: BoDemMoHinh | null, url: string, tep: TepMoHinh): Promise<ArrayBuffer | undefined> {
  if (boDem === null) return undefined;
  let duLieu: ArrayBuffer | undefined;
  try {
    duLieu = await boDem.lay(url);
  } catch {
    return undefined;
  }
  if (duLieu === undefined) return undefined;
  if (await dungTep(duLieu, tep)) return duLieu;
  await khongLoi(() => boDem.xoa(url));
  return undefined;
}

async function taiVaKiem(url: string, tep: TepMoHinh, cd: CaiDatMoHinhNen): Promise<ArrayBuffer> {
  let duLieu: ArrayBuffer;
  try {
    duLieu = await (cd.taiTep ?? taiQuaMang)(url, tep.soByte);
  } catch (loi) {
    if (loi instanceof LoiHuanLuyenMay) throw loi;
    throw new LoiHuanLuyenMay({
      ma: 'NFR-11',
      thongBao: 'Không tải được mô hình nền từ server. Kiểm tra mạng rồi thử lại.',
    });
  }
  if (!(await dungTep(duLieu, tep))) {
    throw new LoiHuanLuyenMay({
      ma: 'NFR-11',
      thongBao: 'File mô hình nền tải về bị hỏng. Hãy thử lại; nếu vẫn lỗi, báo thầy cô.',
    });
  }
  return duLieu;
}

async function taiQuaMang(url: string, soByte: number): Promise<ArrayBuffer> {
  // Không theo chuyển hướng: file phải nằm đúng chỗ trên server của mình (quy tắc 7). File tĩnh, không cần cookie.
  const traLoi = await fetch(url, { credentials: 'omit', redirect: 'error' });
  if (!traLoi.ok) {
    // Server có trả lời nhưng không có file (chưa kéo Git LFS, Nginx chưa phát): thử lại cũng vô ích.
    throw new LoiHuanLuyenMay({
      ma: 'NFR-11',
      thongBao: 'Server chưa có file mô hình nền. Hãy báo thầy cô.',
    });
  }
  if (traLoi.body === null) return traLoi.arrayBuffer();
  // Đọc theo luồng, dừng ngay khi quá số byte: không tin header content-length (có thể thiếu, hoặc là cỡ bản nén).
  const doc = traLoi.body.getReader();
  const ketQua = new Uint8Array(soByte);
  let daNhan = 0;
  for (;;) {
    const { done, value } = await doc.read();
    if (done) break;
    if (daNhan + value.byteLength > soByte) {
      await doc.cancel();
      throw new Error('File lớn hơn dự kiến');
    }
    ketQua.set(value, daNhan);
    daNhan += value.byteLength;
  }
  // Thiếu byte thì trả phần đã nhận; bước kiểm số byte và mã băm sẽ bắt.
  return ketQua.buffer.slice(0, daNhan);
}

/** Lỗi bộ đệm (kể cả ném đồng bộ) không được làm hỏng việc nạp. */
async function khongLoi(viec: () => Promise<unknown>): Promise<void> {
  try {
    await viec();
  } catch {
    // Bỏ qua: chỉ mất lưu đệm.
  }
}

async function dungTep(duLieu: ArrayBuffer, tep: TepMoHinh): Promise<boolean> {
  if (duLieu.byteLength !== tep.soByte) return false;
  const subtle = (globalThis as { crypto?: { subtle?: SubtleCrypto } }).crypto?.subtle;
  if (subtle === undefined) {
    throw new LoiHuanLuyenMay({
      ma: 'NFR-08',
      thongBao: 'Trang chưa mở qua HTTPS nên không kiểm tra được mô hình nền. Hãy mở trang bằng địa chỉ https://.',
    });
  }
  const bam = new Uint8Array(await subtle.digest('SHA-256', duLieu));
  return Array.from(bam, (b) => b.toString(16).padStart(2, '0')).join('') === tep.sha256;
}

/** Tạo mô hình trên backend đang dùng; backend hỏng giữa chừng thì tạo lại trên backend sau. */
async function taoMoHinh(
  ma: MaMoHinhNen,
  tep: Map<string, ArrayBuffer>,
  theHeLuc: number,
  muc: MucDangNap,
): Promise<{ moHinh: tf.GraphModel; backend: TenBackend }> {
  const moHinhJson = JSON.parse(new TextDecoder().decode(tep.get('model.json'))) as tf.io.ModelJSON;
  return chayCoDuPhong(async (backend) => {
    const tacPham = await tf.io.getModelArtifactsForJSON(moHinhJson, (manifest) => {
      const dacTa = manifest.flatMap((nhom) => nhom.weights);
      const manh = manifest.flatMap((nhom) => nhom.paths).map((ten) => {
        const duLieu = tep.get(ten);
        // model.json đã khớp mã băm nên không thể thiếu mảnh; vẫn chặn cho chắc.
        if (duLieu === undefined) throw new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Mô hình nền thiếu file.' });
        return duLieu;
      });
      // Đưa mảng các mảnh, không ghép: đỡ một bản sao trọng số trong RAM.
      return Promise.resolve([dacTa, manh]);
    });
    const moHinh = await tf.loadGraphModel(tf.io.fromMemory(tacPham));
    // GraphModel giữ lại `tacPham` (chỉ để save()); bỏ trọng số để không giữ thêm ~25 MB suốt phiên.
    delete tacPham.weightData;
    try {
      if (muc.cuoi !== undefined) baoTienTrien(muc, { ...muc.cuoi, moTa: 'Đang chạy thử mô hình nền' });
      // Kết thúc buổi lúc vừa tạo xong: dừng trước khi chạy thử, kẻo TF.js tự bật backend khác.
      if (theHeLopMl() !== theHeLuc) throw loiDaDatLai();
      await chayThu(ma, moHinh);
    } catch (loi) {
      moHinh.dispose();
      throw loi;
    }
    return { moHinh, backend };
  });
}

/** Chạy một mẫu rỗng: dựng sẵn shader cho lần dùng đầu, và bắt backend tạo được mô hình mà tính hỏng. */
async function chayThu(ma: MaMoHinhNen, moHinh: tf.GraphModel): Promise<void> {
  const ra = tf.tidy(() =>
    ma === 'yamnet-v1'
      ? (moHinh.execute(tf.zeros([CAU_HINH.nghe.tanSoLayMau])) as tf.Tensor[])[1]
      : (moHinh.predict(tf.zeros([1, CAU_HINH.nhin.canhAnh, CAU_HINH.nhin.canhAnh, 3])) as tf.Tensor),
  );
  try {
    if (ra === undefined || ra.shape[1] !== CAC_MO_HINH_NEN[ma].soDacTrung) {
      throw new Error('Mô hình nền ra sai kích thước');
    }
    const so = await ra.data();
    if (!so.every(Number.isFinite)) throw new Error('Mô hình nền ra số không hợp lệ');
  } finally {
    ra?.dispose();
  }
}

function duongDanGoc(): string {
  const goc = caiDat.duongDanGoc ?? CAU_HINH.taiMoHinhNen.duongDanGoc;
  const origin = (globalThis as { location?: { origin?: string } }).location?.origin;
  if (!laDuongDanCungMay(goc, origin)) {
    throw new LoiHuanLuyenMay({
      ma: 'NFR-11',
      thongBao: 'Mô hình nền phải lấy từ server của trang này, không lấy từ trang ngoài.',
    });
  }
  return goc.endsWith('/') ? goc : `${goc}/`;
}

function boDemTrinhDuyet(): BoDemMoHinh | null {
  const khoCache = (globalThis as { caches?: CacheStorage }).caches;
  if (khoCache === undefined) return null;
  const mo = () => khoCache.open(CAU_HINH.taiMoHinhNen.tenBoDem);
  return {
    lay: async (url) => (await (await mo()).match(url))?.arrayBuffer(),
    luu: async (url, duLieu) => {
      xinGiuBoDem();
      await (await mo()).put(url, new Response(duLieu));
    },
    xoa: async (url) => {
      await (await mo()).delete(url);
    },
  };
}

let daXinGiu = false;

/** Xin trình duyệt đừng tự xóa bộ đệm khi đầy đĩa (máy phòng tin học). Không được cũng không sao. */
function xinGiuBoDem(): void {
  if (daXinGiu) return;
  daXinGiu = true;
  const luuTru = (globalThis as { navigator?: { storage?: { persist?: () => Promise<boolean> } } }).navigator?.storage;
  void luuTru?.persist?.().catch(() => false);
}

function baoTienTrien(muc: MucDangNap, p: TienTrien): void {
  muc.cuoi = p;
  for (const nghe of muc.nghe) goiAnToan(nghe, p);
}

/** Lỗi trong hàm báo tiến độ của giao diện không được làm hỏng việc tải. */
function goiAnToan(nghe: (p: TienTrien) => void, p: TienTrien): void {
  try {
    nghe(p);
  } catch {
    // Bỏ qua.
  }
}

function choHoacDung<T>(hua: Promise<T>, tinHieuDung: AbortSignal | undefined): Promise<T> {
  if (tinHieuDung === undefined) return hua;
  return new Promise<T>((xong, tuChoi) => {
    const khiDung = () => tuChoi(loiDaDung());
    if (tinHieuDung.aborted) {
      khiDung();
      return;
    }
    tinHieuDung.addEventListener('abort', khiDung, { once: true });
    void hua.then(xong, tuChoi).finally(() => tinHieuDung.removeEventListener('abort', khiDung));
  });
}
