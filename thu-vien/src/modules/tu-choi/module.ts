/**
 * Dạy máy tự chơi theo khuôn module chung (QUYET-DINH mục 3). Mô hình gồm sổ ghi nhớ kèm bàn cờ lúc
 * học, luật thưởng phạt, tham số và hạt giống (BR-C06, quy tắc 6). Khi mở gói, nội dung `model/` là
 * không đáng tin: giới hạn cỡ, Zod chặt, kiểm lại bàn cờ, luật, tham số và số phần tử của sổ (quy tắc 1.5).
 */
import { z } from 'zod';
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { ketQuaKiemTra, type GoiMoHinh, type ModuleChucNang } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import { kiemTraBanCo, type BanCo } from './ban-co.js';
import {
  CAC_HUONG,
  chayThu,
  huanLuyenQ,
  kiemTraLuat,
  kiemTraThamSo,
  type BangQ,
  type LuatThuong,
  type Luot,
  type ThamSoHoc,
} from './q-learning.js';
import { canhBaoBanDaDoi } from './tri-nho.js';

const TC = CAU_HINH.tuChoi;
const TEN_TEP = 'tu-choi.json';
const PHIEN_BAN_GOI = 1;

export interface DuLieuTuChoi {
  readonly ban: BanCo;
  readonly luat: LuatThuong;
  readonly thamSo: ThamSoHoc;
  /** P12: học tiếp từ mô hình cũ (cùng kích thước bàn). */
  readonly moHinhCu?: MoHinhTuChoi;
}

/** BR-C06: sổ ghi nhớ luôn đi cùng bàn cờ lúc học và luật. */
export interface MoHinhTuChoi {
  readonly ban: BanCo;
  readonly luat: LuatThuong;
  readonly thamSo: ThamSoHoc;
  readonly bangQ: BangQ;
}

/** Chạy thử trên bàn hiện tại, kèm cảnh báo nếu bàn khác bàn lúc học (BA 7a). */
export interface KetQuaTuChoi {
  readonly luot: Luot;
  readonly canhBao: LoiDuLieu | null;
}

function cacLoi(duLieu: DuLieuTuChoi): LoiDuLieu[] {
  const loiBan = kiemTraBanCo(duLieu.ban).loi;
  return [...loiBan, kiemTraLuat(duLieu.luat), kiemTraThamSo(duLieu.thamSo)].filter((l): l is LoiDuLieu => l !== null);
}

const LOAI_O = z.enum(['trong', 'vat-can', 'xe', 'dich']);
const canhBan = <T extends z.ZodType>(phanTu: T) => z.array(phanTu).min(TC.canhBan.nhoNhat).max(TC.canhBan.lonNhat);
const schemaGoi = z.strictObject({
  phienBan: z.literal(PHIEN_BAN_GOI),
  ban: canhBan(canhBan(LOAI_O)),
  luat: z.strictObject({ toiDich: z.number(), moiBuoc: z.number(), dam: z.number() }),
  thamSo: z.strictObject({
    soLuot: z.number(),
    alpha: z.number(),
    gamma: z.number(),
    epsilonDau: z.number(),
    epsilonCuoi: z.number(),
    hatGiong: z.number(),
  }),
  bangQ: z
    .array(z.number().min(-TC.giaTriQToiDa).max(TC.giaTriQToiDa))
    .max(TC.canhBan.lonNhat * TC.canhBan.lonNhat * CAC_HUONG.length),
});

const loiGoi = () => new LoiHuanLuyenMay({ ma: 'BR-X06', thongBao: 'File này không có mô hình Tự chơi hợp lệ.' });

function moGoi(goi: GoiMoHinh): MoHinhTuChoi {
  const tep = goi.tep[TEN_TEP];
  if (tep === undefined || tep.length > TC.moHinhToiDa) throw loiGoi();
  let tho: unknown;
  try {
    tho = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(tep));
  } catch {
    throw loiGoi();
  }
  const doc = schemaGoi.safeParse(tho);
  if (!doc.success) throw loiGoi();
  const { ban: o, luat, thamSo, bangQ } = doc.data;
  const moHinh: MoHinhTuChoi = {
    ban: { o },
    luat,
    thamSo,
    bangQ: { soHang: o.length, soCot: o[0]?.length ?? 0, gia: Float64Array.from(bangQ) },
  };
  const dungCo = moHinh.bangQ.soHang * moHinh.bangQ.soCot * CAC_HUONG.length;
  if (bangQ.length !== dungCo || cacLoi(moHinh).length > 0) throw loiGoi();
  return moHinh;
}

export const moduleTuChoi: ModuleChucNang<DuLieuTuChoi, MoHinhTuChoi, BanCo, KetQuaTuChoi> = {
  id: 'tu-choi',

  kiemTraDuLieu(duLieu) {
    return ketQuaKiemTra(cacLoi(duLieu));
  },

  huanLuyen(duLieu, khiCoTienTrien, tinHieuDung) {
    try {
      const loi = cacLoi(duLieu)[0];
      if (loi) throw new LoiHuanLuyenMay(loi);
      const ket = huanLuyenQ(duLieu.ban, duLieu.luat, duLieu.thamSo, {
        tinHieuDung,
        khiXongLuot: (luot, epsilon, soThuTu) =>
          khiCoTienTrien({
            buoc: soThuTu,
            tongBuoc: duLieu.thamSo.soLuot,
            moTa: 'Đang chơi thử từng lượt',
            soLieu: { tongDiem: luot.tongDiem, epsilon },
          }),
        ...(duLieu.moHinhCu ? { bangQBanDau: duLieu.moHinhCu.bangQ } : {}),
      });
      return Promise.resolve({ ban: duLieu.ban, luat: duLieu.luat, thamSo: duLieu.thamSo, bangQ: ket.bangQ });
    } catch (loi) {
      return Promise.reject(loi as Error);
    }
  },

  duDoan(moHinh, banBayGio) {
    try {
      return Promise.resolve({
        luot: chayThu(banBayGio, moHinh.bangQ, moHinh.luat),
        canhBao: canhBaoBanDaDoi(moHinh.ban, banBayGio),
      });
    } catch (loi) {
      return Promise.reject(loi as Error);
    }
  },

  dongGoiMoHinh(moHinh) {
    const noiDung = {
      phienBan: PHIEN_BAN_GOI,
      ban: moHinh.ban.o,
      luat: moHinh.luat,
      thamSo: moHinh.thamSo,
      bangQ: Array.from(moHinh.bangQ.gia),
    };
    return Promise.resolve({
      tep: { [TEN_TEP]: new TextEncoder().encode(JSON.stringify(noiDung)) },
      tenLop: [],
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
    // Tự chơi không giữ tensor; sổ ghi nhớ là mảng số thường.
  },
};
