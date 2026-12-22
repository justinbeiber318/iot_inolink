## 11. Yêu cầu phi chức năng

Ưu tiên hàng đầu là chạy ổn định trên mọi máy của học sinh, kể cả máy cũ không có GPU. Yêu cầu phi chức năng là những yêu cầu về chất lượng (ổn định, tốc độ, bảo mật…) chứ không phải tính năng.

| Mã     | Nhóm           | Yêu cầu                                                                                                                                                                                          |
|--------|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| NFR-01 | Tương thích    | Chạy trên Chrome, Edge, Firefox, Safari bản hiện hành; máy không có GPU vẫn chạy được bằng WASM                                                                                                  |
| NFR-02 | Ổn định        | Tự chuyển backend theo thứ tự WebGPU → WebGL → WASM khi backend trước lỗi                                                                                                                        |
| NFR-03 | Ổn định        | Không rò bộ nhớ: mọi tensor được xóa bằng tf.tidy() hoặc dispose(); số tensor không tăng mãi khi dùng lâu                                                                                        |
| NFR-04 | Trải nghiệm    | Huấn luyện không làm đơ trang; luôn có thanh tiến độ và nút Dừng                                                                                                                                 |
| NFR-05 | Trải nghiệm    | Kiểm tra cấu hình máy khi mở trang; máy không đủ điều kiện thì báo rõ, không để sập giữa chừng                                                                                                   |
| NFR-06 | Trải nghiệm    | Trong một buổi học, mẫu và mô hình được tự lưu vào IndexedDB nên tải lại trang hay lỡ đóng tab không mất bài. Khi kết thúc buổi học, ứng dụng nhắc xuất file rồi xóa dữ liệu trên máy (mục 10.6) |
| NFR-07 | Trải nghiệm    | Giao diện và thông báo lỗi bằng tiếng Việt, học sinh đọc hiểu được                                                                                                                               |
| NFR-08 | Bảo mật        | Toàn bộ trang chạy trên HTTPS (bắt buộc để dùng camera, micro)                                                                                                                                   |
| NFR-09 | Quyền riêng tư | Ảnh, tiếng ghi âm và bảng số liệu của học sinh xử lý trên máy; chỉ lên server khi học sinh chủ động lưu kèm dữ liệu mẫu                                                                          |
| NFR-10 | Bảo mật        | File nhập vào được coi là không đáng tin: giới hạn dung lượng, kiểm tra cấu trúc, không chạy code trong file                                                                                     |
| NFR-11 | Vận hành       | File mô hình nền lưu trên server công ty và được lưu đệm trên máy học sinh; không phụ thuộc trang ngoài                                                                                          |
| NFR-12 | Vận hành       | Khóa một phiên bản TF.js cho mọi chức năng, không tự nâng cấp                                                                                                                                    |
| NFR-13 | Vận hành       | Lỗi trên máy học sinh tự gửi về Sentry, kèm trình duyệt và backend TF.js đang chạy                                                                                                               |
| NFR-14 | Mở rộng        | Thêm chức năng mới chỉ cần thêm module theo khuôn chung; đổi thư viện học máy chỉ sửa lớp ML trung gian                                                                                          |
| NFR-15 | Kiểm thử       | Thử trên máy thật: máy phòng tin học cũ, Chromebook, iPad, điện thoại Android                                                                                                                    |
