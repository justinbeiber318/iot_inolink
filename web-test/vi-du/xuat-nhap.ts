// vi-du/xuat-nhap.ts: xuất và nhập file .hlm, giống nhau cho mọi chức năng.
import { docFileHlm, moduleNhin, taoFileHlm, type MoHinhNhin } from '@huan-luyen-may/thu-vien';

export async function xuat(moHinh: MoHinhNhin): Promise<Blob> {
  const goi = await moduleNhin.dongGoiMoHinh(moHinh); // kèm thông số tiền xử lý, không kèm ảnh
  const file = await taoFileHlm({ chucNang: 'nhin', goi });
  return new Blob([file as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' });
}

/** File chọn từ máy hay tải về từ máy chủ đều không đáng tin: luôn mở bằng docFileHlm. */
export async function nhap(tep: File): Promise<MoHinhNhin> {
  const duLieu = new Uint8Array(await tep.arrayBuffer());
  // Có chucNang thì file của chức năng khác bị từ chối (BR-X07).
  const ket = await docFileHlm(duLieu, { chucNang: 'nhin' });
  return moduleNhin.moGoiMoHinh(ket.goi); // lỗi có mã: BR-X01, BR-X02, BR-X06…
}
