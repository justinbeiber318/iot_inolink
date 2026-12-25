/**
 * Nhận âm thanh từ file tải lên và từ micro thành các mẫu 1 giây 16 kHz một kênh (UC-N2, BR-N04, BR-N05,
 * P61). File và micro cùng đi qua bộ đổi của `taoBoVe16kMono` rồi `catMau`, nên huấn luyện và nghe thử xử lý tiếng y hệt
 * nhau.
 *
 * Phần cần trình duyệt (giải mã file nén, lấy tiếng từ micro) nằm sau `MoiTruongAm`, để test chạy trong Node.
 * Thư viện không tự xin quyền micro: web thật gọi `getUserMedia`, đưa luồng vào `ghiMauAm`, tự tắt luồng
 * khi xong (như camera ở Nhìn, P52).
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { chayTungPhan } from '../../chung/chay-nen.js';
import type { TienTrien } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import { catMau, taoBoVe16kMono, ve16kMono, veMono, type DoanAm } from './cat-mau.js';
import {
  docWav,
  kiemTraAmGiaiMa,
  loiTepHong,
  nhanDangTepAm,
  tanSoHopLe,
  type AmNhieuKenh,
  type DinhDangAm,
} from './tep-am.js';

/** Micro đang được nghe; `dong()` ngắt khỏi luồng và trả bộ nhớ, không tắt luồng của web. */
export interface PhienThuAm {
  readonly tanSo: number;
  dong(): Promise<void>;
}

/** Hai việc cần trình duyệt. Mặc định dùng Web Audio; test đưa bản giả vào. */
export interface MoiTruongAm {
  /** Giải mã file nén thẳng ra tần số `tanSo` (để bộ nhớ lúc giải mã nhỏ nhất). */
  giaiMaNen(bytes: Uint8Array<ArrayBuffer>, dinhDang: DinhDangAm, tanSo: number): Promise<AmNhieuKenh>;
  /** Bắt đầu nhận tiếng từ luồng micro: mỗi khối gọi `khiCoKhoi` với các kênh của khối đó. */
  moThuAm(luong: MediaStream, khiCoKhoi: (kenh: Float32Array[]) => void): Promise<PhienThuAm>;
}

async function giaiMaNenBangTrinhDuyet(
  bytes: Uint8Array<ArrayBuffer>,
  _dinhDang: DinhDangAm,
  tanSo: number,
): Promise<AmNhieuKenh> {
  // OfflineAudioContext giải mã ra đúng tần số của nó. decodeAudioData lấy mất bộ đệm nên đưa bản sao.
  const nguCanh = new OfflineAudioContext(1, 1, tanSo);
  const am = await nguCanh.decodeAudioData(bytes.slice().buffer);
  return { tanSo: am.sampleRate, kenh: Array.from({ length: am.numberOfChannels }, (_, k) => am.getChannelData(k)) };
}

/** Bộ xử lý chạy trong luồng âm thanh: chép từng khối 128 điểm ra luồng chính. */
const MA_BO_XU_LY = `registerProcessor('hlm-thu-am', class extends AudioWorkletProcessor {
  process(dauVao) {
    const kenh = dauVao[0];
    if (kenh && kenh.length > 0) this.port.postMessage(kenh.map((k) => k.slice(0)));
    return true;
  }
});`;

async function moThuAmBangTrinhDuyet(
  luong: MediaStream,
  khiCoKhoi: (kenh: Float32Array[]) => void,
): Promise<PhienThuAm> {
  // Dùng tần số mặc định của máy (thường 44,1 hay 48 kHz): ép 16 kHz thì có trình duyệt không nối được micro.
  const nguCanh = new AudioContext();
  try {
    // Không chờ: thiếu thao tác bấm thì resume treo, khi đó ghiMauAm tự báo hết giờ.
    void nguCanh.resume().catch(() => {});
    const nguon = nguCanh.createMediaStreamSource(luong);
    // Nút phải nối tới loa mới chạy trên mọi trình duyệt; âm lượng 0 để không phát lại tiếng micro.
    const im = nguCanh.createGain();
    im.gain.value = 0;
    im.connect(nguCanh.destination);
    let ngat: () => void;
    try {
      const url = URL.createObjectURL(new Blob([MA_BO_XU_LY], { type: 'text/javascript' }));
      try {
        await nguCanh.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      const nut = new AudioWorkletNode(nguCanh, 'hlm-thu-am');
      nut.port.onmessage = (e: MessageEvent<Float32Array[]>) => khiCoKhoi(e.data);
      nguon.connect(nut);
      nut.connect(im);
      ngat = () => {
        nut.port.onmessage = null;
        nut.port.close();
        nguon.disconnect();
        nut.disconnect();
      };
    } catch {
      // Trình duyệt cũ hay trang chặn worklet từ blob: (CSP): dùng ScriptProcessorNode, cũ nhưng chạy ở mọi nơi.
      const nut = nguCanh.createScriptProcessor(4096, Math.min(2, Math.max(1, nguon.channelCount)), 1);
      nut.onaudioprocess = (e) => {
        const b = e.inputBuffer;
        khiCoKhoi(Array.from({ length: b.numberOfChannels }, (_, k) => b.getChannelData(k).slice()));
      };
      nguon.connect(nut);
      nut.connect(im);
      ngat = () => {
        nut.onaudioprocess = null;
        nguon.disconnect();
        nut.disconnect();
      };
    }
    return {
      tanSo: nguCanh.sampleRate,
      dong: async () => {
        ngat();
        im.disconnect();
        await nguCanh.close().catch(() => {});
      },
    };
  } catch (loi) {
    await nguCanh.close().catch(() => {});
    throw loi;
  }
}

export const MOI_TRUONG_AM_TRINH_DUYET: MoiTruongAm = Object.freeze({
  giaiMaNen: giaiMaNenBangTrinhDuyet,
  moThuAm: moThuAmBangTrinhDuyet,
});

function tenCua(tep: Blob): string {
  const ten = (tep as Partial<File>).name;
  return typeof ten === 'string' ? ten : '';
}

function tenHien(tenTep: string): string {
  return tenTep === '' ? 'không tên' : tenTep;
}

function loiQuaLon(tenTep: string, toiDa: number, nen: boolean): LoiHuanLuyenMay {
  const mb = toiDa / (1024 * 1024);
  return new LoiHuanLuyenMay({
    ma: 'UC-N2',
    thongBao: nen
      ? `File ${tenHien(tenTep)} lớn quá (file MP3, M4A, OGG tối đa ${mb} MB). Hãy cắt ngắn hoặc lưu thành file WAV.`
      : `File ${tenHien(tenTep)} lớn quá (tối đa ${mb} MB). Hãy cắt ngắn rồi tải lại.`,
    viTri: { tep: tenTep },
  });
}

/**
 * Nhận một file âm thanh tải lên (UC-N2): kiểm dung lượng trước khi đọc, nhận định dạng theo byte đầu
 * file, WAV đọc bằng TypeScript, file nén nhờ trình duyệt giải mã; rồi đưa về 16 kHz một kênh và cắt mẫu
 * 1 giây (BR-N04, BR-N05, P11). File hỏng báo `UC-N2`, ngắn hơn nửa giây báo `BR-N04`, kèm tên file.
 * Đổi tần số chạy từng phần (P39) để file dài không làm đơ trang; bấm Dừng thì ném `DA-DUNG`.
 */
export async function nhanTepAm(
  tep: Blob,
  moiTruong: MoiTruongAm = MOI_TRUONG_AM_TRINH_DUYET,
  tinHieuDung?: AbortSignal,
): Promise<DoanAm[]> {
  const tenTep = tenCua(tep);
  const { tepAmToiDa, tepAmNenToiDa, tanSoLayMau } = CAU_HINH.nghe;
  if (tep.size < 1) throw loiTepHong(tenTep);
  if (tep.size > tepAmToiDa) throw loiQuaLon(tenTep, tepAmToiDa, false);
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = new Uint8Array(await tep.arrayBuffer());
  } catch {
    throw new LoiHuanLuyenMay({
      ma: 'UC-N2',
      thongBao: `File ${tenHien(tenTep)} không đọc được, có thể file đã bị xóa hoặc đổi. Hãy chọn lại.`,
      viTri: { tep: tenTep },
    });
  }
  const dinhDang = nhanDangTepAm(bytes);
  if (dinhDang === null) throw loiTepHong(tenTep);
  let am: AmNhieuKenh;
  if (dinhDang === 'wav') {
    am = docWav(tenTep, bytes);
  } else {
    if (bytes.length > tepAmNenToiDa) throw loiQuaLon(tenTep, tepAmNenToiDa, true);
    try {
      am = await moiTruong.giaiMaNen(bytes, dinhDang, tanSoLayMau);
    } catch {
      throw loiTepHong(tenTep);
    }
    kiemTraAmGiaiMa(tenTep, am);
  }
  const bo = taoBoVe16kMono(am);
  await chayTungPhan(bo.soDoan, bo.lamDoan, tinHieuDung ? { tinHieuDung } : {});
  const mau = catMau(bo.ra);
  if (mau.length === 0) {
    throw new LoiHuanLuyenMay({
      ma: 'BR-N04',
      thongBao: `File ${tenHien(tenTep)} ngắn hơn nửa giây nên không thành mẫu nào. Hãy chọn file dài hơn.`,
      viTri: { tep: tenTep },
    });
  }
  return mau.map((diem) => ({ diem }));
}

export interface TuyChonNhanNhieuTepAm {
  readonly tinHieuDung?: AbortSignal;
  readonly khiTienTrien?: (p: TienTrien) => void;
  readonly moiTruong?: MoiTruongAm;
}

export interface KetQuaNhanNhieuTepAm {
  /** Các mẫu 1 giây đọc được, theo thứ tự file rồi thứ tự trong file. */
  readonly mau: readonly { readonly tenTep: string; readonly mau: DoanAm }[];
  /** File bị bỏ, mỗi lỗi `UC-N2` hay `BR-N04` kèm tên file. */
  readonly loi: readonly LoiDuLieu[];
  /** Học sinh bấm Dừng: chỉ có các file đọc xong trước đó. */
  readonly daDung: boolean;
}

/**
 * Nhận nhiều file âm thanh một lượt (UC-N2): file hỏng bị bỏ kèm tên file, file khác vẫn nhận. Báo tiến
 * độ từng file; bấm Dừng thì trả các file đã đọc xong. Lỗi lạ không phải do file thì ném ra.
 */
export async function nhanNhieuTepAm(
  danhSach: Iterable<Blob>,
  tuyChon: TuyChonNhanNhieuTepAm = {},
): Promise<KetQuaNhanNhieuTepAm> {
  const tep = [...danhSach];
  const mau: { tenTep: string; mau: DoanAm }[] = [];
  const loi: LoiDuLieu[] = [];
  for (let i = 0; i < tep.length; i++) {
    if (tuyChon.tinHieuDung?.aborted) return { mau, loi, daDung: true };
    const motTep = tep[i]!;
    try {
      const tenTep = tenCua(motTep);
      for (const m of await nhanTepAm(motTep, tuyChon.moiTruong, tuyChon.tinHieuDung)) mau.push({ tenTep, mau: m });
    } catch (l) {
      // Bấm Dừng giữa một file: bỏ file đó, trả các file đã đọc xong.
      if (l instanceof LoiHuanLuyenMay && l.ma === 'DA-DUNG') return { mau, loi, daDung: true };
      if (!(l instanceof LoiHuanLuyenMay) || (l.ma !== 'UC-N2' && l.ma !== 'BR-N04')) throw l;
      loi.push({ ma: l.ma, thongBao: l.thongBao, ...(l.viTri ? { viTri: l.viTri } : {}) });
    }
    tuyChon.khiTienTrien?.({ buoc: i + 1, tongBuoc: tep.length, moTa: 'Đang đọc file âm thanh' });
  }
  return { mau, loi, daDung: tuyChon.tinHieuDung?.aborted ?? false };
}

export interface TuyChonGhiMauAm {
  readonly tinHieuDung?: AbortSignal;
  /** Phần đã ghi, từ 0 đến 1, để giao diện vẽ thanh tiến độ. */
  readonly khiTienTrien?: (tiLe: number) => void;
  readonly moiTruong?: MoiTruongAm;
}

function loiDung(): LoiHuanLuyenMay {
  return new LoiHuanLuyenMay({ ma: 'DA-DUNG', thongBao: 'Đã dừng ghi âm.' });
}

function loiGhiAm(thongBao: string): LoiHuanLuyenMay {
  return new LoiHuanLuyenMay({ ma: 'UC-N2', thongBao });
}

const LOI_MICRO_BI_CHAN = new Set(['NotAllowedError', 'PermissionDeniedError']);
const LOI_KHONG_CO_MICRO = new Set(['NotFoundError', 'DevicesNotFoundError', 'OverconstrainedError', 'ConstraintNotSatisfiedError']);
const LOI_MICRO_BAN = new Set(['NotReadableError', 'TrackStartError', 'AbortError']);
const VAN_TAI_FILE = 'Bạn vẫn tải file âm thanh lên được.';

/**
 * Luồng 3a: đổi lỗi của `navigator.mediaDevices.getUserMedia` (web thật tự gọi) thành câu học sinh hiểu,
 * chỉ cách cấp lại quyền, và luôn nhắc vẫn tải file âm thanh lên được. Mã `UC-N2`; trang không có HTTPS
 * (không có `mediaDevices`) thì `NFR-08`. Câu báo không chép lời lỗi gốc của trình duyệt. Như `loiCamera` (P52).
 */
export function loiMicro(loi: unknown): LoiHuanLuyenMay {
  const ten = typeof loi === 'object' && loi !== null && 'name' in loi && typeof loi.name === 'string' ? loi.name : '';
  const coMediaDevices =
    typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';
  if (!coMediaDevices) {
    return new LoiHuanLuyenMay({
      ma: 'NFR-08',
      thongBao: `Trang chưa mở bằng địa chỉ https:// nên trình duyệt không cho dùng micro. ${VAN_TAI_FILE}`,
    });
  }
  if (LOI_MICRO_BI_CHAN.has(ten)) {
    return loiGhiAm(
      'Máy chưa được phép dùng micro. Bấm biểu tượng ổ khóa cạnh địa chỉ trang, chọn Cho phép ở mục Micro, rồi tải lại trang. Trong lúc đó bạn vẫn tải file âm thanh lên được.',
    );
  }
  if (ten === 'SecurityError') {
    // Trang bị nhúng trong trang khác không cho micro, hay trình duyệt chặn theo chính sách: bấm ổ khóa không giúp được.
    return loiGhiAm(`Trang này đang không được phép dùng micro. Hãy báo thầy cô. ${VAN_TAI_FILE}`);
  }
  if (LOI_KHONG_CO_MICRO.has(ten)) return loiGhiAm(`Không tìm thấy micro trên máy này. ${VAN_TAI_FILE}`);
  if (LOI_MICRO_BAN.has(ten)) {
    return loiGhiAm('Micro đang bị ứng dụng khác dùng (Zoom, Teams…). Tắt ứng dụng đó rồi thử lại, hoặc tải file âm thanh lên.');
  }
  return loiGhiAm(`Không bật được micro. ${VAN_TAI_FILE}`);
}

interface HanChot {
  /** Chờ `viec`, nhưng thua nếu hết giờ hay bấm Dừng trước. */
  cho<T>(viec: Promise<T>): Promise<T>;
  don(): void;
}

/** Hạn chót tính từ lúc tạo: hết `ms` thì báo micro không gửi tiếng, bấm Dừng thì `DA-DUNG`. */
function taoHanChot(ms: number, dung: AbortSignal | undefined): HanChot {
  let tuChoi!: (loi: LoiHuanLuyenMay) => void;
  const thua = new Promise<never>((_giai, tc) => (tuChoi = tc));
  thua.catch(() => {}); // chưa ai chờ thì không thành lỗi không bắt
  const hen = setTimeout(() => {
    tuChoi(loiGhiAm('Micro không gửi tiếng về. Kiểm tra micro đã cắm và không bị tắt tiếng, rồi ghi lại.'));
  }, ms);
  const khiDung = (): void => tuChoi(loiDung());
  dung?.addEventListener('abort', khiDung, { once: true });
  return {
    cho: (viec) => Promise.race([viec, thua]),
    don: () => {
      clearTimeout(hen);
      dung?.removeEventListener('abort', khiDung);
    },
  };
}

/**
 * Ghi một mẫu 1 giây từ luồng micro (UC-N2, BR-N04, BR-N05). Nhận tiếng ở tần số của máy, gộp kênh từng
 * khối, đủ 1 giây thì đóng micro và đưa qua đúng đường của file (`ve16kMono`, `catMau`). Bấm Dừng ném
 * `DA-DUNG`; micro không gửi đủ tiếng sau 1 giây cộng `choMicroToiDaMs` thì báo `UC-N2`. Luôn đóng phần
 * đã mở, không tắt luồng micro của web.
 */
export async function ghiMauAm(luong: MediaStream, tuyChon: TuyChonGhiMauAm = {}): Promise<DoanAm> {
  const moiTruong = tuyChon.moiTruong ?? MOI_TRUONG_AM_TRINH_DUYET;
  const dung = tuyChon.tinHieuDung;
  const { doDaiMauGiay, choMicroToiDaMs } = CAU_HINH.nghe;
  if (dung?.aborted) throw loiDung();

  const phan: Float32Array[] = [];
  let soDiem = 0;
  let canDiem = Infinity;
  let giaiDu!: () => void;
  const du = new Promise<void>((giai) => (giaiDu = giai));
  const baoTienTrien = (): void => {
    if (!Number.isFinite(canDiem)) return;
    try {
      tuyChon.khiTienTrien?.(Math.min(1, soDiem / canDiem));
    } catch {
      // Lỗi của giao diện không được làm hỏng lượt ghi đang chạy trong luồng âm thanh.
    }
  };
  const nhan = (kenh: Float32Array[]): void => {
    if (soDiem >= canDiem) return;
    const mono = veMono(kenh);
    const lay = Math.min(mono.length, canDiem - soDiem);
    phan.push(lay < mono.length ? mono.subarray(0, lay) : mono);
    soDiem += lay;
    baoTienTrien();
    if (soDiem >= canDiem) giaiDu();
  };

  // Hạn chót tính cả lúc mở micro: nạp worklet treo thì Dừng và hết giờ vẫn có tác dụng.
  const han = taoHanChot(doDaiMauGiay * 1000 + choMicroToiDaMs, dung);
  let phien: PhienThuAm | undefined;
  let daXong = false;
  let tanSo: number;
  try {
    const mo = moiTruong.moThuAm(luong, nhan).then(
      (p) => {
        // Mở xong khi lượt ghi đã thôi (hết giờ, Dừng): đóng ngay.
        if (daXong) void p.dong().catch(() => {});
        else phien = p;
        return p;
      },
      () => {
        throw loiGhiAm('Không ghi âm được từ micro. Hãy thử lại, hoặc tải file âm thanh lên.');
      },
    );
    const p = await han.cho(mo);
    if (dung?.aborted) throw loiDung();
    if (!tanSoHopLe(p.tanSo)) throw loiGhiAm('Micro này không dùng được. Hãy chọn micro khác, hoặc tải file âm thanh lên.');
    tanSo = p.tanSo;
    canDiem = tanSo * doDaiMauGiay;
    // Khối đến trước khi biết tần số: cắt bớt phần dư.
    if (soDiem >= canDiem) giaiDu();
    baoTienTrien();
    await han.cho(du);
  } finally {
    daXong = true;
    han.don();
    canDiem = 0; // khối đến sau bị bỏ
    if (phien) await phien.dong().catch(() => {});
  }

  const gop = new Float32Array(tanSo * doDaiMauGiay);
  let o = 0;
  for (const p of phan) {
    const lay = Math.min(p.length, gop.length - o);
    gop.set(p.subarray(0, lay), o);
    o += lay;
    if (o >= gop.length) break;
  }
  const mau = catMau(ve16kMono({ kenh: [gop], tanSo }));
  return { diem: mau[0]! };
}

export interface TuyChonMoNgheLienTuc {
  readonly tinHieuDung?: AbortSignal;
  readonly moiTruong?: MoiTruongAm;
}

/** Micro đang mở để nghe liên tục: luôn giữ 1 giây tiếng gần nhất. */
export interface NgheLienTuc {
  /**
   * 1 giây gần nhất, đã qua đúng đường của mẫu ghi và file (`ve16kMono`, `catMau`, P61): 16.000 số mới mỗi
   * lần gọi. Chưa đủ 1 giây tiếng thì `null`.
   */
  layCuaSo(): DoanAm | null;
  /** Tổng số điểm micro đã gửi, để biết micro còn gửi tiếng không. */
  soDiemDaNhan(): number;
  /** Đóng phần đã mở (không tắt luồng micro của web). Gọi nhiều lần không sao. */
  dong(): Promise<void>;
}

/**
 * Mở micro để nghe thử liên tục (UC-N4, P65). Nhận tiếng ở tần số của máy, gộp kênh từng khối vào vòng
 * đệm 1 giây (bộ nhớ cố định, chạy lâu không tăng). Mở không xong sau `choMicroToiDaMs` hay micro không lấy
 * được thì báo `UC-N2`; tần số micro ngoài 8–96 kHz báo `UC-N2`; bấm Dừng lúc đang mở ném `DA-DUNG`.
 */
export async function moNgheLienTuc(luong: MediaStream, tuyChon: TuyChonMoNgheLienTuc = {}): Promise<NgheLienTuc> {
  const moiTruong = tuyChon.moiTruong ?? MOI_TRUONG_AM_TRINH_DUYET;
  const dung = tuyChon.tinHieuDung;
  if (dung?.aborted) throw loiDung();

  let vong = new Float32Array(0);
  let viTri = 0;
  let tong = 0;
  let daDong = false;
  const nhan = (kenh: Float32Array[]): void => {
    if (daDong || vong.length === 0) return;
    const mono = veMono(kenh);
    // Khối dài hơn 1 giây (không có thật, nhưng file giả có thể gửi) chỉ giữ phần cuối.
    const dau = Math.max(0, mono.length - vong.length);
    for (let i = dau; i < mono.length; i++) {
      vong[viTri] = mono[i]!;
      viTri = (viTri + 1) % vong.length;
    }
    tong += mono.length;
  };

  const han = taoHanChot(CAU_HINH.nghe.choMicroToiDaMs, dung);
  let phien: PhienThuAm | undefined;
  let moXong = false;
  let dangMo: PhienThuAm;
  try {
    const mo = moiTruong.moThuAm(luong, nhan).then(
      (p) => {
        // Mở xong khi đã thua (hết giờ, Dừng): đóng ngay.
        if (moXong) void p.dong().catch(() => {});
        else phien = p;
        return p;
      },
      () => {
        throw loiGhiAm('Không nghe được từ micro. Hãy thử lại, hoặc tải file âm thanh lên.');
      },
    );
    const p = await han.cho(mo);
    if (dung?.aborted) throw loiDung();
    if (!tanSoHopLe(p.tanSo)) throw loiGhiAm('Micro này không dùng được. Hãy chọn micro khác, hoặc tải file âm thanh lên.');
    vong = new Float32Array(p.tanSo * CAU_HINH.nghe.doDaiMauGiay);
    dangMo = p;
  } catch (loi) {
    daDong = true;
    if (phien) await phien.dong().catch(() => {});
    throw loi;
  } finally {
    moXong = true;
    han.don();
  }

  const tanSo = dangMo.tanSo;
  return {
    layCuaSo: () => {
      if (daDong || tong < vong.length) return null;
      const gop = new Float32Array(vong.length);
      gop.set(vong.subarray(viTri), 0);
      gop.set(vong.subarray(0, viTri), vong.length - viTri);
      return { diem: catMau(ve16kMono({ kenh: [gop], tanSo }))[0]! };
    },
    soDiemDaNhan: () => tong,
    dong: async () => {
      if (daDong) return;
      daDong = true;
      await dangMo.dong().catch(() => {});
    },
  };
}
