// vi-du/tu-choi.ts: dựng bàn cờ, học, xem xe chạy thử từng bước.
import { datO, luatMacDinh, moduleTuChoi, taoBanCo, taoHatGiong, thamSoMacDinh, type MoHinhTuChoi } from '@huan-luyen-may/thu-vien';

export async function hocTuChoi(dung: AbortSignal): Promise<MoHinhTuChoi | undefined> {
  let ban = taoBanCo(6, 6); // o[hang][cot]: 'trong' | 'vat-can' | 'xe' | 'dich'
  ban = datO(ban, { hang: 0, cot: 0 }, 'xe');
  ban = datO(ban, { hang: 5, cot: 5 }, 'dich');
  ban = datO(ban, { hang: 2, cot: 2 }, 'vat-can');
  const duLieu = { ban, luat: luatMacDinh(), thamSo: thamSoMacDinh(ban, taoHatGiong()) };

  const kiem = moduleTuChoi.kiemTraDuLieu(duLieu);
  if (!kiem.hopLe) return undefined; // ví dụ thiếu xe, thiếu đích, không có đường tới đích

  const moHinh = await moduleTuChoi.huanLuyen(duLieu, (p) => console.log(p.moTa), dung);
  // Chạy thử (epsilon 0): trả cả đường đi để giao diện vẽ hoạt ảnh từng ô.
  const { luot, canhBao } = await moduleTuChoi.duDoan(moHinh, ban);
  for (const o of luot.duong) console.log(o.hang, o.cot);
  console.log(luot.ketThuc, luot.tongDiem, canhBao?.thongBao); // canhBao: bàn đã đổi so với lúc học
  return moHinh;
}
