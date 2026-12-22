/**
 * Bản đồ trí nhớ (UC-C4) và cảnh báo bàn cờ đã đổi sau huấn luyện (UC-C5 luồng 7a). Hàm TypeScript
 * thuần. Mũi tên chọn theo đúng quy tắc của chạy thử (điểm cao nhất, hòa thì hướng đầu theo thứ tự
 * lên, xuống, trái, phải), nên đi theo mũi tên từ xe là đúng đường xe chạy thử.
 */
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';
import type { BanCo, ViTri } from './ban-co.js';
import { CAC_HUONG, type BangQ, type Huong } from './q-learning.js';

/** Một ô trên bản đồ: hướng nên đi và điểm của hướng đó; `null` khi là vật cản, đích, hay ô chưa học. */
export interface OTriNho {
  readonly huong: Huong | null;
  readonly diem: number | null;
}

const KHONG_CO: OTriNho = { huong: null, diem: null };

export function banDoTriNho(ban: BanCo, bangQ: BangQ): readonly (readonly OTriNho[])[] {
  if (bangQ.soHang !== ban.o.length || bangQ.soCot !== ban.o[0]?.length) {
    throw new LoiHuanLuyenMay({ ma: 'UC-C4', thongBao: 'Sổ ghi nhớ là của bàn cờ khác kích thước.' });
  }
  return ban.o.map((dong, hang) =>
    dong.map((loai, cot): OTriNho => {
      if (loai === 'vat-can' || loai === 'dich') return KHONG_CO;
      const goc = (hang * bangQ.soCot + cot) * CAC_HUONG.length;
      const q = CAC_HUONG.map((_h, a) => bangQ.gia[goc + a] ?? 0);
      if (q.every((x) => x === 0)) return KHONG_CO; // xe chưa từng đi qua ô này
      const max = Math.max(...q);
      return { huong: CAC_HUONG[q.indexOf(max)] ?? null, diem: max };
    }),
  );
}

export interface ThayDoiBan {
  readonly khacKichThuoc: boolean;
  /** Các ô khác nhau giữa bàn lúc học và bàn bây giờ, theo thứ tự hàng rồi cột. */
  readonly oDaDoi: readonly ViTri[];
}

export function soSanhBan(banLucHoc: BanCo, banBayGio: BanCo): ThayDoiBan {
  const khacKichThuoc =
    banLucHoc.o.length !== banBayGio.o.length || banLucHoc.o.some((dong, i) => dong.length !== banBayGio.o[i]?.length);
  if (khacKichThuoc) return { khacKichThuoc, oDaDoi: [] };
  const oDaDoi = banLucHoc.o.flatMap((dong, hang) =>
    dong.flatMap((loai, cot) => (banBayGio.o[hang]?.[cot] === loai ? [] : [{ hang, cot }])),
  );
  return { khacKichThuoc, oDaDoi };
}

/** BA 7a: bàn đổi sau huấn luyện thì nhắc sổ cũ không còn đúng. Không đổi thì `null`. */
export function canhBaoBanDaDoi(banLucHoc: BanCo, banBayGio: BanCo): LoiDuLieu | null {
  const { khacKichThuoc, oDaDoi } = soSanhBan(banLucHoc, banBayGio);
  if (khacKichThuoc) {
    return { ma: 'UC-C5', thongBao: 'Bàn cờ đã đổi kích thước. Sổ ghi nhớ cũ không dùng được, hãy huấn luyện lại từ đầu.' };
  }
  if (oDaDoi.length === 0) return null;
  return {
    ma: 'UC-C5',
    thongBao: `Bàn cờ đã đổi ${oDaDoi.length} ô sau lần huấn luyện. Sổ ghi nhớ cũ có thể không còn đúng, hãy huấn luyện tiếp.`,
  };
}
