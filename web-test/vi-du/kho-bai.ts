// vi-du/kho-bai.ts: tự lưu bài trên máy, hỏi Tiếp tục hay Bắt đầu mới, Kết thúc.
import { moKho, taoBoTuLuuNhin, type BoTuLuuNhin, type DuLieuNhin, type KhoBai } from '@huan-luyen-may/thu-vien';

export interface BaiNhin {
  readonly kho: KhoBai;
  /** Tạo một lần cho mỗi bài rồi dùng lại: bộ nhớ ảnh nào đã ghi để lần sau chỉ ghi ảnh mới. */
  readonly boLuu: BoTuLuuNhin;
  readonly duLieu: DuLieuNhin;
}

export async function moBaiNhin(hoiTiepTuc: (suDungLuc: Date) => boolean): Promise<BaiNhin> {
  // Vùng mặc định là máy dùng chung (bài cũ tự xóa sau 4 giờ). Có tài khoản thì truyền vùng riêng.
  const kho = await moKho();
  const tt = kho.tinhTrang();
  const boLuu = taoBoTuLuuNhin(kho);
  if (tt.loai === 'co-bai-cu' && tt.chucNang === 'nhin' && hoiTiepTuc(tt.suDungLuc)) {
    await kho.tiepTuc();
    const { duLieu, soAnhHong } = await boLuu.khoiPhuc();
    if (soAnhHong > 0) console.warn(`${soAnhHong} ảnh không lấy lại được`);
    return { kho, boLuu, duLieu };
  }
  await kho.batDauMoi('nhin'); // xóa bài cũ (nếu có)
  return { kho, boLuu, duLieu: [] };
}

/** Gọi sau mỗi lần học sinh thêm, xóa ảnh hay lớp. Gọi dồn dập thì chỉ ghi bản mới nhất. */
export function tuLuu(bai: BaiNhin, duLieu: DuLieuNhin): void {
  bai.boLuu.luu(duLieu).catch((loi: unknown) => console.warn('Chưa lưu được', loi)); // NFR-06: máy hết chỗ
}

/** Nút Kết thúc. */
export async function ketThuc(kho: KhoBai, hoiThoatKhongLuu: () => boolean): Promise<void> {
  const canhBao = await kho.kiemTraTruocKhiKetThuc(); // 'khong' | 'chua-luu' | 'chua-xuat-mau'
  if (canhBao === 'chua-luu' && !hoiThoatKhongLuu()) return;
  await kho.ketThuc(); // xóa mẫu, bản nháp, object URL đã ghi nhớ
}
