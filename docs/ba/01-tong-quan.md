## 1. Tổng quan

Giai đoạn này bổ sung 4 chức năng còn thiếu vào nền tảng Huấn luyện máy: Dạy máy nghe, Dạy máy dự đoán, Dạy máy tự chơi, Dạy máy tự chia nhóm. Kèm theo là tính năng xuất/nhập mô hình dùng chung. Toàn bộ việc huấn luyện chạy ngay trên máy học sinh bằng TensorFlow.js, giống chức năng Dạy máy nhìn đang có.

**Mục tiêu sản phẩm:** học sinh tự tay trải nghiệm cả 3 kiểu học máy: học có giám sát, học không giám sát, học tăng cường (giải thích ở mục 2). Học sinh không cần biết lập trình.

### 1.1 Phạm vi

| Chức năng            | Kiểu học máy                   | Thuật toán / mô hình             | Dữ liệu học sinh đưa vào                |
|----------------------|--------------------------------|----------------------------------|-----------------------------------------|
| Dạy máy nghe         | Học có giám sát (phân loại)    | YAMNet + bộ phân loại nhỏ        | Ghi âm qua micro hoặc tải file âm thanh |
| Dạy máy dự đoán      | Học có giám sát (dữ liệu bảng) | Cây quyết định                   | Gõ bảng số liệu hoặc nhập Excel/CSV     |
| Dạy máy tự chơi      | Học tăng cường                 | Q-learning                       | Dựng bàn cờ, đặt luật thưởng/phạt       |
| Dạy máy tự chia nhóm | Học không giám sát (phân cụm)  | K-means (+ MobileNet nếu là ảnh) | Tải nhiều ảnh hoặc bảng số liệu         |
| Xuất / nhập mô hình  | Dùng chung cho mọi chức năng   | Đóng gói file zip                | File mô hình do người khác xuất ra      |

**Ngoài phạm vi giai đoạn này:**

- Xuất mô hình ra định dạng .tflite để chạy trên robot hay thiết bị khác.

- Huấn luyện trên server cho máy quá yếu. Kiến trúc vẫn chừa sẵn chỗ để thêm sau (mục 4).

- Sửa logic của Dạy máy nhìn và Dạy máy đọc. Hai chức năng này chỉ được thêm xuất/nhập theo định dạng chung.

### 1.2 Các quyết định đã chốt

| Quyết định                   | Nội dung                                                                                               | Lý do                                                                                                           |
|------------------------------|--------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|
| Huấn luyện trên máy học sinh | Server chỉ gửi file web và file mô hình nền một lần, mọi việc tính toán chạy trên trình duyệt hoặc app | Mạng ở trường thường yếu; Nghe và Nhìn cần phản hồi tức thì; giọng nói, hình ảnh của học sinh không phải gửi đi |
| Một framework học máy        | TensorFlow.js cho cả 6 chức năng                                                                       | Dạy máy nhìn đã dùng TF.js; TF.js làm được cả huấn luyện lẫn chạy mô hình; chung một định dạng mô hình          |
| Xuất / nhập mô hình          | Học sinh huấn luyện xong, xuất ra file cho người khác nhập vào dùng tiếp                               | Chia sẻ trong lớp, mang bài từ lớp về nhà                                                                       |
| Ưu tiên chất lượng           | Chạy ổn định trên web, dễ mở rộng; chi phí server không phải ràng buộc                                 | Sản phẩm của công ty, sẽ mở rộng thêm chức năng                                                                 |
| Lộ trình nền tảng            | Web trước, sau đó đóng gói thành app                                                                   | Dùng lại code web khi làm app                                                                                   |
