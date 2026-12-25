// vi-du/loi.ts: mọi lỗi của thư viện có mã và câu tiếng Việt cho học sinh.
import { baoCaoLoi, LoiHuanLuyenMay } from '@huan-luyen-may/thu-vien';

export function hienLoi(loi: unknown, o: HTMLElement): void {
  if (loi instanceof LoiHuanLuyenMay) {
    if (loi.ma === 'DA-DUNG') return; // học sinh bấm Dừng: không phải lỗi
    o.textContent = loi.thongBao; // ví dụ "Lớp Vỗ tay còn thiếu 3 mẫu"; viTri cho biết lớp, dòng, mẫu nào
  } else {
    o.textContent = 'Có lỗi lạ, hãy thử lại.';
  }
  // Gửi về hệ thống theo dõi lỗi: chỉ gửi baoCaoLoi(...), không bao giờ gửi loi.message.
  console.error(baoCaoLoi(loi));
}
