/**
 * Bàn cờ của Dạy máy tự chơi (BA mục 8, UC-C1): lưới ô trống, vật cản, một xe, một đích (BR-C01,
 * BR-C02). Kiểm tra có đường tới đích và chỉ ra vật cản đang chặn (UC-C3 bước 4, luồng 4a, P32).
 * Hàm TypeScript thuần, không sửa bàn cũ.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { ketQuaKiemTra, type KetQuaKiemTra } from '../../chung/khuon-module.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from '../../chung/loi.js';

export type LoaiO = 'trong' | 'vat-can' | 'xe' | 'dich';

/** `o[hang][cot]`, hàng 0 ở trên, cột 0 bên trái. */
export interface BanCo {
  readonly o: readonly (readonly LoaiO[])[];
}

export interface ViTri {
  readonly hang: number;
  readonly cot: number;
}

export interface KetQuaKiemTraBanCo extends KetQuaKiemTra {
  /** Đường ngắn nhất từ xe tới đích, gồm cả hai đầu; `null` khi không có. */
  readonly duongDi: readonly ViTri[] | null;
  /** Luồng 4a: vật cản để giao diện tô. Rỗng khi có đường. */
  readonly vatCanChan: readonly ViTri[];
}

const { canhBan } = CAU_HINH.tuChoi;
const HUONG: readonly ViTri[] = [
  { hang: -1, cot: 0 },
  { hang: 1, cot: 0 },
  { hang: 0, cot: -1 },
  { hang: 0, cot: 1 },
];
const TEN_LOAI: Readonly<Record<'xe' | 'dich', string>> = { xe: 'xe', dich: 'đích' };

const canhHopLe = (n: number) => Number.isInteger(n) && n >= canhBan.nhoNhat && n <= canhBan.lonNhat;
const loiKichThuoc = (): LoiDuLieu => ({
  ma: 'BR-C01',
  thongBao: `Bàn cờ phải có mỗi cạnh từ ${canhBan.nhoNhat} đến ${canhBan.lonNhat} ô.`,
});

/** Bàn trống `soHang` × `soCot`. Ngoài giới hạn BR-C01 thì ném lỗi. */
export function taoBanCo(soHang: number, soCot: number): BanCo {
  if (!canhHopLe(soHang) || !canhHopLe(soCot)) throw new LoiHuanLuyenMay(loiKichThuoc());
  return { o: Array.from({ length: soHang }, () => Array<LoaiO>(soCot).fill('trong')) };
}

/** Đặt một ô (kéo thả, UC-C1). Đặt xe hay đích thì cái cũ thành ô trống, nên luôn chỉ có một. */
export function datO(ban: BanCo, viTri: ViTri, loai: LoaiO): BanCo {
  if (ban.o[viTri.hang]?.[viTri.cot] === undefined) {
    throw new LoiHuanLuyenMay({ ma: 'UC-C1', thongBao: 'Ô này nằm ngoài bàn cờ.' });
  }
  return {
    o: ban.o.map((dong, hang) =>
      dong.map((o, cot) => {
        if (hang === viTri.hang && cot === viTri.cot) return loai;
        return (loai === 'xe' || loai === 'dich') && o === loai ? 'trong' : o;
      }),
    ),
  };
}

export function kiemTraBanCo(ban: BanCo): KetQuaKiemTraBanCo {
  const khongCo = { duongDi: null, vatCanChan: [] };
  const soHang = ban.o.length;
  const soCot = ban.o[0]?.length ?? 0;
  if (!canhHopLe(soHang) || !canhHopLe(soCot) || ban.o.some((dong) => dong.length !== soCot)) {
    return { ...ketQuaKiemTra([loiKichThuoc()]), ...khongCo };
  }

  const loi: LoiDuLieu[] = [];
  for (const loai of ['xe', 'dich'] as const) {
    const so = timO(ban, loai).length;
    if (so === 0) loi.push({ ma: 'BR-C02', thongBao: `Bàn cờ chưa có ${TEN_LOAI[loai]}.` });
    if (so > 1) loi.push({ ma: 'BR-C02', thongBao: `Bàn cờ có ${so} ${TEN_LOAI[loai]}, chỉ được 1.` });
  }
  const [xe] = timO(ban, 'xe');
  const [dich] = timO(ban, 'dich');
  if (loi.length > 0 || xe === undefined || dich === undefined) return { ...ketQuaKiemTra(loi), ...khongCo };

  const duongDi = timDuong(ban, xe, dich);
  if (duongDi !== null) return { ...ketQuaKiemTra([]), duongDi, vatCanChan: [] };
  return {
    ...ketQuaKiemTra([{ ma: 'UC-C3', thongBao: 'Xe không có đường tới đích. Hãy bỏ bớt vật cản đang chặn.' }]),
    duongDi: null,
    vatCanChan: vatCanDangChan(ban, xe, dich),
  };
}

/** Các ô thuộc một loại, theo thứ tự hàng rồi cột. */
export function timO(ban: BanCo, loai: LoaiO): ViTri[] {
  return ban.o.flatMap((dong, hang) => dong.flatMap((o, cot) => (o === loai ? [{ hang, cot }] : [])));
}

const khoa = (v: ViTri) => `${v.hang},${v.cot}`;
const diQua = (ban: BanCo, v: ViTri) => {
  const o = ban.o[v.hang]?.[v.cot];
  return o !== undefined && o !== 'vat-can';
};
const keBen = (v: ViTri) => HUONG.map((h) => ({ hang: v.hang + h.hang, cot: v.cot + h.cot }));

/** Tìm theo chiều rộng: đường ngắn nhất theo 4 hướng, không qua vật cản. */
function timDuong(ban: BanCo, tu: ViTri, toi: ViTri): ViTri[] | null {
  const truoc = new Map<string, ViTri | null>([[khoa(tu), null]]);
  const hangCho: ViTri[] = [tu];
  for (let i = 0; i < hangCho.length; i++) {
    const v = hangCho[i];
    if (v === undefined) break;
    if (v.hang === toi.hang && v.cot === toi.cot) {
      const duong: ViTri[] = [];
      for (let o: ViTri | null | undefined = v; o; o = truoc.get(khoa(o))) duong.unshift(o);
      return duong;
    }
    for (const ke of keBen(v)) {
      if (diQua(ban, ke) && !truoc.has(khoa(ke))) {
        truoc.set(khoa(ke), v);
        hangCho.push(ke);
      }
    }
  }
  return null;
}

/** Các ô đi tới được từ `tu`. */
function vungDiDuoc(ban: BanCo, tu: ViTri): Set<string> {
  const da = new Set([khoa(tu)]);
  const hangCho = [tu];
  for (let v = hangCho.pop(); v; v = hangCho.pop()) {
    for (const ke of keBen(v)) {
      if (diQua(ban, ke) && !da.has(khoa(ke))) {
        da.add(khoa(ke));
        hangCho.push(ke);
      }
    }
  }
  return da;
}

/**
 * P32: vật cản đang chặn là vật cản mà bỏ riêng nó thì xe có đường (kề vùng xe đi được và kề vùng
 * quanh đích). Tường dày, bỏ một cái chưa đủ, thì là các vật cản bao quanh vùng xe đi được.
 */
function vatCanDangChan(ban: BanCo, xe: ViTri, dich: ViTri): ViTri[] {
  const vungXe = vungDiDuoc(ban, xe);
  const vungDich = vungDiDuoc(ban, dich);
  const keVung = (v: ViTri, vung: Set<string>) => keBen(v).some((ke) => vung.has(khoa(ke)));
  const vatCan = timO(ban, 'vat-can');
  const boLaThong = vatCan.filter((v) => keVung(v, vungXe) && keVung(v, vungDich));
  return boLaThong.length > 0 ? boLaThong : vatCan.filter((v) => keVung(v, vungXe));
}
