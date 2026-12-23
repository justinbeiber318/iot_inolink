/**
 * Dạy máy tự chia nhóm theo khuôn module chung (QUYET-DINH mục 3, P46), hiện cho bảng số (phần ảnh chờ
 * 2E.2). Mô hình lưu tên cột, K, hạt giống, thông số chuẩn hóa và PCA (BR-G04, BR-X02), tâm nhóm, tên
 * nhóm, điểm silhouette; không lưu nhóm hay tọa độ từng mẫu vì đó là dữ liệu học sinh. Khi mở gói,
 * `model/` là không đáng tin: giới hạn cỡ, Zod chặt, kích thước khớp nhau, tên nhóm theo luật UC-G4.
 */
import { z } from 'zod';
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { nhuongLuot } from '../../chung/chay-nen.js';
import type { Bang, GiaTriO } from '../../chung/doc-bang.js';
import { ketQuaKiemTra, nemLoiNeuDaDung, type GoiMoHinh, type ModuleChucNang } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import { chiaNhom, type KetQuaChiaNhom } from './chia.js';
import { chuanBiBangChiaNhom, type LuaChonCotChiaNhom } from './du-lieu.js';
import { kiemTraK, soMauKhacNhau } from './k-means.js';
import { datTenNhom, xepMauMoi, type XepMau } from './nhom.js';
import { chieuPCA } from './pca.js';

const CN = CAU_HINH.chiaNhom;
const TEN_TEP = 'chia-nhom.json';
const PHIEN_BAN_GOI = 1;
const HAT_GIONG_TOI_DA = 0xffffffff;
/** Số trong gói lớn hơn mức này là file hỏng: dữ liệu đã chuẩn hóa chỉ vài đơn vị, bảng thật không tới. */
const SO_TOI_DA = 1e15;

export interface DuLieuModuleChiaNhom {
  readonly bang: Bang;
  readonly chon: LuaChonCotChiaNhom;
  readonly k: number;
  /** Hạt giống chọn tâm ban đầu; "Chia lại" là đổi hạt giống (BA 4a). */
  readonly hatGiong: number;
}

/** Mở từ file thì `nhan`, `toaDo`, `soDongTrongFile` rỗng; `cacVong` chỉ còn tâm cuối. */
export type MoHinhChiaNhom = KetQuaChiaNhom;

export interface KetQuaXepMau {
  readonly ketQua: ReturnType<typeof ketQuaKiemTra>;
  readonly xep: XepMau | null;
}

/** Lỗi của dữ liệu, dùng kết quả chuẩn bị bảng đã có (chuẩn bị bảng lớn mất vài trăm ms, chỉ làm một lần). */
function cacLoi(duLieu: DuLieuModuleChiaNhom, { ketQua, bang }: ReturnType<typeof chuanBiBangChiaNhom>): LoiDuLieu[] {
  const loi = [...ketQua.loi];
  try {
    kiemTraK(bang?.x.length ?? Number.POSITIVE_INFINITY, duLieu.k);
    const khacNhau = bang === null ? Number.POSITIVE_INFINITY : soMauKhacNhau(bang.x, duLieu.k);
    if (khacNhau < duLieu.k) {
      loi.push({ ma: 'BR-G02', thongBao: `Chỉ có ${khacNhau} mẫu khác nhau, không chia được ${duLieu.k} nhóm. Hãy thêm mẫu khác hoặc giảm K.` });
    }
  } catch (e) {
    if (!(e instanceof LoiHuanLuyenMay)) throw e;
    loi.push({ ma: e.ma, thongBao: e.thongBao });
  }
  if (!Number.isInteger(duLieu.hatGiong) || duLieu.hatGiong < 0 || duLieu.hatGiong > HAT_GIONG_TOI_DA) {
    loi.push({ ma: 'UC-G2', thongBao: 'Hạt giống chọn tâm ban đầu phải là số nguyên không âm.' });
  }
  return loi;
}

// ---------- Mở gói ----------

const so = z.number().min(-SO_TOI_DA).max(SO_TOI_DA);
const schemaGoi = z.strictObject({
  phienBan: z.literal(PHIEN_BAN_GOI),
  loai: z.literal('bang'),
  cot: z.array(z.string().min(1).max(1000)).min(1).max(CAU_HINH.bang.soCotToiDa),
  k: z.number().int().min(CN.kNhoNhat).max(CN.kLonNhat),
  hatGiong: z.number().int().min(0).max(HAT_GIONG_TOI_DA),
  chuanHoa: z.strictObject({ trungBinh: z.array(so), doLech: z.array(z.number().min(1e-12).max(SO_TOI_DA)) }),
  pca: z.strictObject({ trungBinh: z.array(so), thanhPhan: z.tuple([z.array(so), z.array(so)]) }),
  tam: z.array(z.array(so)),
  tenNhom: z.array(z.string()),
  silhouette: z.number().min(-1).max(1).nullable(),
  soVong: z.number().int().min(1).max(CN.soVongToiDa),
  quanTinh: z.number().min(0).max(Number.MAX_VALUE),
});

const loiGoi = () => new LoiHuanLuyenMay({ ma: 'BR-X06', thongBao: 'File này không có mô hình Chia nhóm hợp lệ.' });

function moGoi(goi: GoiMoHinh): MoHinhChiaNhom {
  // Bảng số không dùng mô hình nền (BR-X01); khai có là file lạ.
  if (goi.moHinhNen !== null) throw loiGoi();
  const tep = goi.tep[TEN_TEP];
  if (tep === undefined || tep.length > CN.moHinhToiDa) throw loiGoi();
  let tho: unknown;
  try {
    tho = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(tep));
  } catch {
    throw loiGoi();
  }
  const doc = schemaGoi.safeParse(tho);
  if (!doc.success) throw loiGoi();
  const g = doc.data;
  const d = g.cot.length;
  const dungCot = (a: readonly unknown[]) => a.length === d;
  const kichThuocDung =
    new Set(g.cot).size === d &&
    dungCot(g.chuanHoa.trungBinh) &&
    dungCot(g.chuanHoa.doLech) &&
    dungCot(g.pca.trungBinh) &&
    g.pca.thanhPhan.every(dungCot) &&
    g.tam.length === g.k &&
    g.tam.every(dungCot) &&
    g.tenNhom.length === g.k;
  if (!kichThuocDung) throw loiGoi();
  // Tên nhóm theo đúng luật đặt tên (UC-G4): đặt lại từng tên vào danh sách, sai là file hỏng.
  let tenNhom: string[] = g.tenNhom.map((_, i) => `\u0000${i}`);
  for (const [i, ten] of g.tenNhom.entries()) {
    const ket = datTenNhom(tenNhom, i, ten);
    if (ket.tenNhom === null || ket.tenNhom[i] !== ten) throw loiGoi();
    tenNhom = ket.tenNhom;
  }
  const tamPCA = g.tam.map((t) => chieuPCA(g.pca, t));
  return {
    cot: g.cot,
    soDongTrongFile: [],
    k: g.k,
    hatGiong: g.hatGiong,
    chuanHoa: g.chuanHoa,
    pca: g.pca,
    tam: g.tam,
    nhan: [],
    cacVong: [g.tam],
    cacVongPCA: [tamPCA],
    toaDo: [],
    soVong: g.soVong,
    quanTinh: g.quanTinh,
    silhouette: g.silhouette,
    tenNhom,
  };
}

export const moduleChiaNhom: ModuleChucNang<DuLieuModuleChiaNhom, MoHinhChiaNhom, readonly GiaTriO[], KetQuaXepMau> = {
  id: 'chia-nhom',

  kiemTraDuLieu(duLieu) {
    return ketQuaKiemTra(cacLoi(duLieu, chuanBiBangChiaNhom(duLieu.bang, duLieu.chon)));
  },

  async huanLuyen(duLieu, khiCoTienTrien, tinHieuDung) {
    nemLoiNeuDaDung(tinHieuDung);
    const chuanBi = chuanBiBangChiaNhom(duLieu.bang, duLieu.chon);
    const loi = cacLoi(duLieu, chuanBi)[0];
    if (loi) throw new LoiHuanLuyenMay(loi);
    const { bang } = chuanBi;
    if (bang === null) throw new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Không chuẩn bị được bảng.' });
    await nhuongLuot();
    nemLoiNeuDaDung(tinHieuDung);
    return chiaNhom({ bang, k: duLieu.k, hatGiong: duLieu.hatGiong }, { tinHieuDung, khiCoTienTrien });
  },

  duDoan(moHinh, dong) {
    try {
      return Promise.resolve(xepMauMoi(moHinh, dong));
    } catch (loi) {
      return Promise.reject(loi as Error);
    }
  },

  dongGoiMoHinh(moHinh) {
    const noiDung = {
      phienBan: PHIEN_BAN_GOI,
      loai: 'bang',
      cot: moHinh.cot,
      k: moHinh.k,
      hatGiong: moHinh.hatGiong,
      chuanHoa: moHinh.chuanHoa,
      pca: moHinh.pca,
      tam: moHinh.tam,
      tenNhom: moHinh.tenNhom,
      silhouette: moHinh.silhouette,
      soVong: moHinh.soVong,
      quanTinh: moHinh.quanTinh,
    };
    return Promise.resolve({
      tep: { [TEN_TEP]: new TextEncoder().encode(JSON.stringify(noiDung)) },
      tenLop: [...moHinh.tenNhom],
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
    // Chia nhóm bảng số không giữ tensor; chỉ là mảng số thường.
  },
};
