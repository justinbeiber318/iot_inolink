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
import { CAC_MO_HINH_NEN, layMoHinhNen } from './mo-hinh-nen.js';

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
  const { tinHieuDung, khiTienTrien, nhuongLuot = () => Promise.resolve() } = tuyChon;
  if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
  const boNho = daRut;
  // Mảng điểm ảnh trùng nhau (cùng một ảnh đưa hai lần) chỉ chạy một lần.
  const canRut = [...new Set(anh.map((a) => a.diem).filter((d) => !boNho.has(d)))];
  if (canRut.length > 0) {
    const theHeLuc = theHeLopMl();
    const moi = await chayCoDuPhong(async () => {
      const moHinh = await layMoHinhNen(MO_HINH_NEN_ANH, tinHieuDung === undefined ? {} : { tinHieuDung });
      const ketQua = new Map<Uint8Array, Float32Array>();
      const lo = CAU_HINH.nhin.loRutDacTrung;
      for (let dau = 0; dau < canRut.length; dau += lo) {
        if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
        if (theHeLopMl() !== theHeLuc) throw loiDaDatLai();
        const phan = canRut.slice(dau, dau + lo);
        const so = await chayMotLo(moHinh, phan);
        phan.forEach((d, k) => ketQua.set(d, so.slice(k * SO_DAC_TRUNG_ANH, (k + 1) * SO_DAC_TRUNG_ANH)));
        baoAnToan(khiTienTrien, {
          buoc: anh.length - canRut.length + dau + phan.length,
          tongBuoc: anh.length,
          moTa: 'Đang rút đặc trưng ảnh',
        });
        await nhuongAnToan(nhuongLuot);
      }
      return ketQua;
    }, tuyChon);
    if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
    // Kết thúc giữa chừng: không ghi vào bộ nhớ mới (dữ liệu học sinh phải được quên).
    if (theHeLopMl() !== theHeLuc || daRut !== boNho) throw loiDaDatLai();
    for (const [d, so] of moi) boNho.set(d, so);
  }
  return anh.map((a) => (boNho.get(a.diem) as Float32Array).slice());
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
