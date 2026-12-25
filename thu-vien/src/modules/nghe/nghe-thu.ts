/**
 * Huấn luyện mô hình nghe (UC-N3, P64). Mẫu 1 giây 16 kHz một kênh (P61) qua YAMNet bằng đúng hàm
 * `rutDacTrungAm` cho cả lúc học và lúc nghe thử (BR-N05, quy tắc 4); mẫu đã rút đặc trưng (lần học trước)
 * không chạy lại. Bộ phân loại dùng chung với Đọc, Nhìn (`ml/bo-phan-loai.ts`, P49). Nghe thử liên tục ở
 * 2F.4; khuôn module, xuất/nhập ở 2F.5.
 */
import { nhuongLuot } from '../../chung/chay-nen.js';
import type { TienTrien } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../chung/loi.js';
import { taoNgauNhien } from '../../chung/ngau-nhien.js';
import type { TenBackend } from '../../ml/backend.js';
import {
  giaiPhongBoPhanLoai,
  huanLuyenBoPhanLoai,
  type BoPhanLoai,
  type ThamSoBoPhanLoai,
} from '../../ml/bo-phan-loai.js';
import { rutDacTrungAm } from '../../ml/dac-trung-am.js';
import { kiemTraDuLieuNghe, type DuLieuNghe } from './du-lieu.js';

export interface MoHinhNghe {
  /** Tên lớp theo thứ tự lúc học (gồm lớp "Tiếng ồn nền"); `phanTram[i]` của nghe thử ứng với `tenLop[i]`. */
  readonly tenLop: readonly string[];
  readonly boPhanLoai: BoPhanLoai;
  readonly backend: TenBackend;
  /** Độ mất mát trung bình từng epoch, để vẽ đường học. */
  readonly matMat: readonly number[];
  /** Tỉ lệ mẫu máy nhận đúng sau khi học, từ 0 tới 1. */
  readonly doChinhXac: number;
}

export interface TuyChonHuanLuyenNghe {
  /** Hạt giống của bài (lưu cùng bài), để học lại ra đúng mô hình cũ (quy tắc 3). */
  readonly hatGiong: number;
  readonly tinHieuDung?: AbortSignal;
  /** Hai giai đoạn: rút đặc trưng (theo số mẫu), rồi học (theo epoch, UC-N3 bước 6); `moTa` ghi giai đoạn. */
  readonly khiTienTrien?: (tienTrien: TienTrien) => void;
  readonly khiChuyenBackend?: (tu: TenBackend, sang: TenBackend) => void;
  readonly thamSo?: Partial<ThamSoBoPhanLoai>;
}

/**
 * UC-N3: kiểm dữ liệu (UC-K1: lỗi đầu tiên của `kiemTraDuLieuNghe` ném ra trước khi nạp YAMNet), rút đặc
 * trưng mọi mẫu (mẫu đã rút thì lấy lại), học bộ phân loại. Bấm Dừng ném `DA-DUNG`, không trả mô hình (giao
 * diện giữ mô hình cũ); backend hỏng thì tự chuyển và chạy lại từ đầu (NFR-02).
 */
export async function huanLuyenNghe(duLieu: DuLieuNghe, tuyChon: TuyChonHuanLuyenNghe): Promise<MoHinhNghe> {
  const loi = kiemTraDuLieuNghe(duLieu)[0];
  if (loi !== undefined) throw new LoiHuanLuyenMay(loi);

  const { hatGiong, tinHieuDung, khiTienTrien, khiChuyenBackend, thamSo } = tuyChon;
  const chung = {
    nhuongLuot,
    ...(tinHieuDung === undefined ? {} : { tinHieuDung }),
    ...(khiChuyenBackend === undefined ? {} : { khiChuyenBackend }),
  };
  const mau = duLieu.flatMap((lop) => lop.mau);
  const nhan = duLieu.flatMap((lop, i) => lop.mau.map(() => i));
  const vecto = await rutDacTrungAm(mau, {
    ...chung,
    ...(khiTienTrien === undefined
      ? {}
      : {
          khiTienTrien: (p: TienTrien) =>
            khiTienTrien({ ...p, moTa: `Bước 1/2: rút đặc trưng âm thanh (${p.buoc}/${p.tongBuoc})` }),
        }),
  });
  const kq = await huanLuyenBoPhanLoai(
    { vecto, nhan, soLop: duLieu.length },
    {
      ...chung,
      taoNgauNhien: () => taoNgauNhien(hatGiong),
      ...(khiTienTrien === undefined
        ? {}
        : { khiTienTrien: (p: TienTrien) => khiTienTrien({ ...p, moTa: `Bước 2/2: học, ${p.moTa}` }) }),
      ...(thamSo === undefined ? {} : { thamSo }),
    },
  );
  return Object.freeze({
    tenLop: Object.freeze(duLieu.map((lop) => lop.ten)),
    boPhanLoai: kq.boPhanLoai,
    backend: kq.backend,
    matMat: Object.freeze([...kq.matMat]),
    doChinhXac: kq.doChinhXac,
  });
}

/** Dọn mô hình khỏi bộ nhớ (NFR-03). Gọi nhiều lần không sao. */
export function giaiPhongMoHinhNghe(moHinh: MoHinhNghe): void {
  giaiPhongBoPhanLoai(moHinh.boPhanLoai);
}
