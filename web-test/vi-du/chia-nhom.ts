// vi-du/chia-nhom.ts: bảng số → K-means → tâm từng vòng để vẽ hoạt ảnh, xếp mẫu mới.
import { docBang, moduleChiaNhom, taoHatGiong } from '@huan-luyen-may/thu-vien';

export async function chiaNhomBang(tep: File, dung: AbortSignal): Promise<void> {
  const bang = await docBang(new Uint8Array(await tep.arrayBuffer()), tep.name);
  const chon = { cot: ['Chiều cao', 'Cân nặng'] };

  const duLieu = { bang, chon, k: 3, hatGiong: taoHatGiong() };
  const kiem = moduleChiaNhom.kiemTraDuLieu(duLieu);
  if (!kiem.hopLe) return;

  const ket = await moduleChiaNhom.huanLuyen(duLieu, () => undefined, dung);
  console.log(ket.nhan, ket.cacVong, ket.toaDo); // nhóm từng dòng, tâm từng vòng, tọa độ 2D (PCA) để vẽ
  const { xep } = await moduleChiaNhom.duDoan(ket, [160, 50]);
  console.log(xep);
}
