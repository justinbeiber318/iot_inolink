/**
 * Huấn luyện mô hình đọc (UC-V3) và đọc thử câu mới (UC-V4, BR-V06): % từng lớp và tối đa 3 từ
 * máy dựa vào nhiều nhất (V.1 bước 4). Từ điển và dãy số dùng đúng hàm của lúc học (BR-V04).
 * Khuôn module và xuất/nhập ở 2C.5.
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
import { kiemTraDuLieuDoc, loiCau, type DuLieuDoc } from './du-lieu.js';
import { cauThanhDaySo, lapTuDien, type TuDien } from './tu-dien.js';

export interface MoHinhDoc {
  /** Tên lớp theo thứ tự lúc học; `phanTram[i]` ứng với `tenLop[i]`. */
  readonly tenLop: readonly string[];
  readonly tuDien: TuDien;
  readonly boPhanLoai: BoPhanLoai;
  readonly backend: TenBackend;
  /** Độ mất mát trung bình từng epoch, để vẽ đường học. */
  readonly matMat: readonly number[];
  /** Tỉ lệ câu mẫu máy đọc đúng sau khi học, từ 0 tới 1. */
  readonly doChinhXac: number;
}

export interface TuyChonHuanLuyenDoc {
  /** Hạt giống của bài (lưu cùng bài), để học lại ra đúng mô hình cũ (quy tắc 3). */
  readonly hatGiong: number;
  readonly tinHieuDung?: AbortSignal;
  readonly khiTienTrien?: (tienTrien: TienTrien) => void;
  readonly khiChuyenBackend?: (tu: TenBackend, sang: TenBackend) => void;
  readonly thamSo?: Partial<ThamSoBoPhanLoai>;
}

/**
 * UC-V3: kiểm dữ liệu (UC-K1; còn lỗi thì ném lỗi đầu tiên), lập từ điển từ mọi câu mẫu, biến
 * câu thành dãy số rồi học bộ phân loại. Bấm Dừng thì ném `DA-DUNG`, không trả mô hình nào.
 */
export async function huanLuyenDoc(duLieu: DuLieuDoc, tuyChon: TuyChonHuanLuyenDoc): Promise<MoHinhDoc> {
  const loi = kiemTraDuLieuDoc(duLieu)[0];
  if (loi !== undefined) throw new LoiHuanLuyenMay(loi);

  const tuDien = lapTuDien(duLieu.flatMap((lop) => lop.cau));
  const vecto: Float32Array[] = [];
  const nhan: number[] = [];
  duLieu.forEach((lop, i) => {
    for (const cau of lop.cau) {
      vecto.push(cauThanhDaySo(cau, tuDien).vecto);
      nhan.push(i);
    }
  });

  const { hatGiong, tinHieuDung, khiTienTrien, khiChuyenBackend, thamSo } = tuyChon;
  const kq = await huanLuyenBoPhanLoai(
    { vecto, nhan, soLop: duLieu.length },
    {
      taoNgauNhien: () => taoNgauNhien(hatGiong),
      nhuongLuot,
      ...(tinHieuDung === undefined ? {} : { tinHieuDung }),
      ...(khiTienTrien === undefined ? {} : { khiTienTrien }),
      ...(khiChuyenBackend === undefined ? {} : { khiChuyenBackend }),
      ...(thamSo === undefined ? {} : { thamSo }),
    },
  );
  return Object.freeze({
    tenLop: Object.freeze(duLieu.map((lop) => lop.ten)),
    tuDien,
    boPhanLoai: kq.boPhanLoai,
    backend: kq.backend,
    matMat: Object.freeze([...kq.matMat]),
    doChinhXac: kq.doChinhXac,
  });
}

export interface TuDuaVao {
  /** Một tiếng hoặc cặp hai tiếng trong từ điển, dạng đã chuẩn hóa. */
  readonly tu: string;
  /** % của lớp đứng đầu giảm bao nhiêu điểm khi bỏ từ này khỏi câu; luôn lớn hơn 0. */
  readonly giamPhanTram: number;
}

export type KetQuaDocThu =
  | {
      readonly loai: 'doc-duoc';
      /** % từng lớp, cùng thứ tự `MoHinhDoc.tenLop`, cộng lại bằng 100. */
      readonly phanTram: readonly number[];
      readonly lopDungDau: number;
      readonly tenLopDungDau: string;
      /** Tối đa `CAU_HINH.doc.soTuDuaVao` từ, giảm nhiều nhất trước. */
      readonly tuDuaVao: readonly TuDuaVao[];
    }
  /** BR-V06, luồng 4a: câu không có mục nào trong từ điển, không đoán bừa. */
  | { readonly loai: 'chua-gap'; readonly thongBao: string };

const viTriLonNhat = (p: Float32Array): number => p.reduce((tot, x, i) => (x > (p[tot] ?? -Infinity) ? i : tot), 0);

/**
 * UC-V4: đọc một câu mới. Từ máy dựa vào: lần lượt bỏ từng mục có trong câu, xem % lớp đứng đầu
 * giảm bao nhiêu, lấy tối đa 3 mục giảm nhiều nhất (chỉ mục làm giảm). Câu gốc và mọi bản bỏ một
 * mục được dự đoán chung một lần. Câu sai độ dài ném `BR-V03`; mô hình đã giải phóng ném `NOI-BO`.
 */
export async function docThu(moHinh: MoHinhDoc, cau: string): Promise<KetQuaDocThu> {
  const loi = loiCau(cau.normalize('NFC').trim());
  if (loi !== null) throw new LoiHuanLuyenMay({ ma: 'BR-V03', thongBao: loi.charAt(0).toUpperCase() + loi.slice(1) });

  const { vecto, cacMuc } = cauThanhDaySo(cau, moHinh.tuDien);
  if (cacMuc.length === 0) return { loai: 'chua-gap', thongBao: 'Máy chưa gặp từ nào trong câu này.' };

  const bienThe = cacMuc.map((i) => {
    const v = vecto.slice();
    v[i] = 0;
    return v;
  });
  const [goc = new Float32Array(), ...boMotMuc] = await duDoanBoPhanLoai(moHinh.boPhanLoai, [vecto, ...bienThe]);
  const dau = viTriLonNhat(goc);
  const pDau = goc[dau] ?? 0;
  const tuDuaVao = cacMuc
    .map((i, k) => ({ tu: moHinh.tuDien.muc[i] ?? '', giamPhanTram: (pDau - (boMotMuc[k]?.[dau] ?? 0)) * 100 }))
    .filter((t) => t.giamPhanTram > 0)
    // Bằng nhau thì giữ thứ tự trong từ điển (sort ổn định), để mọi máy ra cùng danh sách.
    .sort((a, b) => b.giamPhanTram - a.giamPhanTram)
    .slice(0, CAU_HINH.doc.soTuDuaVao);

  return {
    loai: 'doc-duoc',
    phanTram: [...goc].map((p) => p * 100),
    lopDungDau: dau,
    tenLopDungDau: moHinh.tenLop[dau] ?? '',
    tuDuaVao,
  };
}

/** Dọn mô hình khỏi bộ nhớ (NFR-03). Gọi nhiều lần không sao. */
export function giaiPhongMoHinhDoc(moHinh: MoHinhDoc): void {
  giaiPhongBoPhanLoai(moHinh.boPhanLoai);
}
