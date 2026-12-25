/**
 * Huấn luyện mô hình nghe (UC-N3, P64). Mẫu 1 giây 16 kHz một kênh (P61) qua YAMNet bằng đúng hàm
 * `rutDacTrungAm` cho cả lúc học và lúc nghe thử (BR-N05, quy tắc 4); mẫu đã rút đặc trưng (lần học trước)
 * không chạy lại. Bộ phân loại dùng chung với Đọc, Nhìn (`ml/bo-phan-loai.ts`, P49). Nghe thử một mẫu và
 * nghe thử liên tục bằng micro (UC-N4, BR-N06, P65); khuôn module, xuất/nhập ở 2F.5.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { nhuongLuot } from '../../chung/chay-nen.js';
import type { TienTrien } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../chung/loi.js';
import { taoNgauNhien } from '../../chung/ngau-nhien.js';
import type { TenBackend } from '../../ml/backend.js';
import {
  duDoanBoPhanLoai,
  giaiPhongBoPhanLoai,
  huanLuyenBoPhanLoai,
  type BoPhanLoai,
  type ThamSoBoPhanLoai,
} from '../../ml/bo-phan-loai.js';
import { rutDacTrungAm } from '../../ml/dac-trung-am.js';
import type { DoanAm } from './cat-mau.js';
import { kiemTraDuLieuNghe, type DuLieuNghe } from './du-lieu.js';
import { moNgheLienTuc, type MoiTruongAm } from './thu-am.js';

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

export interface KetQuaNgheThu {
  /** % từng lớp, cùng thứ tự `MoHinhNghe.tenLop`, cộng lại bằng 100. */
  readonly phanTram: readonly number[];
  readonly lopDungDau: number;
  readonly tenLopDungDau: string;
  /** Ngưỡng tin cậy đã dùng, từ 0 tới 1 (BR-N06). */
  readonly nguongTinCay: number;
  /** % lớp đứng đầu đạt ngưỡng: chỉ khi đó giao diện báo "Máy nghe thấy …"; chưa đạt thì "Máy chưa chắc chắn". */
  readonly vuotNguong: boolean;
}

/** BR-N06: ngưỡng tin cậy học sinh chỉnh được, từ 0 tới 1. */
function kiemNguong(nguong: number): void {
  if (!Number.isFinite(nguong) || nguong < 0 || nguong > 1) {
    throw new LoiHuanLuyenMay({ ma: 'BR-N06', thongBao: 'Ngưỡng tin cậy phải từ 0% tới 100%.' });
  }
}

/**
 * UC-N4: nghe thử một mẫu 1 giây 16 kHz (ghi bằng `ghiMauAm`, cắt từ file, hay cửa sổ của nghe liên tục), qua
 * đúng tiền xử lý và YAMNet như lúc học (`rutDacTrungAm`). Trả % từng lớp và cho biết lớp đứng đầu có đạt
 * ngưỡng tin cậy không (BR-N06, mặc định 80%). Mẫu sai cỡ ném `BR-N04`; mô hình đã giải phóng ném `NOI-BO`.
 */
export async function ngheThu(
  moHinh: MoHinhNghe,
  mau: DoanAm,
  nguongTinCay: number = CAU_HINH.nghe.nguongTinCay,
): Promise<KetQuaNgheThu> {
  kiemNguong(nguongTinCay);
  const [dacTrung = new Float32Array()] = await rutDacTrungAm([mau]);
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

export interface TuyChonNgheThuLienTuc {
  readonly khiCoKetQua: (ketQua: KetQuaNgheThu) => void;
  /**
   * Lỗi làm vòng dừng hẳn (micro không gửi tiếng nữa, mô hình đã giải phóng, backend hỏng hết…). Micro đã
   * được đóng trước khi gọi. Luôn gọi sau khi `batDauNgheThu` đã trả, không gọi sau `dung()`.
   */
  readonly khiLoi?: (loi: LoiHuanLuyenMay) => void;
  readonly nguongTinCay?: number;
  /** Bấm Dừng lúc đang mở micro (mở có thể mất vài giây). Sau khi đã mở thì dùng `dung()`. */
  readonly tinHieuDung?: AbortSignal;
  readonly moiTruong?: MoiTruongAm;
  /** Cho test: chờ bao nhiêu mili giây, đồng hồ. Mặc định `setTimeout`, `performance.now`. */
  readonly cho?: (ms: number) => Promise<void>;
  readonly bayGio?: () => number;
}

export interface NgheThuLienTuc {
  /** Dừng vòng và đóng micro; lời hứa xong khi lượt đang chạy đã trả (lúc đó mới giải phóng mô hình được). */
  dung(): Promise<void>;
}

const choMacDinh = (ms: number): Promise<void> => new Promise((xong) => setTimeout(xong, ms));

/** Lỗi trong hàm của giao diện không được làm dừng vòng nghe thử. */
function goiAnToan<T>(ham: ((giaTri: T) => void) | undefined, giaTri: T): void {
  try {
    ham?.(giaTri);
  } catch {
    // Bỏ qua.
  }
}

/**
 * UC-N4, bước 7: nghe thử liên tục bằng micro. Web đưa luồng micro (thư viện không xin quyền, P61). Mỗi
 * `buocNgheThuMs` lấy 1 giây tiếng gần nhất và nghe thử; không bao giờ hai lượt chồng nhau, máy yếu chạy chậm
 * thì tự thưa ra; không có tiếng mới thì không nghe lại. Micro chưa gửi đủ 1 giây sau 1 giây cộng
 * `choMicroToiDaMs`, hay đang nghe mà ngừng gửi tiếng quá `choMicroToiDaMs`, thì dừng và báo `UC-N2`. Bộ
 * nhớ cố định, số tensor không tăng dù chạy lâu. Lỗi lúc mở micro ném ra luôn (`UC-N2`, `DA-DUNG`).
 */
export async function batDauNgheThu(
  moHinh: MoHinhNghe,
  luong: MediaStream,
  tuyChon: TuyChonNgheThuLienTuc,
): Promise<NgheThuLienTuc> {
  const { khiCoKetQua, khiLoi, tinHieuDung, moiTruong, cho = choMacDinh, bayGio = () => performance.now() } = tuyChon;
  const nguong = tuyChon.nguongTinCay ?? CAU_HINH.nghe.nguongTinCay;
  kiemNguong(nguong);
  const { buocNgheThuMs, choMicroToiDaMs, doDaiMauGiay } = CAU_HINH.nghe;
  const nghe = await moNgheLienTuc(luong, {
    ...(tinHieuDung === undefined ? {} : { tinHieuDung }),
    ...(moiTruong === undefined ? {} : { moiTruong }),
  });
  let dangChay = true;
  const baoLoi = (loi: LoiHuanLuyenMay): void => {
    // Đã bấm dừng thì lỗi của lượt dở (mô hình vừa giải phóng…) không còn ý nghĩa.
    if (!dangChay) return;
    dangChay = false;
    goiAnToan(khiLoi, loi);
  };

  const vong = (async () => {
    // Nhả một nhịp trước lượt đầu, để `khiLoi` không bao giờ chạy trước khi hàm này trả tay cầm.
    await Promise.resolve();
    let soDiemTruoc = 0;
    let lanCoTiengCuoi = bayGio();
    let soDiemLanNgheCuoi = 0;
    try {
      while (dangChay) {
        const dau = bayGio();
        const soDiem = nghe.soDiemDaNhan();
        if (soDiem !== soDiemTruoc) {
          soDiemTruoc = soDiem;
          lanCoTiengCuoi = dau;
        } else if (dau - lanCoTiengCuoi > (soDiem === 0 ? doDaiMauGiay * 1000 : 0) + choMicroToiDaMs) {
          await nghe.dong();
          baoLoi(
            new LoiHuanLuyenMay({
              ma: 'UC-N2',
              thongBao: 'Micro không gửi tiếng về nữa. Kiểm tra micro còn cắm và không bị tắt tiếng, rồi bật nghe thử lại.',
            }),
          );
          return;
        }
        const cuaSo = soDiem === soDiemLanNgheCuoi ? null : nghe.layCuaSo();
        if (cuaSo !== null) {
          soDiemLanNgheCuoi = soDiem;
          let ketQua: KetQuaNgheThu;
          try {
            ketQua = await ngheThu(moHinh, cuaSo, nguong);
          } catch (loi) {
            await nghe.dong();
            baoLoi(loi instanceof LoiHuanLuyenMay ? loi : new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Nghe thử gặp lỗi lạ.' }));
            return;
          }
          if (dangChay) goiAnToan(khiCoKetQua, ketQua);
        }
        if (dangChay) await cho(Math.max(0, buocNgheThuMs - (bayGio() - dau)));
      }
    } finally {
      await nghe.dong();
    }
  })();

  return {
    dung: () => {
      dangChay = false;
      return vong;
    },
  };
}

/** Dọn mô hình khỏi bộ nhớ (NFR-03). Dừng nghe thử liên tục trước. Gọi nhiều lần không sao. */
export function giaiPhongMoHinhNghe(moHinh: MoHinhNghe): void {
  giaiPhongBoPhanLoai(moHinh.boPhanLoai);
}
