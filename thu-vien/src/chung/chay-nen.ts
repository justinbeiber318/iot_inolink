/**
 * Chạy việc nặng không đơ trang, báo tiến độ, dừng được (NFR-04, BA 6a, P39).
 *
 * Thư viện không dùng Web Worker (P39): việc đồng bộ thì chia thành phần nhỏ bằng `chayTungPhan`,
 * việc có `await` (TF.js) tự nhả luồng ở mỗi `await`. `taoPhienHuanLuyen` bọc một module để web thật
 * không phải tự lo: bấm Dừng, bấm Huấn luyện chồng lên nhau, giữ mô hình cũ, dọn mô hình bị bỏ.
 */
import { CAU_HINH } from './cau-hinh.js';
import { nemLoiNeuDaDung, type ModuleChucNang, type TienTrien } from './khuon-module.js';
import { loiDaDung } from './loi.js';

const bayGioMacDinh = (): number => performance.now();

/**
 * Nhả luồng để trình duyệt vẽ lại và nhận bấm nút. Dùng MessageChannel vì setTimeout bị trình duyệt
 * kéo chậm tới 1 giây hoặc hơn khi tab chạy nền, làm huấn luyện chậm hẳn khi học sinh đổi tab.
 */
export function nhuongLuot(): Promise<void> {
  if (typeof MessageChannel !== 'function') {
    return new Promise((xong) => setTimeout(xong, 0));
  }
  return new Promise((xong) => {
    const kenh = new MessageChannel();
    kenh.port1.onmessage = () => {
      kenh.port1.close();
      xong();
    };
    kenh.port2.postMessage(null);
  });
}

export interface TuyChonChayTungPhan {
  /** Bấm Dừng thì ném `DA-DUNG` ở lần nhả luồng kế tiếp. */
  readonly tinHieuDung?: AbortSignal;
  /** Mỗi phần chạy tối đa bấy nhiêu ms rồi nhả luồng. Mặc định theo cấu hình. */
  readonly thoiGianMoiPhanMs?: number;
  /** Cho test. */
  readonly bayGio?: () => number;
  /** Cho test. */
  readonly nhuong?: () => Promise<void>;
}

/**
 * Chạy `motBuoc(0)` tới `motBuoc(soBuoc - 1)`, cứ hết một phần thì nhả luồng rồi kiểm nút Dừng.
 * Mỗi bước nên ngắn (dưới vài ms); một bước dài thì trang vẫn đơ trong bước đó.
 */
export async function chayTungPhan(
  soBuoc: number,
  motBuoc: (i: number) => void,
  tuyChon: TuyChonChayTungPhan = {},
): Promise<void> {
  const {
    tinHieuDung,
    thoiGianMoiPhanMs = CAU_HINH.chayNen.thoiGianMoiPhanMs,
    bayGio = bayGioMacDinh,
    nhuong = nhuongLuot,
  } = tuyChon;
  if (tinHieuDung) nemLoiNeuDaDung(tinHieuDung);
  let dauPhan = bayGio();
  for (let i = 0; i < soBuoc; i++) {
    motBuoc(i);
    if (i < soBuoc - 1 && bayGio() - dauPhan >= thoiGianMoiPhanMs) {
      await nhuong();
      if (tinHieuDung) nemLoiNeuDaDung(tinHieuDung);
      dauPhan = bayGio();
    }
  }
}

export interface TuyChonChayTheoBuoc<B> extends TuyChonChayTungPhan {
  /** Gọi với từng giá trị generator nhả ra, ví dụ để báo tiến độ. */
  readonly khiNhaGiaTri?: (giaTri: B) => void;
}

/**
 * Như `chayTungPhan` nhưng cho việc không biết trước số bước (P45): chạy generator tới hết, mỗi lần
 * `next()` là một bước ngắn, hết một phần thì nhả luồng rồi kiểm nút Dừng. Trả giá trị `return` của generator.
 */
export async function chayTheoBuoc<B, T>(buoc: Iterator<B, T, undefined>, tuyChon: TuyChonChayTheoBuoc<B> = {}): Promise<T> {
  const {
    tinHieuDung,
    thoiGianMoiPhanMs = CAU_HINH.chayNen.thoiGianMoiPhanMs,
    bayGio = bayGioMacDinh,
    nhuong = nhuongLuot,
    khiNhaGiaTri,
  } = tuyChon;
  if (tinHieuDung) nemLoiNeuDaDung(tinHieuDung);
  let dauPhan = bayGio();
  for (;;) {
    const r = buoc.next();
    if (r.done === true) return r.value;
    khiNhaGiaTri?.(r.value);
    if (bayGio() - dauPhan >= thoiGianMoiPhanMs) {
      await nhuong();
      if (tinHieuDung) nemLoiNeuDaDung(tinHieuDung);
      dauPhan = bayGio();
    }
  }
}

export interface TuyChonDieuTiet {
  /** Giữa hai lần báo ít nhất bấy nhiêu ms. Mặc định theo cấu hình. */
  readonly khoangCachMs?: number;
  readonly bayGio?: () => number;
}

/**
 * Bọc hàm báo tiến độ: luôn báo lần đầu, bước cuối (`buoc >= tongBuoc`) và khi đổi giai đoạn
 * (`moTa` khác); ở giữa thì tối đa một lần mỗi `khoangCachMs`. Module cứ báo mỗi bước, giao diện
 * không phải vẽ lại hàng nghìn lần.
 */
export function dieuTietTienTrien(
  khiCoTienTrien: (p: TienTrien) => void,
  tuyChon: TuyChonDieuTiet = {},
): (p: TienTrien) => void {
  const { khoangCachMs = CAU_HINH.chayNen.khoangBaoTienTrienMs, bayGio = bayGioMacDinh } = tuyChon;
  let lanCuoi: { luc: number; moTa: string } | undefined;
  return (p) => {
    const luc = bayGio();
    const canBao =
      lanCuoi === undefined || p.buoc >= p.tongBuoc || p.moTa !== lanCuoi.moTa || luc - lanCuoi.luc >= khoangCachMs;
    if (!canBao) return;
    lanCuoi = { luc, moTa: p.moTa };
    khiCoTienTrien(p);
  };
}

/** Phần của khuôn module mà phiên huấn luyện cần. */
export type ModuleHuanLuyen<DuLieu, MoHinh> = Pick<
  ModuleChucNang<DuLieu, MoHinh, never, unknown>,
  'huanLuyen' | 'giaiPhong'
>;

/** `dang-dung`: đã bấm Dừng, module chưa trả lại luồng (đang dọn dẹp). */
export type TrangThaiPhien = 'nghi' | 'dang-chay' | 'dang-dung';

export interface PhienHuanLuyen<DuLieu, MoHinh> {
  /**
   * Huấn luyện. Đang có lần khác chạy thì lần đó bị dừng, lần này chờ nó dừng hẳn rồi mới bắt đầu.
   * Thành công: mô hình mới thay mô hình cũ (cũ được giải phóng). Bị dừng hay lỗi: mô hình cũ giữ nguyên.
   */
  huanLuyen(duLieu: DuLieu, khiCoTienTrien?: (p: TienTrien) => void): Promise<MoHinh>;
  /** Bấm Dừng: lời hứa của lần đang chạy bị từ chối `DA-DUNG` ngay. */
  dung(): void;
  trangThai(): TrangThaiPhien;
  moHinh(): MoHinh | undefined;
  /** Thay mô hình (mở file .hlm, mở bài đã lưu). Lần huấn luyện đang chạy bị dừng. */
  datMoHinh(moHinh: MoHinh | undefined): void;
  /**
   * Kết thúc bài: dừng và giải phóng mô hình ngay, rồi chờ module trả luồng (mô hình về muộn bị giải
   * phóng luôn). Dùng lại được sau đó.
   */
  dong(): Promise<void>;
}

export interface TuyChonPhien {
  readonly khoangBaoTienTrienMs?: number;
  readonly bayGio?: () => number;
  /** Gọi mỗi khi `trangThai()` đổi, ví dụ để đổi "Đang dừng" thành "Nghỉ" khi module đã trả luồng. */
  readonly khiDoiTrangThai?: (trangThai: TrangThaiPhien) => void;
}

interface LanChay {
  readonly dieuKhien: AbortController;
  /** Xong khi module đã thật sự trả lại luồng, dù thành công, lỗi hay bị dừng. */
  readonly xong: Promise<void>;
}

/** Bọc một module theo khuôn để chạy huấn luyện đúng NFR-04 và BA 6a. */
export function taoPhienHuanLuyen<DuLieu, MoHinh>(
  module: ModuleHuanLuyen<DuLieu, MoHinh>,
  tuyChon: TuyChonPhien = {},
): PhienHuanLuyen<DuLieu, MoHinh> {
  let hienTai: MoHinh | undefined;
  let lanChay: LanChay | undefined;

  const giaiPhong = (m: MoHinh): void => {
    try {
      module.giaiPhong(m);
    } catch {
      // Dọn hỏng không được làm mất mô hình mới hay chặn lần sau.
    }
  };

  const trangThai = (): TrangThaiPhien => {
    if (lanChay === undefined) return 'nghi';
    return lanChay.dieuKhien.signal.aborted ? 'dang-dung' : 'dang-chay';
  };
  let trangThaiDaBao: TrangThaiPhien = 'nghi';
  const baoTrangThai = (): void => {
    const moi = trangThai();
    if (moi === trangThaiDaBao) return;
    trangThaiDaBao = moi;
    tuyChon.khiDoiTrangThai?.(moi);
  };

  const thayMoHinh = (moi: MoHinh | undefined): void => {
    const cu = hienTai;
    hienTai = moi;
    if (cu !== undefined && cu !== moi) giaiPhong(cu);
  };

  return {
    huanLuyen(duLieu, khiCoTienTrien) {
      const truoc = lanChay;
      truoc?.dieuKhien.abort();
      const dieuKhien = new AbortController();
      const { signal } = dieuKhien;
      const bao = dieuTietTienTrien(
        (p) => {
          if (!signal.aborted) khiCoTienTrien?.(p);
        },
        {
          ...(tuyChon.khoangBaoTienTrienMs === undefined ? {} : { khoangCachMs: tuyChon.khoangBaoTienTrienMs }),
          ...(tuyChon.bayGio ? { bayGio: tuyChon.bayGio } : {}),
        },
      );

      // Mọi quyết định nhận hay bỏ mô hình nằm ở một chỗ, ngay khi module trả về.
      const ketQua = (async () => {
        if (truoc) await truoc.xong;
        nemLoiNeuDaDung(signal);
        const moi = await module.huanLuyen(duLieu, bao, signal);
        if (signal.aborted) {
          giaiPhong(moi);
          throw loiDaDung();
        }
        thayMoHinh(moi);
        return moi;
      })();

      const muc: LanChay = {
        dieuKhien,
        xong: ketQua.then(
          () => undefined,
          () => undefined,
        ),
      };
      lanChay = muc;
      baoTrangThai();
      void muc.xong.then(() => {
        if (lanChay === muc) lanChay = undefined;
        baoTrangThai();
      });

      const khiDung = new Promise<never>((_, tuChoi) => {
        if (signal.aborted) tuChoi(loiDaDung());
        else signal.addEventListener('abort', () => tuChoi(loiDaDung()), { once: true });
      });
      return Promise.race([ketQua, khiDung]);
    },

    dung() {
      lanChay?.dieuKhien.abort();
      baoTrangThai();
    },

    trangThai,

    moHinh() {
      return hienTai;
    },

    datMoHinh(moHinh) {
      lanChay?.dieuKhien.abort();
      thayMoHinh(moHinh);
      baoTrangThai();
    },

    async dong() {
      // Dọn ngay, không chờ module: máy yếu đang ở giữa một epoch dài thì Kết thúc vẫn xóa được liền.
      lanChay?.dieuKhien.abort();
      thayMoHinh(undefined);
      baoTrangThai();
      // Bấm Huấn luyện trong lúc đang chờ thì lần đó cũng bị dừng: chờ tới khi không còn lần nào.
      while (lanChay !== undefined) {
        const muc = lanChay;
        muc.dieuKhien.abort();
        baoTrangThai();
        await muc.xong;
        if (lanChay === muc) lanChay = undefined;
      }
      baoTrangThai();
    },
  };
}
