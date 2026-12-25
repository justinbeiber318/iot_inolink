/**
 * Mẫu âm thanh 1 giây thành dãy số đặc trưng bằng YAMNet (UC-N3, BR-N05, P64), dùng cho Nghe.
 *
 * - Một hàm tiền xử lý duy nhất cho huấn luyện và nghe thử (quy tắc 4): `tienXuLyAm` chép mẫu 16 kHz một
 *   kênh, số không hữu hạn thành 0, chặn trong [-1, 1] (như `veMono` của P61) rồi đưa thẳng vào YAMNet.
 * - YAMNet chia 1 giây thành vài khung (16.000 điểm ra 2 khung), mỗi khung 1.024 số nhúng; lấy trung bình các
 *   khung thành 1.024 số mỗi mẫu.
 * - Mỗi mẫu rút một lần (quy tắc 4), nhớ theo chính mảng `diem`; đặt lại lớp ML (Kết thúc) thì quên hết.
 *   Vòng chạy, Dừng, chuyển backend dùng chung với ảnh (`rutCoNho` của `dac-trung.ts`).
 *
 * File này không import `chung/` ngoài ba file lá (P25), nên nhận mẫu theo hình dạng `{ diem }`.
 */
import * as tf from '@tensorflow/tfjs';
import { CAU_HINH } from '../chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../chung/loi.js';
import { khiDatLaiLopMl } from './backend.js';
import { rutCoNho, type TuyChonRutDacTrung } from './dac-trung.js';
import { CAC_MO_HINH_NEN } from './mo-hinh-nen.js';

/** Mã mô hình nền của âm thanh, ghi vào `baseModel` của file .hlm (P18). */
export const MO_HINH_NEN_AM = 'yamnet-v1';
/** Số con số đặc trưng mỗi mẫu. */
export const SO_DAC_TRUNG_AM = CAC_MO_HINH_NEN[MO_HINH_NEN_AM].soDacTrung;

/**
 * Mẫu 1 giây 16 kHz một kênh: 16.000 số thực, như `DoanAm` của `modules/nghe/cat-mau.ts`. Đặc trưng được
 * nhớ theo chính mảng `diem`: đã đưa vào thì không sửa mảng tại chỗ, nếu không sẽ nhận lại số của tiếng cũ.
 */
export interface MauAmDauVao {
  readonly diem: Float32Array;
}

const SO_DIEM = CAU_HINH.nghe.tanSoLayMau * CAU_HINH.nghe.doDaiMauGiay;

let daRut = new WeakMap<Float32Array, Float32Array>();
khiDatLaiLopMl(() => {
  daRut = new WeakMap();
});

/** Tiền xử lý duy nhất trước YAMNet, cho cả học lẫn nghe thử: bản sao, số lạ thành 0, chặn trong [-1, 1]. */
export function tienXuLyAm(diem: Float32Array): Float32Array {
  const ra = new Float32Array(diem.length);
  for (let i = 0; i < diem.length; i++) {
    const x = diem[i]!;
    ra[i] = Number.isFinite(x) ? Math.min(1, Math.max(-1, x)) : 0;
  }
  return ra;
}

/**
 * Rút đặc trưng cho từng mẫu, trả mảng cùng thứ tự, mỗi phần tử 1.024 số (bản sao, sửa thoải mái). Mẫu đã
 * rút rồi thì không chạy lại. Lỗi: `BR-N04` (mẫu không phải 16.000 số thực, kèm số thứ tự), `DA-DUNG` (bấm
 * Dừng, Kết thúc), lỗi nạp mô hình nền (`NFR-11`, `NFR-08`) và lỗi backend (`NFR-02`, `NFR-05`).
 */
export async function rutDacTrungAm(
  mau: readonly MauAmDauVao[],
  tuyChon: TuyChonRutDacTrung = {},
): Promise<Float32Array[]> {
  for (const [i, m] of mau.entries()) {
    if (!(m.diem instanceof Float32Array) || m.diem.length !== SO_DIEM) {
      throw new LoiHuanLuyenMay({
        ma: 'BR-N04',
        thongBao: `Mẫu thứ ${i + 1} không dài đúng 1 giây.`,
        viTri: { mau: i },
      });
    }
  }
  return rutCoNho(
    mau.map((m) => m.diem),
    {
      boNho: () => daRut,
      maMoHinh: MO_HINH_NEN_AM,
      soDacTrung: SO_DAC_TRUNG_AM,
      lo: CAU_HINH.nghe.loRutDacTrung,
      moTa: 'Đang rút đặc trưng âm thanh',
      chayLo: chayMotLo,
    },
    tuyChon,
  );
}

/**
 * Từng mẫu qua YAMNet (mô hình nhận một dãy tiếng, không nhận lô). Ra sai kích thước hay số không hữu hạn
 * thì ném lỗi thường để `chayCoDuPhong` coi backend là hỏng.
 */
async function chayMotLo(moHinh: tf.GraphModel, phan: readonly Float32Array[]): Promise<Float32Array> {
  const ketQua = new Float32Array(phan.length * SO_DAC_TRUNG_AM);
  for (const [k, diem] of phan.entries()) {
    const tb = tf.tidy(() => {
      const ra = moHinh.execute(tf.tensor1d(tienXuLyAm(diem)));
      const nhung = Array.isArray(ra) ? ra[1] : undefined;
      if (nhung === undefined || nhung.rank !== 2 || nhung.shape[0] < 1 || nhung.shape[1] !== SO_DAC_TRUNG_AM) {
        throw new Error('YAMNet ra sai kích thước');
      }
      return nhung.mean(0);
    });
    try {
      const so = (await tb.data()) as Float32Array;
      if (!so.every(Number.isFinite)) throw new Error('YAMNet ra số không hợp lệ');
      ketQua.set(so, k * SO_DAC_TRUNG_AM);
    } finally {
      tb.dispose();
    }
  }
  return ketQua;
}
