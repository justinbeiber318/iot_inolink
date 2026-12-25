/**
 * Dạy máy nghe theo khuôn module chung (QUYET-DINH mục 3, P66). Gói `model/`: `model.json` và `weights.bin`
 * của bộ phân loại, `nghe.json` mang tên lớp và thông số tiền xử lý âm (tần số, độ dài mẫu, cách gộp kênh,
 * cách đổi tần số, điểm âm, cách lấy đặc trưng YAMNet, số đặc trưng) để máy khác chạy ra đúng kết quả
 * (BR-X02). Không kèm YAMNet (BR-X01), không kèm tiếng của học sinh (BR-N07). Mở gói thì kiểm chặt bằng
 * Zod trước khi tạo tensor (BR-X06).
 */
import { z } from 'zod';
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { ketQuaKiemTra, nemLoiNeuDaDung, type GoiMoHinh, type ModuleChucNang } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import { backendDangDung } from '../../ml/backend.js';
import { luuBoPhanLoai, napBoPhanLoai, TEN_TEP_TRONG_SO, type ThamSoBoPhanLoai } from '../../ml/bo-phan-loai.js';
import { MO_HINH_NEN_AM, SO_DAC_TRUNG_AM } from '../../ml/dac-trung-am.js';
import type { DoanAm } from './cat-mau.js';
import { kiemTraDuLieuNghe, laLopNen, type DuLieuNghe } from './du-lieu.js';
import { giaiPhongMoHinhNghe, huanLuyenNghe, ngheThu, type KetQuaNgheThu, type MoHinhNghe } from './nghe-thu.js';

const SO = CAU_HINH.nghe;
const TEN_TEP = 'nghe.json';
const TEN_TEP_MO_HINH = 'model.json';
const PHIEN_BAN_GOI = 1;
const HAT_GIONG_TOI_DA = 0xffffffff;

/**
 * Cách tiếng thành số trước khi vào bộ phân loại, đúng như `cat-mau.ts` (P61) và `ml/dac-trung-am.ts` (P64)
 * đang làm. Đổi bất cứ bước nào thì đổi giá trị ở đây, để file cũ bị từ chối thay vì cho % sai âm thầm.
 */
export const TIEN_XU_LY_AM = Object.freeze({
  tanSoLayMau: SO.tanSoLayMau,
  doDaiMauGiay: SO.doDaiMauGiay,
  gopKenh: 'trung-binh',
  doiTanSo: 'sinc-blackman-16-cat-0.9',
  diemAm: 'thuc-chan-1',
  dacTrung: 'yamnet-trung-binh-khung',
  soDacTrung: SO_DAC_TRUNG_AM,
} as const);

export interface DuLieuModuleNghe {
  readonly duLieu: DuLieuNghe;
  /** Hạt giống của bài, lưu cùng bài (quy tắc 3). Số nguyên 0 tới 2^32 − 1. */
  readonly hatGiong: number;
  readonly thamSo?: Partial<ThamSoBoPhanLoai>;
}

function cacLoi(du: DuLieuModuleNghe): LoiDuLieu[] {
  const loi = kiemTraDuLieuNghe(du.duLieu);
  if (!Number.isInteger(du.hatGiong) || du.hatGiong < 0 || du.hatGiong > HAT_GIONG_TOI_DA) {
    loi.push({ ma: 'UC-N3', thongBao: 'Hạt giống huấn luyện phải là số nguyên không âm.' });
  }
  return loi;
}

// ---------- Mở gói ----------

const khongTrung = (ds: readonly string[]): boolean => new Set(ds).size === ds.length;
const schemaTienXuLy = z.strictObject({
  tanSoLayMau: z.number(),
  doDaiMauGiay: z.number(),
  gopKenh: z.string().max(100),
  doiTanSo: z.string().max(100),
  diemAm: z.string().max(100),
  dacTrung: z.string().max(100),
  soDacTrung: z.number(),
});
const schemaGoi = z.strictObject({
  phienBan: z.literal(PHIEN_BAN_GOI),
  tenLop: z
    .array(z.string().min(1).max(CAU_HINH.fileHlm.doDaiTenLopToiDa))
    .min(SO.soLopToiThieu)
    .max(CAU_HINH.fileHlm.soLopToiDa)
    .refine(khongTrung),
  tienXuLy: schemaTienXuLy,
  doChinhXac: z.number().min(0).max(1),
  // JSON ghi NaN (học phân kỳ) thành null: nhận null và đọc lại là NaN, để bài tự xuất luôn mở lại được.
  matMat: z.array(z.number().min(0).nullable()).max(1000),
});

const loiGoi = (): LoiHuanLuyenMay => new LoiHuanLuyenMay({ ma: 'BR-X06', thongBao: 'File này không có mô hình Nghe hợp lệ.' });
const loiThieuTienXuLy = (): LoiHuanLuyenMay =>
  new LoiHuanLuyenMay({ ma: 'BR-X02', thongBao: 'File thiếu thông số xử lý âm thanh của mô hình nên không mở được.' });

function docJson(tep: Uint8Array | undefined): unknown {
  if (tep === undefined || tep.length > SO.goiToiDa) throw loiGoi();
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(tep));
  } catch {
    throw loiGoi();
  }
}

async function moGoi(goi: GoiMoHinh): Promise<MoHinhNghe> {
  if (goi.moHinhNen !== MO_HINH_NEN_AM) {
    throw new LoiHuanLuyenMay({ ma: 'BR-X01', thongBao: 'Mô hình nền ghi trong file không khớp với ứng dụng này, nên không mở được.' });
  }
  if (goi.tep[TEN_TEP] === undefined) throw loiThieuTienXuLy();
  const tho = docJson(goi.tep[TEN_TEP]);
  if (typeof tho === 'object' && tho !== null && !Array.isArray(tho)) {
    // Thiếu cả mục hay thiếu một thông số (file bản cũ) đều là thiếu tiền xử lý (BR-X02), không phải file hỏng.
    const txl: unknown = 'tienXuLy' in tho ? tho.tienXuLy : undefined;
    const thieu = typeof txl !== 'object' || txl === null || Object.keys(TIEN_XU_LY_AM).some((k) => !(k in txl));
    if (thieu) throw loiThieuTienXuLy();
  }
  const doc = schemaGoi.safeParse(tho);
  if (!doc.success) throw loiGoi();
  const d = doc.data;
  const txl = d.tienXuLy;
  if ((Object.keys(TIEN_XU_LY_AM) as (keyof typeof TIEN_XU_LY_AM)[]).some((k) => txl[k] !== TIEN_XU_LY_AM[k])) {
    throw new LoiHuanLuyenMay({
      ma: 'BR-X02',
      thongBao: 'File được làm bằng cách xử lý âm thanh khác với ứng dụng này. Hãy mở bằng ứng dụng mới hơn, hoặc huấn luyện lại.',
    });
  }
  // Tên lớp trong manifest phải khớp tên lớp của mô hình, kẻo % hiện sai lớp.
  if (goi.tenLop.length !== d.tenLop.length || goi.tenLop.some((t, i) => t !== d.tenLop[i])) throw loiGoi();
  // BR-N01: mô hình Nghe luôn có lớp nền (huấn luyện đòi), kẻo phòng im lặng bị báo là một lớp khác.
  if (!d.tenLop.some((t) => laLopNen(t))) throw loiGoi();
  const moHinhJson = goi.tep[TEN_TEP_MO_HINH];
  const trongSo = goi.tep[TEN_TEP_TRONG_SO];
  if (moHinhJson === undefined || trongSo === undefined || moHinhJson.length > SO.goiToiDa) throw loiGoi();

  const boPhanLoai = await napBoPhanLoai({ moHinhJson, trongSo }, { soDauVao: SO_DAC_TRUNG_AM, soLop: d.tenLop.length });
  return Object.freeze({
    tenLop: Object.freeze([...d.tenLop]),
    boPhanLoai,
    backend: backendDangDung() ?? 'wasm',
    matMat: Object.freeze(d.matMat.map((x) => x ?? NaN)),
    doChinhXac: d.doChinhXac,
  });
}

export const moduleNghe: ModuleChucNang<DuLieuModuleNghe, MoHinhNghe, DoanAm, KetQuaNgheThu> = {
  id: 'nghe',

  kiemTraDuLieu(du) {
    return ketQuaKiemTra(cacLoi(du));
  },

  async huanLuyen(du, khiCoTienTrien, tinHieuDung) {
    nemLoiNeuDaDung(tinHieuDung);
    const loi = cacLoi(du)[0];
    if (loi !== undefined) throw new LoiHuanLuyenMay(loi);
    return huanLuyenNghe(du.duLieu, {
      hatGiong: du.hatGiong,
      tinHieuDung,
      khiTienTrien: khiCoTienTrien,
      ...(du.thamSo === undefined ? {} : { thamSo: du.thamSo }),
    });
  },

  duDoan(moHinh, mau) {
    return ngheThu(moHinh, mau);
  },

  async dongGoiMoHinh(moHinh) {
    const { moHinhJson, trongSo } = await luuBoPhanLoai(moHinh.boPhanLoai);
    const noiDung = {
      phienBan: PHIEN_BAN_GOI,
      tenLop: moHinh.tenLop,
      tienXuLy: TIEN_XU_LY_AM,
      doChinhXac: moHinh.doChinhXac,
      matMat: moHinh.matMat,
    };
    return {
      tep: {
        [TEN_TEP]: new TextEncoder().encode(JSON.stringify(noiDung)),
        [TEN_TEP_MO_HINH]: moHinhJson,
        [TEN_TEP_TRONG_SO]: trongSo,
      },
      tenLop: [...moHinh.tenLop],
      moHinhNen: MO_HINH_NEN_AM,
    };
  },

  moGoiMoHinh(goi) {
    return moGoi(goi);
  },

  giaiPhong(moHinh) {
    giaiPhongMoHinhNghe(moHinh);
  },
};
