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
import type { AnhVuong } from '../../chung/nhan-anh.js';
import { MO_HINH_NEN_ANH } from '../../ml/dac-trung.js';
import { chiaNhom, chiaNhomAnh, loiQuaNhieuAnh, SO_CHIEU_ANH, type AnhCoTen, type KetQuaChiaNhom } from './chia.js';
import { chuanBiBangChiaNhom, type LuaChonCotChiaNhom } from './du-lieu.js';
import { kiemTraK, soMauKhacNhau } from './k-means.js';
import { datTenNhom, xepAnhMoi, xepMauMoi, type XepMau } from './nhom.js';
import { chieuPCA } from './pca.js';

const CN = CAU_HINH.chiaNhom;
const TEN_TEP = 'chia-nhom.json';
const PHIEN_BAN_GOI = 1;
const HAT_GIONG_TOI_DA = 0xffffffff;
/** Số trong gói lớn hơn mức này là file hỏng: dữ liệu đã chuẩn hóa chỉ vài đơn vị, bảng thật không tới. */
const SO_TOI_DA = 1e15;

interface DuLieuChung {
  readonly k: number;
  /** Hạt giống chọn tâm ban đầu; "Chia lại" là đổi hạt giống (BA 4a). */
  readonly hatGiong: number;
}

/** Bảng số (`loai` bỏ trống cũng là bảng) hoặc ảnh đã nhận bằng `nhanNhieuTepAnh` (UC-G1, P55). */
export type DuLieuModuleChiaNhom =
  | (DuLieuChung & { readonly loai?: 'bang'; readonly bang: Bang; readonly chon: LuaChonCotChiaNhom })
  | (DuLieuChung & { readonly loai: 'anh'; readonly anh: readonly AnhCoTen[] });

/** Mẫu mới: một dòng số (theo thứ tự cột) cho bảng, một ảnh 224×224 cho ảnh. */
export type MauMoiChiaNhom = readonly GiaTriO[] | AnhVuong;

/** Mở từ file thì `nhan`, `toaDo`, `soDongTrongFile` rỗng; `cacVong` chỉ còn tâm cuối. */
export type MoHinhChiaNhom = KetQuaChiaNhom;

export interface KetQuaXepMau {
  readonly ketQua: ReturnType<typeof ketQuaKiemTra>;
  readonly xep: XepMau | null;
}

function loiHatGiong(hatGiong: number): LoiDuLieu[] {
  return Number.isInteger(hatGiong) && hatGiong >= 0 && hatGiong <= HAT_GIONG_TOI_DA
    ? []
    : [{ ma: 'UC-G2', thongBao: 'Hạt giống chọn tâm ban đầu phải là số nguyên không âm.' }];
}

function loiK(soMau: number, k: number): LoiDuLieu[] {
  try {
    kiemTraK(soMau, k);
    return [];
  } catch (e) {
    if (!(e instanceof LoiHuanLuyenMay)) throw e;
    return [{ ma: e.ma, thongBao: e.thongBao }];
  }
}

/** Lỗi của dữ liệu ảnh: đủ ảnh cho K, không quá giới hạn, ảnh đã cắt 224×224 (BR-H03, kèm tên file). */
function cacLoiAnh(anh: readonly AnhCoTen[], k: number, hatGiong: number): LoiDuLieu[] {
  const quaNhieu = loiQuaNhieuAnh(anh.length);
  if (quaNhieu) return [{ ma: quaNhieu.ma, thongBao: quaNhieu.thongBao }];
  const canh = CAU_HINH.nhin.canhAnh;
  const saiCo = anh.flatMap((a, i) =>
    a.anh.canh === canh && a.anh.diem instanceof Uint8Array && a.anh.diem.length === canh * canh * 3
      ? []
      : [{ ma: 'BR-H03' as const, thongBao: `Ảnh "${a.tenTep}" chưa được cắt về ${canh}×${canh}.`, viTri: { tep: a.tenTep, mau: i } }],
  );
  return [...saiCo, ...loiK(anh.length, k), ...loiHatGiong(hatGiong)];
}

/** Lỗi của dữ liệu bảng, dùng kết quả chuẩn bị bảng đã có (chuẩn bị bảng lớn mất vài trăm ms, chỉ làm một lần). */
function cacLoi(duLieu: DuLieuChung, { ketQua, bang }: ReturnType<typeof chuanBiBangChiaNhom>): LoiDuLieu[] {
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
  return [...loi, ...loiHatGiong(duLieu.hatGiong)];
}

// ---------- Mở gói ----------

const so = z.number().min(-SO_TOI_DA).max(SO_TOI_DA);
const schemaGoi = z.strictObject({
  phienBan: z.literal(PHIEN_BAN_GOI),
  loai: z.enum(['bang', 'anh']),
  cot: z.array(z.string().min(1).max(1000)).max(CAU_HINH.bang.soCotToiDa),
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
  // BR-X01: bảng số không dùng mô hình nền, ảnh dùng đúng MobileNet; ảnh không có tên cột, bảng có ít nhất 1 cột.
  const laAnh = g.loai === 'anh';
  if (goi.moHinhNen !== (laAnh ? MO_HINH_NEN_ANH : null)) throw loiGoi();
  if (laAnh ? g.cot.length !== 0 : g.cot.length === 0) throw loiGoi();
  const d = laAnh ? SO_CHIEU_ANH : g.cot.length;
  const dungCot = (a: readonly unknown[]) => a.length === d;
  const kichThuocDung =
    new Set(g.cot).size === g.cot.length &&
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
    loai: g.loai,
    cot: g.cot,
    soDongTrongFile: [],
    tenAnh: [],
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

const laAnhVuong = (mau: MauMoiChiaNhom): mau is AnhVuong => !Array.isArray(mau);
const loiSaiLoaiMau = (laAnh: boolean): KetQuaXepMau => ({
  ketQua: ketQuaKiemTra([
    { ma: 'UC-G2', thongBao: laAnh ? 'Nhóm này chia theo ảnh, hãy đưa một ảnh.' : 'Nhóm này chia theo bảng số, hãy nhập số liệu.' },
  ]),
  xep: null,
});

export const moduleChiaNhom: ModuleChucNang<DuLieuModuleChiaNhom, MoHinhChiaNhom, MauMoiChiaNhom, KetQuaXepMau> = {
  id: 'chia-nhom',

  kiemTraDuLieu(duLieu) {
    if (duLieu.loai === 'anh') return ketQuaKiemTra(cacLoiAnh(duLieu.anh, duLieu.k, duLieu.hatGiong));
    return ketQuaKiemTra(cacLoi(duLieu, chuanBiBangChiaNhom(duLieu.bang, duLieu.chon)));
  },

  async huanLuyen(duLieu, khiCoTienTrien, tinHieuDung) {
    nemLoiNeuDaDung(tinHieuDung);
    if (duLieu.loai === 'anh') {
      const loiAnh = cacLoiAnh(duLieu.anh, duLieu.k, duLieu.hatGiong)[0];
      if (loiAnh) throw new LoiHuanLuyenMay(loiAnh);
      return chiaNhomAnh({ anh: duLieu.anh, k: duLieu.k, hatGiong: duLieu.hatGiong }, { tinHieuDung, khiCoTienTrien });
    }
    const chuanBi = chuanBiBangChiaNhom(duLieu.bang, duLieu.chon);
    const loi = cacLoi(duLieu, chuanBi)[0];
    if (loi) throw new LoiHuanLuyenMay(loi);
    const { bang } = chuanBi;
    if (bang === null) throw new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Không chuẩn bị được bảng.' });
    await nhuongLuot();
    nemLoiNeuDaDung(tinHieuDung);
    return chiaNhom({ bang, k: duLieu.k, hatGiong: duLieu.hatGiong }, { tinHieuDung, khiCoTienTrien });
  },

  async duDoan(moHinh, mau) {
    const laAnh = moHinh.loai === 'anh';
    if (laAnh !== laAnhVuong(mau)) return loiSaiLoaiMau(laAnh);
    if (laAnhVuong(mau)) return { ketQua: ketQuaKiemTra([]), xep: await xepAnhMoi(moHinh, mau) };
    return xepMauMoi(moHinh, mau);
  },

  dongGoiMoHinh(moHinh) {
    // NFR-09, BR-X03: tâm của nhóm chỉ có 1 hay 2 mẫu gần như chính là số liệu (hay đặc trưng ảnh) của các mẫu
    // đó; xuất ra là lộ dữ liệu từng mẫu dù không chọn "Kèm dữ liệu mẫu". Mô hình mở từ file không còn nhãn,
    // nó đã qua lần kiểm này khi xuất lần đầu.
    const nhoNhat = CN.soMauMoiNhom;
    const nhomIt = moHinh.tenNhom.findIndex((_, c) => moHinh.nhan.length > 0 && moHinh.nhan.filter((v) => v === c).length < nhoNhat);
    if (nhomIt >= 0) {
      const so = moHinh.nhan.filter((v) => v === nhomIt).length;
      return Promise.reject(
        new LoiHuanLuyenMay({
          ma: 'NFR-09',
          thongBao: `Nhóm "${moHinh.tenNhom[nhomIt] ?? ''}" chỉ có ${so} mẫu: xuất ra thì lộ đúng số liệu của mẫu đó. Hãy chia lại với K nhỏ hơn, hoặc thêm mẫu, rồi xuất.`,
        }),
      );
    }
    const noiDung = {
      phienBan: PHIEN_BAN_GOI,
      loai: moHinh.loai,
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
      moHinhNen: moHinh.loai === 'anh' ? MO_HINH_NEN_ANH : null,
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
