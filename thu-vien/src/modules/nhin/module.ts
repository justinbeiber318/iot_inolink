/**
 * Dạy máy nhìn theo khuôn module chung (QUYET-DINH mục 3). Gói `model/` (DAC-TA H.3): `model.json` và
 * `weights.bin` của bộ phân loại, `nhin.json` mang tên lớp và thông số tiền xử lý ảnh (cỡ, cách cắt,
 * nền ảnh trong suốt, cách đổi điểm ảnh, số đặc trưng) để máy khác chạy ra đúng kết quả (BR-X02).
 * Không kèm MobileNet (BR-X01), không kèm ảnh của học sinh (BR-H06). Mở gói thì kiểm chặt bằng Zod
 * trước khi tạo tensor (BR-X06, P59).
 */
import { z } from 'zod';
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { ketQuaKiemTra, nemLoiNeuDaDung, type GoiMoHinh, type ModuleChucNang } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import type { AnhVuong } from '../../chung/nhan-anh.js';
import { backendDangDung } from '../../ml/backend.js';
import { luuBoPhanLoai, napBoPhanLoai, TEN_TEP_TRONG_SO, type ThamSoBoPhanLoai } from '../../ml/bo-phan-loai.js';
import { MO_HINH_NEN_ANH, SO_DAC_TRUNG_ANH } from '../../ml/dac-trung.js';
import { kiemTraDuLieuNhin, type DuLieuNhin } from './du-lieu.js';
import { giaiPhongMoHinhNhin, huanLuyenNhin, nhinThu, type KetQuaNhinThu, type MoHinhNhin } from './nhin-thu.js';

const SO = CAU_HINH.nhin;
const TEN_TEP = 'nhin.json';
const TEN_TEP_MO_HINH = 'model.json';
const PHIEN_BAN_GOI = 1;
const HAT_GIONG_TOI_DA = 0xffffffff;

/**
 * Cách ảnh thành số trước khi vào MobileNet, đúng như `chung/anh.ts` (P52) và `ml/dac-trung.ts` (P53)
 * đang làm. Đổi bất cứ bước nào thì đổi giá trị ở đây, để file cũ bị từ chối thay vì cho % sai âm thầm.
 */
export const TIEN_XU_LY_ANH = Object.freeze({
  canh: SO.canhAnh,
  catAnh: 'vuong-giua',
  nenAnhTrong: 'trang',
  diemAnh: 'rgb-chia-255',
  soDacTrung: SO_DAC_TRUNG_ANH,
} as const);

export interface DuLieuModuleNhin {
  readonly duLieu: DuLieuNhin;
  /** Hạt giống của bài, lưu cùng bài (quy tắc 3). Số nguyên 0 tới 2^32 − 1. */
  readonly hatGiong: number;
  readonly thamSo?: Partial<ThamSoBoPhanLoai>;
}

function cacLoi(du: DuLieuModuleNhin): LoiDuLieu[] {
  const loi = kiemTraDuLieuNhin(du.duLieu);
  if (!Number.isInteger(du.hatGiong) || du.hatGiong < 0 || du.hatGiong > HAT_GIONG_TOI_DA) {
    loi.push({ ma: 'UC-H3', thongBao: 'Hạt giống huấn luyện phải là số nguyên không âm.' });
  }
  return loi;
}

// ---------- Mở gói ----------

const khongTrung = (ds: readonly string[]): boolean => new Set(ds).size === ds.length;
const schemaTienXuLy = z.strictObject({
  canh: z.number(),
  catAnh: z.string().max(100),
  nenAnhTrong: z.string().max(100),
  diemAnh: z.string().max(100),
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

const loiGoi = (): LoiHuanLuyenMay => new LoiHuanLuyenMay({ ma: 'BR-X06', thongBao: 'File này không có mô hình Nhìn hợp lệ.' });
const loiThieuTienXuLy = (): LoiHuanLuyenMay =>
  new LoiHuanLuyenMay({ ma: 'BR-X02', thongBao: 'File thiếu thông số xử lý ảnh của mô hình nên không mở được.' });

function docJson(tep: Uint8Array | undefined): unknown {
  if (tep === undefined || tep.length > SO.goiToiDa) throw loiGoi();
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(tep));
  } catch {
    throw loiGoi();
  }
}

async function moGoi(goi: GoiMoHinh): Promise<MoHinhNhin> {
  if (goi.moHinhNen !== MO_HINH_NEN_ANH) {
    throw new LoiHuanLuyenMay({ ma: 'BR-X01', thongBao: 'Mô hình nền ghi trong file không khớp với ứng dụng này, nên không mở được.' });
  }
  if (goi.tep[TEN_TEP] === undefined) throw loiThieuTienXuLy();
  const tho = docJson(goi.tep[TEN_TEP]);
  if (typeof tho === 'object' && tho !== null && !Array.isArray(tho)) {
    // Thiếu cả mục hay thiếu một thông số (file bản cũ) đều là thiếu tiền xử lý (BR-X02), không phải file hỏng.
    const txl: unknown = 'tienXuLy' in tho ? tho.tienXuLy : undefined;
    const thieu = typeof txl !== 'object' || txl === null || Object.keys(TIEN_XU_LY_ANH).some((k) => !(k in txl));
    if (thieu) throw loiThieuTienXuLy();
  }
  const doc = schemaGoi.safeParse(tho);
  if (!doc.success) throw loiGoi();
  const d = doc.data;
  const txl = d.tienXuLy;
  if ((Object.keys(TIEN_XU_LY_ANH) as (keyof typeof TIEN_XU_LY_ANH)[]).some((k) => txl[k] !== TIEN_XU_LY_ANH[k])) {
    throw new LoiHuanLuyenMay({
      ma: 'BR-X02',
      thongBao: 'File được làm bằng cách xử lý ảnh khác với ứng dụng này. Hãy mở bằng ứng dụng mới hơn, hoặc huấn luyện lại.',
    });
  }
  // Tên lớp trong manifest phải khớp tên lớp của mô hình, kẻo % hiện sai lớp.
  if (goi.tenLop.length !== d.tenLop.length || goi.tenLop.some((t, i) => t !== d.tenLop[i])) throw loiGoi();
  const moHinhJson = goi.tep[TEN_TEP_MO_HINH];
  const trongSo = goi.tep[TEN_TEP_TRONG_SO];
  if (moHinhJson === undefined || trongSo === undefined || moHinhJson.length > SO.goiToiDa) throw loiGoi();

  const boPhanLoai = await napBoPhanLoai({ moHinhJson, trongSo }, { soDauVao: SO_DAC_TRUNG_ANH, soLop: d.tenLop.length });
  return Object.freeze({
    tenLop: Object.freeze([...d.tenLop]),
    boPhanLoai,
    backend: backendDangDung() ?? 'wasm',
    matMat: Object.freeze(d.matMat.map((x) => x ?? NaN)),
    doChinhXac: d.doChinhXac,
  });
}

export const moduleNhin: ModuleChucNang<DuLieuModuleNhin, MoHinhNhin, AnhVuong, KetQuaNhinThu> = {
  id: 'nhin',

  kiemTraDuLieu(du) {
    return ketQuaKiemTra(cacLoi(du));
  },

  async huanLuyen(du, khiCoTienTrien, tinHieuDung) {
    nemLoiNeuDaDung(tinHieuDung);
    const loi = cacLoi(du)[0];
    if (loi !== undefined) throw new LoiHuanLuyenMay(loi);
    return huanLuyenNhin(du.duLieu, {
      hatGiong: du.hatGiong,
      tinHieuDung,
      khiTienTrien: khiCoTienTrien,
      ...(du.thamSo === undefined ? {} : { thamSo: du.thamSo }),
    });
  },

  duDoan(moHinh, anh) {
    return nhinThu(moHinh, anh);
  },

  async dongGoiMoHinh(moHinh) {
    const { moHinhJson, trongSo } = await luuBoPhanLoai(moHinh.boPhanLoai);
    const noiDung = {
      phienBan: PHIEN_BAN_GOI,
      tenLop: moHinh.tenLop,
      tienXuLy: TIEN_XU_LY_ANH,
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
      moHinhNen: MO_HINH_NEN_ANH,
    };
  },

  moGoiMoHinh(goi) {
    return moGoi(goi);
  },

  giaiPhong(moHinh) {
    giaiPhongMoHinhNhin(moHinh);
  },
};
