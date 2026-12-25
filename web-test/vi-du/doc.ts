// vi-du/doc.ts: lớp và câu → học → đọc câu mới.
import { docThu, giaiPhongMoHinhDoc, huanLuyenDoc, taoHatGiong, themCau, themLop, type DuLieuDoc } from '@huan-luyen-may/thu-vien';

export async function hocDoc(dung: AbortSignal): Promise<void> {
  // Dữ liệu không bao giờ bị sửa tại chỗ: mỗi hàm trả bản mới, ném lỗi có mã khi sai (tên trùng…).
  let d: DuLieuDoc = [];
  d = themLop(d, 'Khen');
  d = themLop(d, 'Chê');
  d = themCau(d, 0, 'Món này ngon quá');
  d = themCau(d, 1, 'Dở tệ, không ăn lại');
  // … mỗi lớp cần đủ số câu tối thiểu.

  const moHinh = await huanLuyenDoc(d, { hatGiong: taoHatGiong(), tinHieuDung: dung });
  try {
    const kq = await docThu(moHinh, 'Ngon lắm');
    console.log(kq);
  } finally {
    giaiPhongMoHinhDoc(moHinh); // khi không dùng nữa
  }
}
