/**
 * Kết quả sau khi huấn luyện cây (UC-D3 bước 5): độ chính xác trên phần dữ liệu đã giấu, bảng đúng/sai
 * từng dòng kiểm tra và bảng nhầm lẫn, mức độ quan trọng của từng cột. Hàm TypeScript thuần (P38).
 */
import { duDoanCay, gini, type CayQuyetDinh, type KetQuaCay, type NutCay } from './cay-quyet-dinh.js';
import type { BangDuDoan } from './kiem-tra-bang.js';

export interface DongDanhGia {
  /** Số dòng trong file, để giao diện chỉ đúng dòng học sinh thấy. */
  readonly soDongTrongFile: number;
  readonly that: string;
  readonly doan: string;
  readonly dung: boolean;
}

export interface MucQuanTrong {
  readonly cot: string;
  /** Từ 0 tới 1; các cột cộng lại bằng 1, trừ khi cây chỉ có một lá (khi đó đều là 0). */
  readonly giaTri: number;
}

export interface KetQuaDanhGia {
  readonly soDongKiemTra: number;
  readonly soDung: number;
  /** Số đúng chia số dòng kiểm tra, từ 0 tới 1; null khi không có dòng nào để kiểm tra. */
  readonly doChinhXac: number | null;
  /** Thứ tự lớp của hàng và cột trong bảng nhầm lẫn. */
  readonly lop: readonly string[];
  /** maTranNham[thật][đoán] là số dòng kiểm tra có kết quả thật và máy đoán như vậy. */
  readonly maTranNham: readonly (readonly number[])[];
  readonly dong: readonly DongDanhGia[];
  /** Theo thứ tự cột đầu vào. */
  readonly doQuanTrong: readonly MucQuanTrong[];
}

/**
 * Độ quan trọng từng đặc trưng như `feature_importances_` của scikit-learn: cộng mức Gini giảm có trọng số
 * ở mọi nút chia theo đặc trưng đó, rồi chia cho tổng.
 */
export function doQuanTrongDacTrung(goc: NutCay, soDacTrung: number): number[] {
  const ra = new Array<number>(soDacTrung).fill(0);
  const tong = (nut: NutCay) => nut.soMau.reduce((a, b) => a + b, 0);
  const doLan = (nut: NutCay) => tong(nut) * gini(nut.soMau, tong(nut));
  const di = (nut: NutCay): void => {
    if (nut.loai === 'la') return;
    ra[nut.dacTrung] = (ra[nut.dacTrung] ?? 0) + (doLan(nut) - doLan(nut.trai) - doLan(nut.phai));
    di(nut.trai);
    di(nut.phai);
  };
  di(goc);
  const nGoc = tong(goc);
  const chia = ra.map((v) => v / nGoc);
  const tongCong = chia.reduce((a, b) => a + b, 0);
  return tongCong > 0 ? chia.map((v) => v / tongCong) : chia;
}

/** Độ quan trọng gộp về cột đầu vào: cột chữ cộng các cột one-hot của nó. */
export function doQuanTrongCot(cay: CayQuyetDinh): MucQuanTrong[] {
  const soDacTrung = cay.cotVao.reduce((n, c) => n + (c.kieu === 'so' ? 1 : c.giaTri.length), 0);
  const dacTrung = doQuanTrongDacTrung(cay.goc, soDacTrung);
  let viTri = 0;
  return cay.cotVao.map((c) => {
    const rong = c.kieu === 'so' ? 1 : c.giaTri.length;
    const giaTri = dacTrung.slice(viTri, viTri + rong).reduce((a, b) => a + b, 0);
    viTri += rong;
    return { cot: c.ten, giaTri };
  });
}

/** Đánh giá cây trên các dòng đã giấu khi huấn luyện (BR-D05). */
export function danhGiaCay(bang: BangDuDoan, ketQua: KetQuaCay): KetQuaDanhGia {
  const { cay, kiemTra } = ketQua;
  const lop = cay.lop;
  const maTranNham = lop.map(() => new Array<number>(lop.length).fill(0));
  const dong = kiemTra.map((i): DongDanhGia => {
    const that = bang.y[i] ?? '';
    const { lop: doan } = duDoanCay(cay, bang.x[i] ?? []);
    const hang = maTranNham[lop.indexOf(that)];
    const cot = lop.indexOf(doan);
    if (hang !== undefined && cot >= 0) hang[cot] = (hang[cot] ?? 0) + 1;
    return { soDongTrongFile: bang.soDongTrongFile[i] ?? 0, that, doan, dung: that === doan };
  });
  const soDung = dong.filter((d) => d.dung).length;
  return {
    soDongKiemTra: dong.length,
    soDung,
    doChinhXac: dong.length > 0 ? soDung / dong.length : null,
    lop,
    maTranNham,
    dong,
    doQuanTrong: doQuanTrongCot(cay),
  };
}
