/**
 * Huấn luyện mô hình nhìn (UC-H3) và nhìn thử (UC-H4, BR-H05, BR-H07). Ảnh qua MobileNet bằng đúng hàm
 * `rutDacTrungAnh` cho cả lúc học và lúc nhìn thử (BR-H03, P53); ảnh đã rút đặc trưng (lúc thêm vào hay lần
 * học trước) không chạy lại. Khuôn module và xuất/nhập ở 2D.4.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { nhuongLuot } from '../../chung/chay-nen.js';
import type { TienTrien } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../chung/loi.js';
import { taoNgauNhien } from '../../chung/ngau-nhien.js';
import type { AnhVuong } from '../../chung/nhan-anh.js';
import type { TenBackend } from '../../ml/backend.js';
import {
  duDoanBoPhanLoai,
  giaiPhongBoPhanLoai,
  huanLuyenBoPhanLoai,
  type BoPhanLoai,
  type ThamSoBoPhanLoai,
} from '../../ml/bo-phan-loai.js';
import { rutDacTrungAnh } from '../../ml/dac-trung.js';
import { kiemTraDuLieuNhin, type DuLieuNhin } from './du-lieu.js';

export interface MoHinhNhin {
  /** Tên lớp theo thứ tự lúc học; `phanTram[i]` ứng với `tenLop[i]`. */
  readonly tenLop: readonly string[];
  readonly boPhanLoai: BoPhanLoai;
  readonly backend: TenBackend;
  /** Độ mất mát trung bình từng epoch, để vẽ đường học. */
  readonly matMat: readonly number[];
  /** Tỉ lệ ảnh mẫu máy nhận đúng sau khi học, từ 0 tới 1. */
  readonly doChinhXac: number;
}

export interface TuyChonHuanLuyenNhin {
  /** Hạt giống của bài (lưu cùng bài), để học lại ra đúng mô hình cũ (quy tắc 3). */
  readonly hatGiong: number;
  readonly tinHieuDung?: AbortSignal;
  /** Hai giai đoạn: rút đặc trưng (theo số ảnh), rồi học (theo epoch); `moTa` ghi giai đoạn. */
  readonly khiTienTrien?: (tienTrien: TienTrien) => void;
  readonly khiChuyenBackend?: (tu: TenBackend, sang: TenBackend) => void;
  readonly thamSo?: Partial<ThamSoBoPhanLoai>;
}

/**
 * UC-H3: kiểm dữ liệu (UC-K1; còn lỗi thì ném lỗi đầu tiên, luồng 3a), rút đặc trưng mọi ảnh (ảnh đã rút
 * thì lấy lại), học bộ phân loại (P49). Bấm Dừng ném `DA-DUNG`, không trả mô hình (luồng 4a: giao diện giữ
 * mô hình cũ); backend hỏng thì tự chuyển và chạy lại từ đầu (luồng 4b).
 */
export async function huanLuyenNhin(duLieu: DuLieuNhin, tuyChon: TuyChonHuanLuyenNhin): Promise<MoHinhNhin> {
  const loi = kiemTraDuLieuNhin(duLieu)[0];
  if (loi !== undefined) throw new LoiHuanLuyenMay(loi);

  const { hatGiong, tinHieuDung, khiTienTrien, khiChuyenBackend, thamSo } = tuyChon;
  const chung = {
    nhuongLuot,
    ...(tinHieuDung === undefined ? {} : { tinHieuDung }),
    ...(khiChuyenBackend === undefined ? {} : { khiChuyenBackend }),
  };
  const anh = duLieu.flatMap((lop) => lop.anh);
  const nhan = duLieu.flatMap((lop, i) => lop.anh.map(() => i));
  const vecto = await rutDacTrungAnh(anh, {
    ...chung,
    ...(khiTienTrien === undefined
      ? {}
      : { khiTienTrien: (p: TienTrien) => khiTienTrien({ ...p, moTa: `Bước 1/2: rút đặc trưng ảnh (${p.buoc}/${p.tongBuoc})` }) }),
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

export interface KetQuaNhinThu {
  /** % từng lớp, cùng thứ tự `MoHinhNhin.tenLop`, cộng lại bằng 100. */
  readonly phanTram: readonly number[];
  readonly lopDungDau: number;
  readonly tenLopDungDau: string;
  /** Ngưỡng tin cậy đã dùng, từ 0 tới 1 (BR-H05). */
  readonly nguongTinCay: number;
  /** % lớp đứng đầu đạt ngưỡng: chỉ khi đó giao diện báo "Máy thấy …"; chưa đạt thì "Máy chưa chắc chắn". */
  readonly vuotNguong: boolean;
}

/** BR-H05: ngưỡng tin cậy học sinh chỉnh được, từ 0 tới 1. */
function kiemNguong(nguong: number): void {
  if (!Number.isFinite(nguong) || nguong < 0 || nguong > 1) {
    throw new LoiHuanLuyenMay({ ma: 'BR-H05', thongBao: 'Ngưỡng tin cậy phải từ 0% tới 100%.' });
  }
}

/**
 * UC-H4: nhìn thử một ảnh (khung webcam hay ảnh tải lên, đã qua `chung/nhan-anh.ts`). Trả % từng lớp và cho
 * biết lớp đứng đầu có đạt ngưỡng tin cậy không (BR-H05, mặc định 80%). Ảnh sai cỡ ném `BR-H03`; mô hình đã
 * giải phóng ném `NOI-BO`.
 */
export async function nhinThu(
  moHinh: MoHinhNhin,
  anh: AnhVuong,
  nguongTinCay: number = CAU_HINH.nhin.nguongTinCay,
): Promise<KetQuaNhinThu> {
  kiemNguong(nguongTinCay);
  const [dacTrung = new Float32Array()] = await rutDacTrungAnh([anh]);
  const [p = new Float32Array()] = await duDoanBoPhanLoai(moHinh.boPhanLoai, [dacTrung]);
  const dau = p.reduce((tot, x, i) => (x > (p[tot] ?? -Infinity) ? i : tot), 0);
  return {
    phanTram: [...p].map((x) => x * 100),
    lopDungDau: dau,
    tenLopDungDau: moHinh.tenLop[dau] ?? '',
    nguongTinCay,
    vuotNguong: (p[dau] ?? 0) >= nguongTinCay,
  };
}

export interface TuyChonNhinThuLienTuc {
  /**
   * Lấy khung hình hiện tại, thường là `nhanKhungHinh(theVideo)`. Trả `null` hay ném `UC-H2` (camera chưa có
   * hình) thì bỏ lượt này, thử lại ở lượt sau. Ném lỗi không có mã thì cũng bỏ lượt, nhưng liên tiếp
   * `soLuotLoiLienToiDa` lần (mặc định 50, khoảng 5 giây) thì dừng vòng và báo `NOI-BO`.
   */
  readonly layKhung: () => AnhVuong | null;
  readonly khiCoKetQua: (ketQua: KetQuaNhinThu) => void;
  /** Lỗi làm vòng dừng hẳn (mô hình đã giải phóng, backend hỏng hết…). Luôn gọi sau khi `batDauNhinThu` đã trả, không gọi sau `dung()`. */
  readonly khiLoi?: (loi: LoiHuanLuyenMay) => void;
  readonly nguongTinCay?: number;
  /** Số khung mỗi giây, lớn hơn 0 và tối đa 10 (BR-H07). Mặc định 10. */
  readonly khungMoiGiay?: number;
  /** Cho test: chờ bao nhiêu mili giây, đồng hồ. Mặc định `setTimeout`, `performance.now`. */
  readonly cho?: (ms: number) => Promise<void>;
  readonly bayGio?: () => number;
}

export interface NhinThuLienTuc {
  /** Dừng vòng; lời hứa xong khi lượt đang chạy đã trả (lúc đó mới giải phóng mô hình được). */
  dung(): Promise<void>;
}

const choMacDinh = (ms: number): Promise<void> => new Promise((xong) => setTimeout(xong, ms));

/**
 * UC-H4: nhìn thử liên tục bằng webcam. Mỗi lượt lấy một khung, nhìn thử, báo kết quả; không bao giờ hai
 * lượt chồng nhau, và mỗi lượt cách lượt trước ít nhất 1/khungMoiGiay giây (BR-H07, tối đa 10 khung mỗi
 * giây): máy yếu chạy chậm hơn thì tự thưa ra, không dồn việc. Số tensor không tăng dù chạy lâu.
 */
export function batDauNhinThu(moHinh: MoHinhNhin, tuyChon: TuyChonNhinThuLienTuc): NhinThuLienTuc {
  const { layKhung, khiCoKetQua, khiLoi, cho = choMacDinh, bayGio = () => performance.now() } = tuyChon;
  const nguong = tuyChon.nguongTinCay ?? CAU_HINH.nhin.nguongTinCay;
  const khungMoiGiay = tuyChon.khungMoiGiay ?? CAU_HINH.nhin.khungHinhMoiGiayToiDa;
  kiemNguong(nguong);
  if (!Number.isFinite(khungMoiGiay) || khungMoiGiay <= 0 || khungMoiGiay > CAU_HINH.nhin.khungHinhMoiGiayToiDa) {
    throw new LoiHuanLuyenMay({
      ma: 'BR-H07',
      thongBao: `Nhìn thử chỉ đọc tối đa ${CAU_HINH.nhin.khungHinhMoiGiayToiDa} khung hình mỗi giây.`,
    });
  }
  const khoangCach = 1000 / khungMoiGiay;
  let dangChay = true;

  const baoLoi = (loi: LoiHuanLuyenMay): void => {
    // Đã bấm dừng thì lỗi của lượt dở (mô hình vừa giải phóng…) không còn ý nghĩa.
    if (!dangChay) return;
    dangChay = false;
    goiAnToan(khiLoi, loi);
  };
  let loiLien = 0;

  const vong = (async () => {
    // Nhả một nhịp trước lượt đầu, để `khiLoi` không bao giờ chạy trước khi hàm này trả tay cầm.
    await Promise.resolve();
    while (dangChay) {
      const dau = bayGio();
      let khung: AnhVuong | null = null;
      try {
        khung = layKhung();
        loiLien = 0;
      } catch (loi) {
        // Camera chưa lên hình: bỏ lượt. Lỗi có mã khác thì dừng hẳn.
        if (loi instanceof LoiHuanLuyenMay && loi.ma !== 'UC-H2') {
          baoLoi(loi);
          return;
        }
        // Lỗi lạ của giao diện (ví dụ trình duyệt không cho đọc điểm ảnh của video): bỏ lượt, quá nhiều lần liền thì dừng.
        if (!(loi instanceof LoiHuanLuyenMay) && ++loiLien >= CAU_HINH.nhin.soLuotLoiLienToiDa) {
          baoLoi(new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Không lấy được hình từ camera. Hãy tắt camera rồi bật lại.' }));
          return;
        }
      }
      if (khung !== null && dangChay) {
        let ketQua: KetQuaNhinThu;
        try {
          ketQua = await nhinThu(moHinh, khung, nguong);
        } catch (loi) {
          baoLoi(loi instanceof LoiHuanLuyenMay ? loi : new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Nhìn thử gặp lỗi lạ.' }));
          return;
        }
        if (dangChay) goiAnToan(khiCoKetQua, ketQua);
      }
      const conCho = khoangCach - (bayGio() - dau);
      if (dangChay) await cho(Math.max(0, conCho));
    }
  })();

  return {
    dung: () => {
      dangChay = false;
      return vong;
    },
  };
}

/** Lỗi trong hàm của giao diện không được làm dừng vòng nhìn thử. */
function goiAnToan<T>(ham: ((giaTri: T) => void) | undefined, giaTri: T): void {
  try {
    ham?.(giaTri);
  } catch {
    // Bỏ qua.
  }
}

/** Dọn mô hình khỏi bộ nhớ (NFR-03). Dừng nhìn thử liên tục trước. Gọi nhiều lần không sao. */
export function giaiPhongMoHinhNhin(moHinh: MoHinhNhin): void {
  giaiPhongBoPhanLoai(moHinh.boPhanLoai);
}
