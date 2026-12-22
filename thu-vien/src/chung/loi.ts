/**
 * Lỗi chung của thư viện (quy tắc 3): mỗi lỗi có mã, câu tiếng Việt cho học sinh và vị trí.
 *
 * Câu báo và vị trí có thể chứa dữ liệu học sinh (tên lớp, tên file), nên chúng không nằm
 * trong `message`, không hiện khi JSON.stringify, và bị bỏ khi gửi báo lỗi (quy tắc 1.4, P15).
 * File này không import gì, để lớp ML dùng được.
 */

/**
 * Mã quy tắc BA (`BR-N03`, `NFR-05`), mã use case khi BA không gán BR (`UC-C3`),
 * hoặc `DA-DUNG` khi người dùng bấm Dừng, `NOI-BO` khi lỗi lạ (P26).
 */
export type MaLoi = `BR-${string}` | `NFR-${string}` | `UC-${string}` | 'DA-DUNG' | 'NOI-BO';

/** Lỗi nằm ở đâu, để giao diện tô đúng chỗ. Chuỗi là dữ liệu học sinh; số là chỉ số. */
export interface ViTriLoi {
  readonly lop?: string;
  readonly nhom?: string;
  readonly tep?: string;
  readonly cot?: string;
  readonly dong?: number;
  readonly mau?: number;
}

export interface LoiDuLieu {
  readonly ma: MaLoi;
  /** Câu tiếng Việt học sinh đọc hiểu được, ví dụ "Lớp Vỗ tay còn thiếu 3 mẫu". */
  readonly thongBao: string;
  readonly viTri?: ViTriLoi;
}

export class LoiHuanLuyenMay extends Error implements LoiDuLieu {
  override readonly name = 'LoiHuanLuyenMay';
  readonly ma: MaLoi;
  declare readonly thongBao: string;
  declare readonly viTri?: ViTriLoi;

  constructor(chiTiet: LoiDuLieu) {
    super(`Lỗi ${chiTiet.ma}`);
    this.ma = chiTiet.ma;
    // Không liệt kê được: JSON.stringify và các công cụ log thường bỏ qua.
    Object.defineProperty(this, 'thongBao', { value: chiTiet.thongBao, enumerable: false });
    if (chiTiet.viTri !== undefined) {
      Object.defineProperty(this, 'viTri', { value: { ...chiTiet.viTri }, enumerable: false });
    }
  }

  toJSON(): { name: string; ma: MaLoi } {
    return { name: this.name, ma: this.ma };
  }
}

/** Lỗi khi học sinh bấm Dừng. Mô hình lần trước được giữ (BA 6a, quy tắc 3). */
export function loiDaDung(): LoiHuanLuyenMay {
  return new LoiHuanLuyenMay({
    ma: 'DA-DUNG',
    thongBao: 'Đã dừng huấn luyện. Máy vẫn giữ mô hình lần trước.',
  });
}

/** Thứ duy nhất được gửi đi khi báo lỗi (Sentry hay hệ thống của web thật): không có chữ nào của học sinh. */
export interface BaoCaoLoi {
  readonly ma: MaLoi;
  /** Tên loại lỗi lạ, ví dụ `SyntaxError`. Chỉ có khi `ma` là `NOI-BO`. */
  readonly tenLoi?: string;
  readonly dong?: number;
  readonly mau?: number;
}

const TEN_LOI_AN_TOAN = /^[A-Za-z][A-Za-z0-9]{0,39}$/;

/**
 * Đổi một lỗi bất kỳ thành bản báo cáo không chứa dữ liệu học sinh (P15).
 * Lỗi lạ chỉ giữ tên loại lỗi, vì message của chúng có thể trích nội dung file.
 */
export function baoCaoLoi(loi: unknown): BaoCaoLoi {
  if (loi instanceof LoiHuanLuyenMay) {
    const { dong, mau } = loi.viTri ?? {};
    return {
      ma: loi.ma,
      ...(Number.isInteger(dong) ? { dong } : {}),
      ...(Number.isInteger(mau) ? { mau } : {}),
    };
  }
  const ten = loi instanceof Error ? loi.name : undefined;
  return { ma: 'NOI-BO', tenLoi: ten !== undefined && TEN_LOI_AN_TOAN.test(ten) ? ten : 'KhongRo' };
}
