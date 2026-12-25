// vi-du/huan-luyen.ts: một vòng học cho mọi chức năng, dùng phiên huấn luyện.
import { moduleDoc, taoHatGiong, taoPhienHuanLuyen, type DuLieuDoc } from '@huan-luyen-may/thu-vien';

const phien = taoPhienHuanLuyen(moduleDoc, {
  khiDoiTrangThai: (t) => console.log('Trạng thái:', t), // 'nghi' | 'dang-chay' | 'dang-dung'
});
const hatGiong = taoHatGiong(); // lưu cùng bài để học lại ra cùng kết quả

export async function hoc(duLieu: DuLieuDoc): Promise<void> {
  const kiem = moduleDoc.kiemTraDuLieu({ duLieu, hatGiong });
  if (!kiem.hopLe) {
    for (const l of kiem.loi) console.log(l.ma, l.thongBao); // hiện cùng lúc mọi lỗi
    return;
  }
  // Học xong thì mô hình mới thay mô hình cũ; bấm Dừng hay lỗi thì giữ mô hình cũ.
  await phien.huanLuyen({ duLieu, hatGiong }, (p) => console.log(`${p.buoc}/${p.tongBuoc}`, p.moTa, p.soLieu));
}

export const bamDung = (): void => phien.dung();

export async function thu(cau: string): Promise<void> {
  const moHinh = phien.moHinh();
  if (moHinh === undefined) return;
  const kq = await moduleDoc.duDoan(moHinh, cau);
  console.log(kq);
}

/** Kết thúc bài: dừng việc đang chạy, giải phóng mô hình (tensor) ngay. */
export const ketThucHoc = (): Promise<void> => phien.dong();
