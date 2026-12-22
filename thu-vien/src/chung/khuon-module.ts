/**
 * Khuôn chung mọi chức năng phải theo (QUYET-DINH mục 3, P2). Thêm chức năng mới chỉ cần
 * viết một module theo khuôn này (NFR-14).
 */
import { loiDaDung, type LoiDuLieu } from './loi.js';

export const CAC_CHUC_NANG = ['nhin', 'doc', 'nghe', 'du-doan', 'tu-choi', 'chia-nhom'] as const;
export type IdChucNang = (typeof CAC_CHUC_NANG)[number];

/** Tên chức năng để báo cho học sinh, ví dụ BR-X07. */
export const TEN_CHUC_NANG: Readonly<Record<IdChucNang, string>> = Object.freeze({
  nhin: 'Dạy máy nhìn',
  doc: 'Dạy máy đọc',
  nghe: 'Dạy máy nghe',
  'du-doan': 'Dạy máy dự đoán',
  'tu-choi': 'Dạy máy tự chơi',
  'chia-nhom': 'Dạy máy tự chia nhóm',
});

/** Kết quả kiểm tra dữ liệu đầu vào (UC-K1). */
export interface KetQuaKiemTra {
  readonly hopLe: boolean;
  readonly loi: readonly LoiDuLieu[];
}

export function ketQuaKiemTra(loi: readonly LoiDuLieu[]): KetQuaKiemTra {
  return { hopLe: loi.length === 0, loi };
}

/** Báo tiến độ huấn luyện (NFR-04), ví dụ epoch 3/20 kèm độ lỗi. */
export interface TienTrien {
  readonly buoc: number;
  readonly tongBuoc: number;
  readonly moTa: string;
  readonly soLieu?: Readonly<Record<string, number>>;
}

/**
 * Phần `model/` trong file .hlm (BA 10.2), đọc ghi zip ở chung/hlm. Module phải để trong `tep`
 * đủ thông số tiền xử lý (chuẩn hóa, PCA, kiểu cột, từ điển) để máy khác chạy ra đúng kết quả (BR-X02).
 */
export interface GoiMoHinh {
  /** Đường dẫn bên trong `model/` → nội dung. */
  readonly tep: Readonly<Record<string, Uint8Array>>;
  /** Tên các lớp hoặc nhóm, ghi vào `classes` của manifest. */
  readonly tenLop: readonly string[];
  /** Mã mô hình nền (`yamnet-v1`), `null` nếu chức năng không dùng (BR-X01). */
  readonly moHinhNen: string | null;
}

export interface ModuleChucNang<DuLieu, MoHinh, Mau, KetQua> {
  readonly id: IdChucNang;
  /** Danh sách lỗi có mã và vị trí. Không ném lỗi khi dữ liệu sai. */
  kiemTraDuLieu(duLieu: DuLieu): KetQuaKiemTra;
  /** Bấm Dừng thì từ chối bằng lỗi `DA-DUNG`, mô hình trước đó giữ nguyên. */
  huanLuyen(
    duLieu: DuLieu,
    khiCoTienTrien: (p: TienTrien) => void,
    tinHieuDung: AbortSignal,
  ): Promise<MoHinh>;
  duDoan(moHinh: MoHinh, mauMoi: Mau): Promise<KetQua>;
  /** Gồm cả thông số tiền xử lý (BR-X02). */
  dongGoiMoHinh(moHinh: MoHinh): Promise<GoiMoHinh>;
  /** Nội dung `model/` là không đáng tin: kiểm bằng Zod, sai thì từ chối (quy tắc 1.5). */
  moGoiMoHinh(goi: GoiMoHinh): Promise<MoHinh>;
  /** Dọn tensor và bộ nhớ của mô hình. */
  giaiPhong(moHinh: MoHinh): void;
}

/** Gọi giữa các bước huấn luyện: đã bấm Dừng thì ném lỗi `DA-DUNG`. */
export function nemLoiNeuDaDung(tinHieuDung: AbortSignal): void {
  if (tinHieuDung.aborted) throw loiDaDung();
}
