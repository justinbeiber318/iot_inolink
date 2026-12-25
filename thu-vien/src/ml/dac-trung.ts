/**
 * Ảnh thành dãy số đặc trưng bằng MobileNet v2 (P18, P53), dùng chung cho Nhìn và Chia nhóm ảnh.
 *
 * - Một hàm tiền xử lý duy nhất cho huấn luyện và nhìn thử (BR-H03, quy tắc 4): ảnh 224×224 RGB 0–255
 *   (ra từ `chung/nhan-anh.ts`) chia 255 thành 0–1 như MobileNet cần (P36).
 * - Mỗi ảnh rút một lần (quy tắc 4): số đã rút được nhớ theo chính mảng điểm ảnh, lần sau lấy lại, không
 *   chạy MobileNet ở mỗi epoch hay mỗi lần chia nhóm. Đặt lại lớp ML (Kết thúc) thì quên hết, vì đặc trưng
 *   suy ra từ ảnh của học sinh.
 * - Chạy theo lô 4 ảnh, nhả luồng giữa các lô (NFR-04). Backend hỏng giữa chừng thì rút lại từ đầu trên
 *   backend sau; kết quả chỉ được nhớ khi cả lượt xong.
 *
 * File này không import `chung/` ngoài ba file lá (P25), nên nhận ảnh theo hình dạng `{ diem }`.
 */
import * as tf from '@tensorflow/tfjs';
import { CAU_HINH } from '../chung/cau-hinh.js';
import { nemLoiNeuDaDung, type TienTrien } from '../chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../chung/loi.js';
import {
  baoAnToan,
  chayCoDuPhong,
  khiDatLaiLopMl,
  loiDaDatLai,
  nhuongAnToan,
  theHeLopMl,
  type TuyChonChay,
} from './backend.js';
import { CAC_MO_HINH_NEN, layMoHinhNen, type MaMoHinhNen } from './mo-hinh-nen.js';

/** Mã mô hình nền của ảnh, ghi vào `baseModel` của file .hlm (P18). */
export const MO_HINH_NEN_ANH = 'mobilenet-v2-1.0-224';
/** Số con số đặc trưng mỗi ảnh. */
export const SO_DAC_TRUNG_ANH = CAC_MO_HINH_NEN[MO_HINH_NEN_ANH].soDacTrung;

/**
 * Ảnh đã cắt về 224×224: 224 × 224 × 3 số 0–255 (đỏ, lục, lam), như `AnhVuong` của `chung/nhan-anh.ts`.
 * Đặc trưng được nhớ theo chính mảng `diem`: đã đưa vào thì không sửa mảng tại chỗ (lật, xoay ảnh thì
 * tạo mảng mới), nếu không sẽ nhận lại số của ảnh cũ.
 */
export interface AnhDauVao {
  readonly diem: Uint8Array;
}

export interface TuyChonRutDacTrung extends TuyChonChay {
  /** Báo sau mỗi lô: `buoc` là số ảnh đã xong trên `tongBuoc` ảnh. */
  readonly khiTienTrien?: (p: TienTrien) => void;
  /** Nhả luồng cho trang vẽ lại sau mỗi lô (`nhuongLuot` của `chung/chay-nen.ts`, NFR-04). */
  readonly nhuongLuot?: () => Promise<void>;
}

const CANH = CAU_HINH.nhin.canhAnh;
const SO_DIEM = CANH * CANH * 3;

let daRut = new WeakMap<Uint8Array, Float32Array>();
khiDatLaiLopMl(() => {
  daRut = new WeakMap();
});

/**
 * Rút đặc trưng cho từng ảnh, trả mảng cùng thứ tự, mỗi phần tử 1.280 số (bản sao, sửa thoải mái).
 * Ảnh đã rút rồi thì không chạy lại. Lỗi: `BR-H03` (ảnh chưa cắt về 224×224, kèm số thứ tự),
 * `DA-DUNG` (bấm Dừng, Kết thúc), lỗi nạp mô hình nền (`NFR-11`, `NFR-08`) và lỗi backend (`NFR-02`, `NFR-05`).
 */
export async function rutDacTrungAnh(
  anh: readonly AnhDauVao[],
  tuyChon: TuyChonRutDacTrung = {},
): Promise<Float32Array[]> {
  for (const [i, a] of anh.entries()) {
    if (!(a.diem instanceof Uint8Array) || a.diem.length !== SO_DIEM) {
      throw new LoiHuanLuyenMay({
        ma: 'BR-H03',
        thongBao: `Ảnh thứ ${i + 1} chưa được cắt về ${CANH}×${CANH}.`,
        viTri: { mau: i },
      });
    }
  }
  return rutCoNho(
    anh.map((a) => a.diem),
    {
      boNho: () => daRut,
      maMoHinh: MO_HINH_NEN_ANH,
      soDacTrung: SO_DAC_TRUNG_ANH,
      lo: CAU_HINH.nhin.loRutDacTrung,
      moTa: 'Đang rút đặc trưng ảnh',
      chayLo: chayMotLo,
    },
    tuyChon,
  );
}

/** Cách rút đặc trưng của một loại dữ liệu, cho `rutCoNho`. */
export interface CachRut<K extends object> {
  /** Bộ nhớ hiện tại (đổi sang bộ mới khi đặt lại lớp ML). */
  readonly boNho: () => WeakMap<K, Float32Array>;
  readonly maMoHinh: MaMoHinhNen;
  readonly soDacTrung: number;
  /** Số mẫu mỗi lô; báo tiến độ và nhả luồng sau mỗi lô. */
  readonly lo: number;
  readonly moTa: string;
  /** Chạy một lô, trả số nối liền (`soDacTrung` số mỗi mẫu). Ra sai thì ném lỗi thường (coi backend hỏng). */
  readonly chayLo: (moHinh: tf.GraphModel, phan: readonly K[]) => Promise<Float32Array>;
}

/**
 * Chỉ cho các file khác trong `ml/`: vòng rút đặc trưng chung của ảnh và âm (P53, P64). Đầu vào đã kiểm
 * trước. Mẫu đã rút thì lấy lại, mẫu trùng chỉ chạy một lần; chạy theo lô trong `chayCoDuPhong`, kiểm Dừng
 * và Kết thúc trước mỗi lô; chỉ nhớ khi cả lượt xong và lớp ML chưa bị đặt lại. Trả bản sao.
 */
export async function rutCoNho<K extends object>(
  khoa: readonly K[],
  cach: CachRut<K>,
  tuyChon: TuyChonRutDacTrung,
): Promise<Float32Array[]> {
  const { tinHieuDung, khiTienTrien, nhuongLuot = () => Promise.resolve() } = tuyChon;
  if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
  const boNho = cach.boNho();
  // Mẫu trùng nhau (cùng một mảng đưa hai lần) chỉ chạy một lần.
  const canRut = [...new Set(khoa.filter((k) => !boNho.has(k)))];
  if (canRut.length > 0) {
    const theHeLuc = theHeLopMl();
    const moi = await chayCoDuPhong(async () => {
      const moHinh = await layMoHinhNen(cach.maMoHinh, tinHieuDung === undefined ? {} : { tinHieuDung });
      const ketQua = new Map<K, Float32Array>();
      for (let dau = 0; dau < canRut.length; dau += cach.lo) {
        if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
        if (theHeLopMl() !== theHeLuc) throw loiDaDatLai();
        const phan = canRut.slice(dau, dau + cach.lo);
        const so = await cach.chayLo(moHinh, phan);
        phan.forEach((k, i) => ketQua.set(k, so.slice(i * cach.soDacTrung, (i + 1) * cach.soDacTrung)));
        baoAnToan(khiTienTrien, {
          buoc: khoa.length - canRut.length + dau + phan.length,
          tongBuoc: khoa.length,
          moTa: cach.moTa,
        });
        await nhuongAnToan(nhuongLuot);
      }
      return ketQua;
    }, tuyChon);
    if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
    // Kết thúc giữa chừng: không ghi vào bộ nhớ mới (dữ liệu học sinh phải được quên).
    if (theHeLopMl() !== theHeLuc || cach.boNho() !== boNho) throw loiDaDatLai();
    for (const [k, so] of moi) boNho.set(k, so);
  }
  return khoa.map((k) => (boNho.get(k) as Float32Array).slice());
}

/** Một lô ảnh qua MobileNet. Số không hữu hạn thì ném lỗi thường để `chayCoDuPhong` coi backend là hỏng. */
async function chayMotLo(moHinh: tf.GraphModel, phan: readonly Uint8Array[]): Promise<Float32Array> {
  const ra = tf.tidy(() => {
    const vao = new Float32Array(phan.length * SO_DIEM);
    phan.forEach((d, k) => {
      for (let i = 0; i < SO_DIEM; i++) vao[k * SO_DIEM + i] = d[i]! / 255;
    });
    return moHinh.predict(tf.tensor4d(vao, [phan.length, CANH, CANH, 3])) as tf.Tensor;
  });
  try {
    if (ra.shape[0] !== phan.length || ra.shape[1] !== SO_DAC_TRUNG_ANH) throw new Error('MobileNet ra sai kích thước');
    const so = (await ra.data()) as Float32Array;
    if (!so.every(Number.isFinite)) throw new Error('MobileNet ra số không hợp lệ');
    return so;
  } finally {
    ra.dispose();
  }
}
