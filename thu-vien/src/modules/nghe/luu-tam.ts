/**
 * Tự lưu lớp và mẫu tiếng của Dạy máy nghe vào kho bài trên máy (`chung/luu-tru`, NFR-06), để tải lại trang
 * giữa chừng không mất mẫu đã ghi (P66, như Nhìn P59). Tiếng chỉ nằm trên máy này (BR-N07), Kết thúc thì
 * xóa sạch (BR-S03, kho tự làm).
 *
 * Mỗi mẫu một mục `nghe/mau/<mã>` (16.000 số thực), danh sách lớp một mục `nghe/lop`. Lần lưu sau chỉ ghi
 * mẫu mới và danh sách, rồi xóa mẫu không còn dùng: thứ tự này để lỡ tắt trang giữa chừng thì danh sách
 * trên máy luôn chỉ tới mẫu đã có. Dữ liệu đọc lại từ máy vẫn kiểm (có thể hỏng hay bị sửa): mẫu hỏng bị
 * bỏ và đếm; lớp "Tiếng ồn nền" luôn có (BR-N01).
 */
import { z } from 'zod';
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../chung/loi.js';
import type { KhoBai } from '../../chung/luu-tru/index.js';
import type { DoanAm } from './cat-mau.js';
import { laLopNen, taoDuLieuNghe, themLopAm, themMauAm, type DuLieuNghe } from './du-lieu.js';

const SO = CAU_HINH.nghe;
const SO_DIEM = SO.tanSoLayMau * SO.doDaiMauGiay;
/**
 * Phiên bản danh sách lớp trên máy. Bản khác bị coi là hỏng và mọi mẫu bị dọn: khi tăng thì phải viết hàm
 * chuyển bản cũ trước (quy tắc 6), kẻo bản nâng cấp xóa sạch mẫu của học sinh.
 */
const PHIEN_BAN = 1;

export const KHOA_LOP_NGHE = 'nghe/lop';
export const TIEN_TO_MAU_NGHE = 'nghe/mau/';

const maMau = z.string().regex(/^[A-Za-z0-9-]{1,64}$/);
const schemaDanhSach = z.strictObject({
  phienBan: z.literal(PHIEN_BAN),
  lop: z
    .array(z.strictObject({ ten: z.string().max(1000), mau: z.array(maMau).max(SO.tongMauToiDa * 2) }))
    .max(CAU_HINH.fileHlm.soLopToiDa),
});

export interface KetQuaKhoiPhucNghe {
  /** Luôn có lớp "Tiếng ồn nền" (BR-N01): danh sách hỏng thì là bài mới, thiếu lớp nền thì thêm vào đầu. */
  readonly duLieu: DuLieuNghe;
  /** Số mẫu trên máy bị hỏng, mất hay vượt giới hạn nên không lấy lại được. Giao diện báo cho học sinh. */
  readonly soMauHong: number;
}

export interface BoTuLuuNghe {
  /**
   * Lưu lớp và mẫu hiện có. Gọi sau mỗi thay đổi; gọi dồn dập thì chỉ ghi bản mới nhất, không ghi chồng.
   * Lỗi (máy hết chỗ, bài đã Kết thúc) ném lỗi có mã; lần gọi sau ghi lại phần còn thiếu.
   */
  luu(duLieu: DuLieuNghe): Promise<void>;
  /** Đọc lại lớp và mẫu đã lưu, sau khi học sinh chọn Tiếp tục. Dọn mẫu không thuộc lớp nào. */
  khoiPhuc(): Promise<KetQuaKhoiPhucNghe>;
}

function kiemKhoNghe(kho: KhoBai): void {
  const tt = kho.tinhTrang();
  if (tt.loai !== 'dang-mo' || tt.chucNang !== 'nghe') {
    throw new LoiHuanLuyenMay({ ma: 'BR-S05', thongBao: 'Chưa mở bài Dạy máy nghe để lưu mẫu. Hãy chọn Tiếp tục hoặc Bắt đầu mới.' });
  }
}

/** Mảng tiếng có thể là một khúc của bộ đệm lớn hơn: chỉ ghi đúng phần của mẫu. */
const banGhi = (diem: Float32Array): Float32Array => (diem.byteOffset === 0 && diem.byteLength === diem.buffer.byteLength ? diem : diem.slice());

export function taoBoTuLuuNghe(kho: KhoBai): BoTuLuuNghe {
  /** Mảng tiếng → mã đã ghi trên máy. Mẫu không bao giờ bị sửa tại chỗ (du-lieu.ts) nên nhớ theo mảng được. */
  const maCua = new WeakMap<Float32Array, string>();
  /** Mã các mẫu đang có trên máy, theo những gì bộ này đã ghi hay đọc. */
  const daCo = new Set<string>();
  /** Lưu và khôi phục chạy lần lượt, không bao giờ chồng nhau. */
  let hangDoi: Promise<void> = Promise.resolve();
  let banCho: DuLieuNghe | undefined;

  /** Mã mẫu đang thật sự có trên máy. Kho có thể đã bị xóa (Bắt đầu mới, Kết thúc) mà bộ này không biết. */
  async function maTrenMay(): Promise<Set<string>> {
    const cacKhoa = await kho.cacKhoa();
    return new Set(cacKhoa.filter((k) => k.startsWith(TIEN_TO_MAU_NGHE)).map((k) => k.slice(TIEN_TO_MAU_NGHE.length)));
  }

  async function ghiBan(d: DuLieuNghe): Promise<void> {
    kiemKhoNghe(kho);
    const coTrenMay = await maTrenMay();
    for (const ma of [...daCo]) if (!coTrenMay.has(ma)) daCo.delete(ma);
    const danhSach = {
      phienBan: PHIEN_BAN,
      lop: d.map((lop) => ({
        ten: lop.ten,
        mau: lop.mau.map((a) => {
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
      for (const [k, a] of lop.mau.entries()) {
        const ma = danhSach.lop[i]!.mau[k]!;
        dangDung.add(ma);
        if (daCo.has(ma)) continue;
        await kho.ghi(TIEN_TO_MAU_NGHE + ma, banGhi(a.diem));
        daCo.add(ma);
      }
    }
    await kho.ghi(KHOA_LOP_NGHE, danhSach);
    for (const ma of [...daCo]) {
      if (dangDung.has(ma)) continue;
      await kho.xoa(TIEN_TO_MAU_NGHE + ma);
      daCo.delete(ma);
    }
  }

  async function docLai(): Promise<KetQuaKhoiPhucNghe> {
    kiemKhoNghe(kho);
    const coTrenMay = await maTrenMay();
    const doc = schemaDanhSach.safeParse(await kho.doc(KHOA_LOP_NGHE));
    let duLieu: DuLieuNghe = [];
    let soMauHong = 0;
    let tong = 0;
    const daNhan = new Set<string>();
    for (const lop of doc.success ? doc.data.lop : []) {
      try {
        duLieu = themLopAm(duLieu, lop.ten);
      } catch {
        soMauHong += lop.mau.length; // tên trống hay trùng: bỏ cả lớp
        continue;
      }
      const mau: DoanAm[] = [];
      for (const ma of lop.mau) {
        const diem = tong >= SO.tongMauToiDa || !coTrenMay.has(ma) ? undefined : await kho.doc(TIEN_TO_MAU_NGHE + ma);
        if (!(diem instanceof Float32Array) || diem.length !== SO_DIEM) {
          soMauHong += 1;
          continue;
        }
        daNhan.add(ma);
        maCua.set(diem, ma);
        mau.push({ diem });
        tong += 1;
      }
      if (mau.length > 0) duLieu = themMauAm(duLieu, duLieu.length - 1, mau);
    }
    // BR-N01: lớp nền luôn có. Danh sách hỏng hay rỗng thì là bài mới; thiếu lớp nền thì thêm vào đầu. Đã đủ
    // số lớp tối đa thì bỏ lớp cuối cho có chỗ, kẻo lần lưu sau ghi danh sách quá cỡ và lần đọc kế tiếp mất hết.
    if (!duLieu.some((l) => laLopNen(l.ten))) {
      if (duLieu.length >= CAU_HINH.fileHlm.soLopToiDa) {
        soMauHong += duLieu.at(-1)?.mau.length ?? 0;
        duLieu = duLieu.slice(0, -1);
        daNhan.clear();
        for (const lop of duLieu) for (const m of lop.mau) daNhan.add(maCua.get(m.diem) ?? '');
      }
      duLieu = [...taoDuLieuNghe(), ...duLieu];
    }
    // Mẫu không thuộc lớp nào (danh sách hỏng, mẫu hỏng, lần lưu trước bị ngắt) thì dọn đi.
    for (const ma of coTrenMay) {
      if (daNhan.has(ma)) daCo.add(ma);
      else await kho.xoa(TIEN_TO_MAU_NGHE + ma);
    }
    return { duLieu, soMauHong };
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
          // (BR-S05) thì không giữ mẫu trong bộ nhớ nữa: ghi lại cũng không được.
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
