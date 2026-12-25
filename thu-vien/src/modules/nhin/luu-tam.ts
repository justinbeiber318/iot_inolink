/**
 * Tự lưu lớp và ảnh của Dạy máy nhìn vào kho bài trên máy (`chung/luu-tru`, NFR-06), để tải lại trang
 * giữa chừng không mất ảnh đã chụp (H.4, P57). Ảnh chỉ nằm trên máy này (BR-H06), Kết thúc thì xóa sạch
 * (BR-S03, kho tự làm).
 *
 * Mỗi ảnh một mục `nhin/anh/<mã>`, danh sách lớp một mục `nhin/lop`. Lần lưu sau chỉ ghi ảnh mới và
 * danh sách, rồi xóa ảnh không còn dùng: thứ tự này để lỡ tắt trang giữa chừng thì danh sách trên máy
 * luôn chỉ tới ảnh đã có. Dữ liệu đọc lại từ máy vẫn kiểm (có thể hỏng hay bị sửa): ảnh hỏng bị bỏ và đếm.
 */
import { z } from 'zod';
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../chung/loi.js';
import type { KhoBai } from '../../chung/luu-tru/index.js';
import type { AnhVuong } from '../../chung/nhan-anh.js';
import { themAnh, themLopAnh, type DuLieuNhin } from './du-lieu.js';

const SO = CAU_HINH.nhin;
const SO_DIEM = SO.canhAnh * SO.canhAnh * 3;
const PHIEN_BAN = 1;

export const KHOA_LOP_NHIN = 'nhin/lop';
export const TIEN_TO_ANH_NHIN = 'nhin/anh/';

const maAnh = z.string().regex(/^[A-Za-z0-9-]{1,64}$/);
const schemaDanhSach = z.strictObject({
  phienBan: z.literal(PHIEN_BAN),
  lop: z
    .array(z.strictObject({ ten: z.string().max(1000), anh: z.array(maAnh).max(SO.tongAnhToiDa * 2) }))
    .max(CAU_HINH.fileHlm.soLopToiDa),
});

export interface KetQuaKhoiPhucNhin {
  readonly duLieu: DuLieuNhin;
  /** Số ảnh trên máy bị hỏng, mất hay vượt giới hạn nên không lấy lại được. Giao diện báo cho học sinh. */
  readonly soAnhHong: number;
}

export interface BoTuLuuNhin {
  /**
   * Lưu lớp và ảnh hiện có. Gọi sau mỗi thay đổi; gọi dồn dập thì chỉ ghi bản mới nhất, không ghi chồng.
   * Lỗi (máy hết chỗ, bài đã Kết thúc) ném lỗi có mã; lần gọi sau ghi lại phần còn thiếu.
   */
  luu(duLieu: DuLieuNhin): Promise<void>;
  /** Đọc lại lớp và ảnh đã lưu, sau khi học sinh chọn Tiếp tục. Dọn ảnh không thuộc lớp nào. */
  khoiPhuc(): Promise<KetQuaKhoiPhucNhin>;
}

function kiemKhoNhin(kho: KhoBai): void {
  const tt = kho.tinhTrang();
  if (tt.loai !== 'dang-mo' || tt.chucNang !== 'nhin') {
    throw new LoiHuanLuyenMay({ ma: 'BR-S05', thongBao: 'Chưa mở bài Dạy máy nhìn để lưu ảnh. Hãy chọn Tiếp tục hoặc Bắt đầu mới.' });
  }
}

/** Mảng điểm có thể là một khúc của bộ đệm lớn hơn: chỉ ghi đúng phần của ảnh. */
const banGhi = (diem: Uint8Array): Uint8Array => (diem.byteOffset === 0 && diem.byteLength === diem.buffer.byteLength ? diem : diem.slice());

export function taoBoTuLuuNhin(kho: KhoBai): BoTuLuuNhin {
  /** Mảng điểm ảnh → mã đã ghi trên máy. Ảnh không bao giờ bị sửa tại chỗ (du-lieu.ts) nên nhớ theo mảng được. */
  const maCua = new WeakMap<Uint8Array, string>();
  /** Mã các ảnh đang có trên máy, theo những gì bộ này đã ghi hay đọc. */
  const daCo = new Set<string>();
  /** Lưu và khôi phục chạy lần lượt, không bao giờ chồng nhau. */
  let hangDoi: Promise<void> = Promise.resolve();
  let banCho: DuLieuNhin | undefined;

  /** Mã ảnh đang thật sự có trên máy. Kho có thể đã bị xóa (Bắt đầu mới, Kết thúc) mà bộ này không biết. */
  async function maTrenMay(): Promise<Set<string>> {
    const cacKhoa = await kho.cacKhoa();
    return new Set(cacKhoa.filter((k) => k.startsWith(TIEN_TO_ANH_NHIN)).map((k) => k.slice(TIEN_TO_ANH_NHIN.length)));
  }

  async function ghiBan(d: DuLieuNhin): Promise<void> {
    kiemKhoNhin(kho);
    const coTrenMay = await maTrenMay();
    for (const ma of [...daCo]) if (!coTrenMay.has(ma)) daCo.delete(ma);
    const danhSach = {
      phienBan: PHIEN_BAN,
      lop: d.map((lop) => ({
        ten: lop.ten,
        anh: lop.anh.map((a) => {
          let ma = maCua.get(a.diem);
          if (ma === undefined) {
            ma = crypto.randomUUID();
            maCua.set(a.diem, ma);
          }
          return ma;
        }),
      })),
    };
    const dangDung = new Set<string>();
    for (const [i, lop] of d.entries()) {
      for (const [k, a] of lop.anh.entries()) {
        const ma = danhSach.lop[i]!.anh[k]!;
        dangDung.add(ma);
        if (daCo.has(ma)) continue;
        await kho.ghi(TIEN_TO_ANH_NHIN + ma, banGhi(a.diem));
        daCo.add(ma);
      }
    }
    await kho.ghi(KHOA_LOP_NHIN, danhSach);
    for (const ma of [...daCo]) {
      if (dangDung.has(ma)) continue;
      await kho.xoa(TIEN_TO_ANH_NHIN + ma);
      daCo.delete(ma);
    }
  }

  async function docLai(): Promise<KetQuaKhoiPhucNhin> {
    kiemKhoNhin(kho);
    const coTrenMay = await maTrenMay();
    const doc = schemaDanhSach.safeParse(await kho.doc(KHOA_LOP_NHIN));
    let duLieu: DuLieuNhin = [];
    let soAnhHong = 0;
    let tong = 0;
    const daNhan = new Set<string>();
    for (const lop of doc.success ? doc.data.lop : []) {
      try {
        duLieu = themLopAnh(duLieu, lop.ten);
      } catch {
        soAnhHong += lop.anh.length; // tên trống hay trùng: bỏ cả lớp
        continue;
      }
      const anh: AnhVuong[] = [];
      for (const ma of lop.anh) {
        const diem = tong >= SO.tongAnhToiDa || !coTrenMay.has(ma) ? undefined : await kho.doc(TIEN_TO_ANH_NHIN + ma);
        if (!(diem instanceof Uint8Array) || diem.length !== SO_DIEM) {
          soAnhHong += 1;
          continue;
        }
        daNhan.add(ma);
        maCua.set(diem, ma);
        anh.push({ canh: SO.canhAnh, diem });
        tong += 1;
      }
      if (anh.length > 0) duLieu = themAnh(duLieu, duLieu.length - 1, anh);
    }
    // Ảnh không thuộc lớp nào (danh sách hỏng, ảnh hỏng, lần lưu trước bị ngắt) thì dọn đi.
    for (const ma of coTrenMay) {
      if (daNhan.has(ma)) daCo.add(ma);
      else await kho.xoa(TIEN_TO_ANH_NHIN + ma);
    }
    return { duLieu, soAnhHong };
  }

  return {
    luu(duLieu) {
      banCho = duLieu;
      const lan = hangDoi.then(async () => {
        const ban = banCho;
        banCho = undefined;
        if (ban === undefined) return; // Lần trước đã ghi bản mới nhất rồi.
        try {
          await ghiBan(ban);
        } catch (loi) {
          // Ghi hỏng: giữ bản này cho lần gọi sau (nếu chưa có bản mới hơn). Bài đã Kết thúc hay đổi bài
          // (BR-S05) thì không giữ ảnh trong bộ nhớ nữa: ghi lại cũng không được.
          if (!(loi instanceof LoiHuanLuyenMay && loi.ma === 'BR-S05')) banCho ??= ban;
          throw loi;
        }
      });
      hangDoi = lan.catch(() => undefined);
      return lan;
    },

    khoiPhuc() {
      const lan = hangDoi.then(docLai);
      hangDoi = lan.then(
        () => undefined,
        () => undefined,
      );
      return lan;
    },
  };
}
