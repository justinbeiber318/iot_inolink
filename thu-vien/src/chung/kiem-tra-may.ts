/**
 * Kiểm tra cấu hình máy khi mở trang (NFR-05). Thư viện chỉ trả dữ liệu; giao diện tự quyết cách
 * báo. Không bao giờ ném lỗi: máy không đủ điều kiện thì `duDieuKien` là `false` kèm lý do.
 */
import {
  khoiDongBackend,
  lichSuThuBackend,
  type LanThuBackend,
  type TenBackend,
  type TuyChonBackend,
} from '../ml/backend.js';
import { CAU_HINH } from './cau-hinh.js';
import { baoCaoLoi, LoiHuanLuyenMay, type LoiDuLieu } from './loi.js';

/** Phần của `globalThis` mà phép kiểm tra đọc. Test truyền vào để giả lập trình duyệt khác nhau. */
export interface MoiTruongMay {
  isSecureContext?: boolean;
  navigator?: {
    /** GB, chỉ Chrome và Edge có, làm tròn xuống (0,25 đến 8). */
    deviceMemory?: number;
    hardwareConcurrency?: number;
    mediaDevices?: { getUserMedia?: unknown };
  };
  indexedDB?: unknown;
  Worker?: unknown;
  AudioContext?: unknown;
  webkitAudioContext?: unknown;
}

export interface KhaNangMay {
  /** Chạy học máy trên card đồ họa (WebGPU, WebGL). `false` là chạy WASM, chậm hơn. */
  readonly gpu: boolean;
  /** Dùng được webcam cho Nhìn. Tải ảnh lên thì vẫn được dù `false`. */
  readonly camera: boolean;
  /** Thu âm được cho Nghe. */
  readonly micro: boolean;
  /** Tự lưu bài vào IndexedDB (NFR-06). */
  readonly tuLuu: boolean;
  /** Chạy việc nặng trong Web Worker (NFR-04). */
  readonly chayNen: boolean;
}

export interface KetQuaCauHinhMay {
  /** `false` thì không chức năng học máy nào chạy được; xem `loi`. */
  readonly duDieuKien: boolean;
  readonly backend: TenBackend | null;
  readonly daThu: readonly LanThuBackend[];
  readonly khaNang: KhaNangMay;
  /** `null` khi trình duyệt không cho biết (Firefox, Safari). */
  readonly ramGB: number | null;
  readonly soLoiCpu: number | null;
  /** Lý do không đủ điều kiện. */
  readonly loi: readonly LoiDuLieu[];
  /** Vẫn dùng được nhưng học sinh nên biết. */
  readonly canhBao: readonly LoiDuLieu[];
}

export async function kiemTraCauHinhMay(
  tuyChon: TuyChonBackend & { readonly moiTruong?: MoiTruongMay } = {},
): Promise<KetQuaCauHinhMay> {
  const { moiTruong: moiTruongVao, ...tuyChonBackend } = tuyChon;
  const moiTruong: MoiTruongMay = moiTruongVao ?? globalThis;
  const loi: LoiDuLieu[] = [];
  const canhBao: LoiDuLieu[] = [];

  let backend: TenBackend | null = null;
  let gpu = false;
  try {
    const kq = await khoiDongBackend(tuyChonBackend);
    backend = kq.ten;
    gpu = kq.coGpu;
  } catch (e) {
    loi.push(e instanceof LoiHuanLuyenMay ? chiTiet(e) : loiLa(e));
  }
  if (backend !== null && !gpu) {
    canhBao.push({
      ma: 'NFR-05',
      thongBao: 'Máy không dùng được card đồ họa nên huấn luyện sẽ chậm hơn. Vẫn dùng được, chỉ cần chờ lâu hơn.',
    });
  }

  const nav = moiTruong.navigator;
  const ramGB = soDuong(nav?.deviceMemory);
  if (ramGB !== null && ramGB < CAU_HINH.may.ramCanhBaoGB) {
    canhBao.push({
      ma: 'NFR-05',
      thongBao: `Máy có ít bộ nhớ (khoảng ${ramGB} GB). Nên dùng ít mẫu và đóng bớt các trang khác.`,
    });
  }

  const anToan = moiTruong.isSecureContext === true;
  const coMediaDevices = typeof nav?.mediaDevices?.getUserMedia === 'function';
  const coAmThanh = typeof (moiTruong.AudioContext ?? moiTruong.webkitAudioContext) === 'function';
  const camera = anToan && coMediaDevices;
  const micro = camera && coAmThanh;
  if (!anToan) {
    canhBao.push({ ma: 'NFR-08', thongBao: 'Trang chưa mở qua HTTPS nên không dùng được camera và micro.' });
  } else if (!coMediaDevices) {
    canhBao.push({
      ma: 'NFR-05',
      thongBao: 'Trình duyệt này không cho dùng camera và micro. Vẫn tải ảnh lên được.',
    });
  } else if (!coAmThanh) {
    canhBao.push({ ma: 'NFR-05', thongBao: 'Trình duyệt này không xử lý được âm thanh nên chưa dùng được chức năng Nghe.' });
  }

  const tuLuu = moiTruong.indexedDB != null;
  if (!tuLuu) {
    canhBao.push({
      ma: 'NFR-06',
      thongBao: 'Trình duyệt không cho lưu tạm (có thể đang mở ẩn danh). Tải lại trang sẽ mất bài, nhớ xuất file.',
    });
  }

  const chayNen = typeof moiTruong.Worker === 'function';
  if (!chayNen) {
    canhBao.push({ ma: 'NFR-04', thongBao: 'Trình duyệt không chạy được việc nền nên trang có thể chậm khi huấn luyện.' });
  }

  return {
    duDieuKien: backend !== null,
    backend,
    daThu: lichSuThuBackend(),
    khaNang: { gpu, camera, micro, tuLuu, chayNen },
    ramGB,
    soLoiCpu: soDuong(nav?.hardwareConcurrency),
    loi,
    canhBao,
  };
}

function soDuong(giaTri: unknown): number | null {
  return typeof giaTri === 'number' && Number.isFinite(giaTri) && giaTri > 0 ? giaTri : null;
}

function chiTiet(loi: LoiHuanLuyenMay): LoiDuLieu {
  return { ma: loi.ma, thongBao: loi.thongBao };
}

/** Lỗi lạ: chỉ giữ mã, không giữ message vì có thể lộ chi tiết kỹ thuật. */
function loiLa(loi: unknown): LoiDuLieu {
  return {
    ma: baoCaoLoi(loi).ma,
    thongBao: 'Máy gặp lỗi lạ khi chuẩn bị phần học máy. Hãy tải lại trang hoặc dùng máy khác.',
  };
}
