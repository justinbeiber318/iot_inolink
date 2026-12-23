/**
 * Dạy máy dự đoán theo khuôn module chung (QUYET-DINH mục 3, P41). Mô hình là cây quyết định kèm tên và
 * kiểu từng cột đầu vào (BR-D06), các lớp, độ sâu, hạt giống chia 80/20 (BR-D05) và kết quả kiểm tra
 * dạng tổng (không có kết quả từng dòng, vì đó là dữ liệu học sinh). Khi mở gói, `model/` là không đáng
 * tin: giới hạn cỡ, Zod chặt, kiểm từng nút cây có giới hạn độ sâu, số mẫu khớp nhau (quy tắc 1.5).
 */
import { z } from 'zod';
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { nhuongLuot } from '../../chung/chay-nen.js';
import type { Bang, GiaTriO } from '../../chung/doc-bang.js';
import { ketQuaKiemTra, nemLoiNeuDaDung, type GoiMoHinh, type KetQuaKiemTra, type ModuleChucNang } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import { huanLuyenCayTungPhan, maHoaCot, type CayQuyetDinh, type DuDoanCay, type NutCay } from './cay-quyet-dinh.js';
import { danhGiaCay, doQuanTrongCot, type KetQuaDanhGia } from './danh-gia.js';
import { duDoanNgayMoi } from './du-doan-moi.js';
import { chuanBiBangDuDoan, type CotDauVao, type LuaChonCot } from './kiem-tra-bang.js';

const SO = CAU_HINH.duDoan;
const TEN_TEP = 'du-doan.json';
const PHIEN_BAN_GOI = 1;
const HAT_GIONG_TOI_DA = 0xffffffff;

export interface DuLieuDuDoan {
  readonly bang: Bang;
  readonly chon: LuaChonCot;
  /** Hạt giống chia 80/20, lưu cùng dự án (BR-D05). Số nguyên 0 tới 2^32 − 1. */
  readonly hatGiong: number;
  /** Mặc định 3, tối đa 4 (BR-D04). */
  readonly doSau?: number;
}

export interface MoHinhDuDoan {
  readonly cay: CayQuyetDinh;
  readonly hatGiong: number;
  /** Mở từ file thì `dong` rỗng: file không mang kết quả từng dòng. */
  readonly danhGia: KetQuaDanhGia;
}

export interface KetQuaDuDoanMoi {
  readonly ketQua: KetQuaKiemTra;
  readonly duDoan: DuDoanCay | null;
}

/** Lỗi độ sâu và hạt giống; lỗi bảng do `chuanBiBangDuDoan` báo. */
function loiThamSo(duLieu: DuLieuDuDoan): LoiDuLieu[] {
  const loi: LoiDuLieu[] = [];
  const doSau = duLieu.doSau ?? SO.doSauMacDinh;
  if (!Number.isInteger(doSau) || doSau < 1 || doSau > SO.doSauToiDa) {
    loi.push({ ma: 'BR-D04', thongBao: `Độ sâu cây phải là số nguyên từ 1 đến ${SO.doSauToiDa}.` });
  }
  if (!Number.isInteger(duLieu.hatGiong) || duLieu.hatGiong < 0 || duLieu.hatGiong > HAT_GIONG_TOI_DA) {
    loi.push({ ma: 'BR-D05', thongBao: 'Hạt giống chia dữ liệu phải là số nguyên không âm.' });
  }
  return loi;
}

function cacLoi(duLieu: DuLieuDuDoan): LoiDuLieu[] {
  return [...chuanBiBangDuDoan(duLieu.bang, duLieu.chon).ketQua.loi, ...loiThamSo(duLieu)];
}

// ---------- Mở gói ----------

const chu = z.string().min(1).max(1000);
const khongTrung = (ds: readonly string[]) => new Set(ds).size === ds.length;
const schemaCot = z.discriminatedUnion('kieu', [
  z.strictObject({ ten: chu, kieu: z.literal('so') }),
  z.strictObject({ ten: chu, kieu: z.literal('chu'), giaTri: z.array(chu).min(1).max(SO.soGiaTriChuToiDa).refine(khongTrung) }),
]);
const soDem = z.number().int().min(0).max(CAU_HINH.bang.soDongToiDa);
const schemaGoi = z.strictObject({
  phienBan: z.literal(PHIEN_BAN_GOI),
  hatGiong: z.number().int().min(0).max(HAT_GIONG_TOI_DA),
  doSau: z.number().int().min(1).max(SO.doSauToiDa),
  cotVao: z
    .array(schemaCot)
    .min(1)
    .max(CAU_HINH.bang.soCotToiDa)
    .refine((ds) => khongTrung(ds.map((c) => c.ten))),
  lop: z.array(chu).min(2).max(SO.soLopToiDa).refine(khongTrung),
  // Cây kiểm riêng bằng `docNut`: đệ quy có giới hạn độ sâu.
  goc: z.unknown(),
  danhGia: z.strictObject({ soDongKiemTra: soDem, soDung: soDem, maTranNham: z.array(z.array(soDem)) }),
});
const schemaLa = z.strictObject({ loai: z.literal('la'), soMau: z.array(soDem) });
const schemaChia = z.strictObject({
  loai: z.literal('chia'),
  soMau: z.array(soDem),
  dacTrung: z.number().int().min(0),
  nguong: z.number(),
  trai: z.unknown(),
  phai: z.unknown(),
});

const loiGoi = () => new LoiHuanLuyenMay({ ma: 'BR-X06', thongBao: 'File này không có mô hình Dự đoán hợp lệ.' });

/**
 * Một nút và cây con. Ném `loiGoi` khi sai. Nút chia ở tầng `doSau` bị từ chối trước khi đọc con, nên
 * file lồng nghìn tầng không làm tràn ngăn xếp.
 */
function docNut(tho: unknown, tang: number, doSau: number, soLop: number, soDacTrung: number): NutCay {
  const la = schemaLa.safeParse(tho);
  if (la.success) {
    if (la.data.soMau.length !== soLop || la.data.soMau.every((c) => c === 0)) throw loiGoi();
    return la.data;
  }
  const chia = schemaChia.safeParse(tho);
  if (!chia.success || tang === doSau) throw loiGoi();
  const { soMau, dacTrung, nguong } = chia.data;
  // z.number() của Zod 4 đã từ chối vô cực (1e400 trong JSON) và NaN.
  if (soMau.length !== soLop || dacTrung >= soDacTrung) throw loiGoi();
  const trai = docNut(chia.data.trai, tang + 1, doSau, soLop, soDacTrung);
  const phai = docNut(chia.data.phai, tang + 1, doSau, soLop, soDacTrung);
  if (soMau.some((c, k) => c !== (trai.soMau[k] ?? 0) + (phai.soMau[k] ?? 0))) throw loiGoi();
  return { loai: 'chia', soMau, dacTrung, nguong, trai, phai };
}

function moGoi(goi: GoiMoHinh): MoHinhDuDoan {
  const tep = goi.tep[TEN_TEP];
  if (tep === undefined || tep.length > SO.moHinhToiDa) throw loiGoi();
  let tho: unknown;
  try {
    tho = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(tep));
  } catch {
    throw loiGoi();
  }
  const doc = schemaGoi.safeParse(tho);
  if (!doc.success) throw loiGoi();
  const { hatGiong, doSau, lop, danhGia } = doc.data;
  const cotVao: CotDauVao[] = doc.data.cotVao;
  const dacTrung = maHoaCot(cotVao);
  const goc = docNut(doc.data.goc, 0, doSau, lop.length, dacTrung.length);

  const { soDongKiemTra, soDung, maTranNham } = danhGia;
  const tong = maTranNham.flat().reduce((a, b) => a + b, 0);
  const duongCheo = maTranNham.reduce((s, hang, i) => s + (hang[i] ?? 0), 0);
  if (maTranNham.length !== lop.length || maTranNham.some((h) => h.length !== lop.length) || tong !== soDongKiemTra || duongCheo !== soDung) {
    throw loiGoi();
  }
  const cay: CayQuyetDinh = { cotVao, dacTrung, lop, doSau, goc };
  return {
    cay,
    hatGiong,
    danhGia: {
      soDongKiemTra,
      soDung,
      doChinhXac: soDongKiemTra > 0 ? soDung / soDongKiemTra : null,
      lop,
      maTranNham,
      dong: [],
      doQuanTrong: doQuanTrongCot(cay),
    },
  };
}

export const moduleDuDoan: ModuleChucNang<DuLieuDuDoan, MoHinhDuDoan, readonly GiaTriO[], KetQuaDuDoanMoi> = {
  id: 'du-doan',

  kiemTraDuLieu(duLieu) {
    return ketQuaKiemTra(cacLoi(duLieu));
  },

  async huanLuyen(duLieu, khiCoTienTrien, tinHieuDung) {
    nemLoiNeuDaDung(tinHieuDung);
    // Chuẩn bị bảng 5000 × 50 mất vài trăm ms: chỉ chạy một lần, xong thì nhả luồng và kiểm nút Dừng.
    const { ketQua: kiemBang, bang } = chuanBiBangDuDoan(duLieu.bang, duLieu.chon);
    const loi = [...kiemBang.loi, ...loiThamSo(duLieu)][0];
    if (loi) throw new LoiHuanLuyenMay(loi);
    if (bang === null) throw new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Không chuẩn bị được bảng.' });
    await nhuongLuot();
    nemLoiNeuDaDung(tinHieuDung);
    let tongBuoc = 1;
    const ketQua = await huanLuyenCayTungPhan(
      bang,
      { hatGiong: duLieu.hatGiong, ...(duLieu.doSau === undefined ? {} : { doSau: duLieu.doSau }) },
      {
        tinHieuDung,
        khiXongNut: (soNutXong, soNutToiDa) => {
          tongBuoc = soNutToiDa;
          khiCoTienTrien({ buoc: soNutXong, tongBuoc, moTa: 'Đang xây cây quyết định' });
        },
      },
    );
    khiCoTienTrien({ buoc: tongBuoc, tongBuoc, moTa: 'Đã xây xong cây' });
    return { cay: ketQua.cay, hatGiong: duLieu.hatGiong, danhGia: danhGiaCay(bang, ketQua) };
  },

  duDoan(moHinh, dong) {
    try {
      return Promise.resolve(duDoanNgayMoi(moHinh.cay, dong));
    } catch (loi) {
      return Promise.reject(loi as Error);
    }
  },

  dongGoiMoHinh(moHinh) {
    const { cay, danhGia } = moHinh;
    const noiDung = {
      phienBan: PHIEN_BAN_GOI,
      hatGiong: moHinh.hatGiong,
      doSau: cay.doSau,
      cotVao: cay.cotVao,
      lop: cay.lop,
      goc: cay.goc,
      danhGia: { soDongKiemTra: danhGia.soDongKiemTra, soDung: danhGia.soDung, maTranNham: danhGia.maTranNham },
    };
    return Promise.resolve({
      tep: { [TEN_TEP]: new TextEncoder().encode(JSON.stringify(noiDung)) },
      tenLop: [...cay.lop],
      moHinhNen: null,
    });
  },

  moGoiMoHinh(goi) {
    try {
      return Promise.resolve(moGoi(goi));
    } catch (loi) {
      return Promise.reject(loi as Error);
    }
  },

  giaiPhong() {
    // Cây quyết định không giữ tensor; chỉ là đối tượng thường.
  },
};
