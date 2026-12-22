## 12. Lộ trình và vấn đề còn mở

Làm phần nền móng dùng chung trước, rồi mới làm 4 chức năng, để cả 4 cắm vào cùng một khuôn ngay từ đầu. Mỗi giai đoạn có điều kiện hoàn thành rõ ràng trước khi sang giai đoạn sau; thời gian cụ thể chốt cùng sếp.

### 12.1 Các giai đoạn

| Giai đoạn             | Nội dung                                                                                                                                                                                                    | Điều kiện hoàn thành                                     |
|-----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------|
| 1\. Nền móng          | Lớp ML trung gian (tự chuyển backend, dọn bộ nhớ); khuôn module chung; định dạng .hlm và xuất / nhập; tự lưu IndexedDB; bọc Dạy máy nhìn vào khuôn chung (không sửa logic)                                  | Dạy máy nhìn chạy qua lớp trung gian và xuất / nhập được |
| 2\. Bốn chức năng     | Thứ tự đề xuất: Tự chơi → Dự đoán → Chia nhóm → Nghe. Hai chức năng đầu không cần TF.js nên ít rủi ro, giúp kiểm chứng khuôn chung sớm; Nghe phức tạp nhất (xử lý âm thanh thời gian thực) nên làm sau cùng | Mỗi chức năng đạt đủ tiêu chí nghiệm thu ở mục 6–9       |
| 3\. Đưa vào dùng thật | Sentry, Docker, CI/CD, kiểm thử Playwright, thử trên máy thật ở phòng tin học                                                                                                                               | Đạt đủ yêu cầu phi chức năng ở mục 11                    |
| 4\. Mở rộng           | PWA → app Capacitor / Tauri; CDN; Redis; huấn luyện trên server cho máy quá yếu                                                                                                                             | Theo kế hoạch sản phẩm                                   |

### 12.2 Vấn đề còn mở

| Vấn đề                                                           | Ảnh hưởng tới                                     |
|------------------------------------------------------------------|---------------------------------------------------|
| Dạy máy đọc hiện dùng mô hình gì, chạy ở đâu?                    | Nội dung file xuất của Dạy máy đọc (mục 10.2)     |
| Có vai trò giáo viên không (giao bài, xem dự án của học sinh)?   | Tác nhân, use case, bảng dữ liệu, phân quyền      |
| Đăng nhập dùng hệ thống tài khoản chung của công ty hay làm mới? | Backend, bảng users                               |
| Giao diện hiện tại đang dùng framework gì?                       | Giữ hay dùng React (mục 3.1)                      |
| Chốt các con số “đề xuất” trong quy tắc nghiệp vụ                | Số mẫu tối thiểu, kích thước lưới, số nhóm tối đa |
| Thiết bị mục tiêu và thời gian huấn luyện chấp nhận được         | Tiêu chí nghiệm thu hiệu năng                     |
| App là điện thoại, máy tính hay cả hai? Làm cái nào trước?       | Giai đoạn 4: Capacitor hay Tauri                  |
| Chốt tên đuôi file (đang dùng tạm .hlm)                          | Định dạng xuất / nhập                             |
