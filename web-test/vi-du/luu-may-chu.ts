// vi-du/luu-may-chu.ts: lưu bài lên máy chủ qua đường dẫn cùng gốc (Nginx gắn khóa API).
import { docFileHlm, taoKhachLuuBai } from '@huan-luyen-may/thu-vien';

const khach = taoKhachLuuBai({ duongDanGoc: '/api/luu-bai/v1' });

export async function luuLenMayChu(file: Uint8Array, maCu?: string): Promise<string> {
  const bai = maCu === undefined ? await khach.luuMoi(file) : await khach.ghiDe(maCu, file);
  return bai.ma; // web thật lưu mã này cùng tài khoản học sinh
}

export async function moTuMayChu(ma: string): Promise<void> {
  const file = await khach.mo(ma);
  const ket = await docFileHlm(file, { chucNang: 'nhin' }); // vẫn phải kiểm như file lạ
  console.log(ket.manifest.feature, ket.manifest.classes);
}

export const xoaTrenMayChu = (ma: string): Promise<void> => khach.xoa(ma);
