/**
 * Dạy máy đọc theo khuôn module chung (QUYET-DINH mục 3). Gói `model/` (DAC-TA V.3): `model.json`
 * và `weights.bin` của bộ phân loại, `doc.json` mang tên lớp, từ điển, phiên bản bộ tách từ và cách
 * chuẩn hóa (BR-V09, BR-X02). Mở gói thì kiểm chặt bằng Zod trước khi tạo tensor (BR-X06, P51).
 */
import { z } from 'zod';
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { ketQuaKiemTra, nemLoiNeuDaDung, type GoiMoHinh, type ModuleChucNang } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import { backendDangDung } from '../../ml/backend.js';
import { luuBoPhanLoai, napBoPhanLoai, TEN_TEP_TRONG_SO, type ThamSoBoPhanLoai } from '../../ml/bo-phan-loai.js';
import { docThu, giaiPhongMoHinhDoc, huanLuyenDoc, type KetQuaDocThu, type MoHinhDoc } from './doc-thu.js';
import { kiemTraDuLieuDoc, type DuLieuDoc } from './du-lieu.js';
import { PHIEN_BAN_TACH_TU } from './tach-tu.js';
import type { TuDien } from './tu-dien.js';

const SO = CAU_HINH.doc;
const TEN_TEP = 'doc.json';
const TEN_TEP_MO_HINH = 'model.json';
const PHIEN_BAN_GOI = 1;
const HAT_GIONG_TOI_DA = 0xffffffff;
/**
 * Cách chuẩn hóa của `chuanHoaCau` (P41): NFC, chữ thường, giữ dấu tiếng Việt, bỏ dấu câu. Đổi
 * cách chuẩn hóa thì đổi tên này, để file cũ bị từ chối thay vì đọc ra kết quả sai âm thầm.
 */
export const CACH_CHUAN_HOA = 'nfc-chu-thuong-giu-dau-v1';

export interface DuLieuModuleDoc {
  readonly duLieu: DuLieuDoc;
  /** Hạt giống của bài, lưu cùng bài (quy tắc 3). Số nguyên 0 tới 2^32 − 1. */
  readonly hatGiong: number;
  readonly thamSo?: Partial<ThamSoBoPhanLoai>;
}

function cacLoi(du: DuLieuModuleDoc): LoiDuLieu[] {
  const loi = kiemTraDuLieuDoc(du.duLieu);
  if (!Number.isInteger(du.hatGiong) || du.hatGiong < 0 || du.hatGiong > HAT_GIONG_TOI_DA) {
    loi.push({ ma: 'UC-V3', thongBao: 'Hạt giống huấn luyện phải là số nguyên không âm.' });
  }
  return loi;
}

// ---------- Mở gói ----------

const khongTrung = (ds: readonly string[]): boolean => new Set(ds).size === ds.length;
const tenLop = z.string().min(1).max(CAU_HINH.fileHlm.doDaiTenLopToiDa);
const schemaGoi = z.strictObject({
  phienBan: z.literal(PHIEN_BAN_GOI),
  tenLop: z.array(tenLop).min(SO.soLopToiThieu).max(CAU_HINH.fileHlm.soLopToiDa).refine(khongTrung),
  // Không giới hạn độ dài từng mục: viết thường có thể làm chữ dài ra ("İ" thành 2 ký tự), tổng đã chặn ở goiToiDa.
  tuDien: z.array(z.string().min(1)).min(1).max(SO.tuDienToiDa).refine(khongTrung),
  phienBanTachTu: z.number().int(),
  chuanHoa: z.string().max(100),
  doChinhXac: z.number().min(0).max(1),
  // JSON ghi NaN (học phân kỳ) thành null: nhận null và đọc lại là NaN, để bài tự xuất luôn mở lại được.
  matMat: z.array(z.number().min(0).nullable()).max(1000),
});

const loiGoi = (): LoiHuanLuyenMay => new LoiHuanLuyenMay({ ma: 'BR-X06', thongBao: 'File này không có mô hình Đọc hợp lệ.' });
const loiThieuTuDien = (): LoiHuanLuyenMay =>
  new LoiHuanLuyenMay({ ma: 'BR-V09', thongBao: 'File thiếu từ điển của mô hình đọc nên không mở được.' });

function docJson(tep: Uint8Array | undefined): unknown {
  if (tep === undefined || tep.length > SO.goiToiDa) throw loiGoi();
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(tep));
  } catch {
    throw loiGoi();
  }
}

async function moGoi(goi: GoiMoHinh): Promise<MoHinhDoc> {
  if (goi.tep[TEN_TEP] === undefined) throw loiThieuTuDien();
  const tho = docJson(goi.tep[TEN_TEP]);
  if (typeof tho === 'object' && tho !== null && !('tuDien' in tho)) throw loiThieuTuDien();
  const doc = schemaGoi.safeParse(tho);
  if (!doc.success) throw loiGoi();
  const d = doc.data;
  if (d.phienBanTachTu !== PHIEN_BAN_TACH_TU || d.chuanHoa !== CACH_CHUAN_HOA) {
    throw new LoiHuanLuyenMay({
      ma: 'BR-V09',
      thongBao: 'File được làm bằng cách tách từ khác với ứng dụng này. Hãy mở bằng ứng dụng mới hơn, hoặc huấn luyện lại.',
    });
  }
  // Tên lớp trong manifest phải khớp tên lớp của mô hình, kẻo % hiện sai lớp.
  if (goi.tenLop.length !== d.tenLop.length || goi.tenLop.some((t, i) => t !== d.tenLop[i])) throw loiGoi();
  const moHinhJson = goi.tep[TEN_TEP_MO_HINH];
  const trongSo = goi.tep[TEN_TEP_TRONG_SO];
  if (moHinhJson === undefined || trongSo === undefined || moHinhJson.length > SO.goiToiDa) throw loiGoi();

  const boPhanLoai = await napBoPhanLoai({ moHinhJson, trongSo }, { soDauVao: d.tuDien.length, soLop: d.tenLop.length });
  const tuDien: TuDien = Object.freeze({ phienBanTachTu: d.phienBanTachTu, muc: Object.freeze([...d.tuDien]) });
  return Object.freeze({
    tenLop: Object.freeze([...d.tenLop]),
    tuDien,
    boPhanLoai,
    backend: backendDangDung() ?? 'wasm',
    matMat: Object.freeze(d.matMat.map((x) => x ?? NaN)),
    doChinhXac: d.doChinhXac,
  });
}

export const moduleDoc: ModuleChucNang<DuLieuModuleDoc, MoHinhDoc, string, KetQuaDocThu> = {
  id: 'doc',

  kiemTraDuLieu(du) {
    return ketQuaKiemTra(cacLoi(du));
  },

  async huanLuyen(du, khiCoTienTrien, tinHieuDung) {
    nemLoiNeuDaDung(tinHieuDung);
    const loi = cacLoi(du)[0];
    if (loi !== undefined) throw new LoiHuanLuyenMay(loi);
    return huanLuyenDoc(du.duLieu, {
      hatGiong: du.hatGiong,
      tinHieuDung,
      khiTienTrien: khiCoTienTrien,
      ...(du.thamSo === undefined ? {} : { thamSo: du.thamSo }),
    });
  },

  duDoan(moHinh, cau) {
    return docThu(moHinh, cau);
  },

  async dongGoiMoHinh(moHinh) {
    const { moHinhJson, trongSo } = await luuBoPhanLoai(moHinh.boPhanLoai);
    const noiDung = {
      phienBan: PHIEN_BAN_GOI,
      tenLop: moHinh.tenLop,
      tuDien: moHinh.tuDien.muc,
      phienBanTachTu: moHinh.tuDien.phienBanTachTu,
      chuanHoa: CACH_CHUAN_HOA,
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
      moHinhNen: null,
    };
  },

  moGoiMoHinh(goi) {
    return moGoi(goi);
  },

  giaiPhong(moHinh) {
    giaiPhongMoHinhDoc(moHinh);
  },
};
