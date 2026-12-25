// vi-du/du-doan.ts: bảng số liệu → cây quyết định → đoán ngày mới.
import { cayDeVe, docBang, moduleDuDoan, phanTichCot, taoHatGiong } from '@huan-luyen-may/thu-vien';

export async function hocDuDoan(tep: File, dung: AbortSignal): Promise<void> {
  // .xlsx, .xls, .csv. Lỗi có mã kèm dòng, cột.
  const bang = await docBang(new Uint8Array(await tep.arrayBuffer()), tep.name);
  console.log(phanTichCot(bang)); // kiểu từng cột, để giao diện cho chọn cột

  const duLieu = { bang, chon: { cotVao: ['Nhiệt độ', 'Mây'], cotDoan: 'Mưa' }, hatGiong: taoHatGiong() };
  const kiem = moduleDuDoan.kiemTraDuLieu(duLieu);
  if (!kiem.hopLe) return;

  const moHinh = await moduleDuDoan.huanLuyen(duLieu, () => undefined, dung);
  console.log(cayDeVe(moHinh.cay)); // các nút để vẽ cây
  console.log(moHinh.danhGia.doChinhXac, moHinh.danhGia.maTranNham); // trên 20% dòng để kiểm tra

  // Một dòng mới theo thứ tự cotVao.
  const { ketQua, duDoan } = await moduleDuDoan.duDoan(moHinh, [31, 'Nhiều']);
  if (duDoan !== null) console.log(duDoan.lop, duDoan.xacSuat, duDoan.duongDi);
  else console.log(ketQua.loi);
}
