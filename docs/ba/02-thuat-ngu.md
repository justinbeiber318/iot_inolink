## 2. Thuật ngữ

Các thuật ngữ dưới đây dùng xuyên suốt tài liệu. Ví dụ minh họa: dạy máy phân biệt táo chín và táo xanh.

### 2.1 Khái niệm học máy

| Thuật ngữ                           | Giải thích                                                                                                                          |
|-------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|
| Mẫu (sample)                        | Một ví dụ đưa cho máy xem, ví dụ một tấm ảnh quả táo                                                                                |
| Nhãn / lớp (label / class)          | Đáp án gắn với mẫu, như “chín” hoặc “xanh”. Mỗi đáp án khác nhau là một lớp                                                         |
| Mô hình (model)                     | “Bộ não” của máy: một file chứa rất nhiều con số                                                                                    |
| Trọng số (weights)                  | Những con số bên trong mô hình, được chỉnh dần trong lúc huấn luyện                                                                 |
| Huấn luyện (training)               | Máy xem mẫu, đoán thử, so với đáp án, chỉnh trọng số để lần sau đoán đúng hơn. Lặp lại nhiều lần                                    |
| Dự đoán / suy luận (inference)      | Dùng mô hình đã học để đoán mẫu mới. Nhẹ hơn huấn luyện rất nhiều                                                                   |
| Đặc trưng (feature)                 | Thông tin máy dựa vào để đoán: màu, kích thước, nhiệt độ…                                                                           |
| Vector đặc trưng (embedding)        | Dãy số máy tự rút ra để tóm tắt một ảnh hay đoạn âm. Hai mẫu giống nhau có dãy số gần nhau                                          |
| Mạng nơ-ron (neural network)        | Loại mô hình gồm nhiều lớp tính toán chồng lên nhau, mạnh với ảnh, âm thanh, chữ                                                    |
| Mô hình huấn luyện sẵn (pretrained) | Mô hình Google đã huấn luyện trên hàng triệu mẫu, ví dụ YAMNet (âm thanh), MobileNet (ảnh)                                          |
| Học chuyển giao (transfer learning) | Mượn mô hình huấn luyện sẵn để rút đặc trưng, chỉ huấn luyện thêm phần nhỏ ở cuối. Nhờ vậy học sinh chỉ cần khoảng 8–10 mẫu mỗi lớp |
| Học có giám sát (supervised)        | Mỗi mẫu có đáp án đi kèm, như học có thầy chấm bài                                                                                  |
| Học không giám sát (unsupervised)   | Không có đáp án, máy tự tìm ra những thứ giống nhau                                                                                 |
| Học tăng cường (reinforcement)      | Máy tự thử, được thưởng hoặc bị phạt, rồi rút kinh nghiệm                                                                           |
| Phân loại (classification)          | Xếp mỗi mẫu vào một trong các lớp có sẵn                                                                                            |
| Phân cụm (clustering)               | Tự chia các mẫu thành nhóm theo độ giống nhau                                                                                       |
| Tiền xử lý                          | Các bước biến đổi dữ liệu trước khi đưa vào mô hình, như chuẩn hóa                                                                  |
| Chuẩn hóa                           | Đưa các cột số về cùng thang đo, để cột số lớn không lấn át cột số nhỏ                                                              |
| Học vẹt (overfitting)               | Máy đúng hết với dữ liệu đã thấy nhưng sai với dữ liệu mới                                                                          |
| Độ chính xác (accuracy)             | Tỉ lệ máy đoán đúng trên phần dữ liệu được giấu đi để kiểm tra                                                                      |
| Batch / epoch                       | Batch: nhóm nhỏ mẫu xử lý cùng lúc. Epoch: một vòng máy xem hết toàn bộ mẫu                                                         |

### 2.2 Thuật ngữ công nghệ

| Thuật ngữ                 | Giải thích                                                                                              |
|---------------------------|---------------------------------------------------------------------------------------------------------|
| Framework học máy         | Bộ công cụ viết sẵn để không phải tự code phần toán                                                     |
| TensorFlow.js (TF.js)     | Phiên bản TensorFlow chạy trong trình duyệt bằng JavaScript                                             |
| Tensor                    | Khối dữ liệu số mà TF.js tính toán, thường nằm trong bộ nhớ GPU, phải tự xóa sau khi dùng               |
| GPU                       | Card đồ họa. Làm rất nhiều phép tính cùng lúc nên chạy học máy nhanh                                    |
| Backend của TF.js         | Cách TF.js chạy phép tính: WebGPU (GPU, mới nhất), WebGL (GPU, phổ biến nhất), WASM (CPU, chạy mọi nơi) |
| Frontend / client         | Phần chạy trên máy học sinh: trình duyệt hoặc app                                                       |
| Backend / server          | Máy chủ của công ty trên mạng                                                                           |
| API                       | “Cửa” để frontend gửi yêu cầu lên backend và nhận câu trả lời                                           |
| Cơ sở dữ liệu (CSDL)      | Nơi lưu dữ liệu có cấu trúc dạng bảng                                                                   |
| Kho file (object storage) | Nơi chuyên chứa file lớn, như file dự án                                                                |
| JSON                      | Định dạng ghi dữ liệu dạng chữ mà cả người và máy đều đọc được                                          |
| Zip                       | Nhiều file nén lại thành một                                                                            |
| Interface (khuôn chung)   | Bản quy định các hàm mà mọi module bắt buộc phải có                                                     |
| Container (Docker)        | “Hộp” chứa sẵn mọi thứ một phần mềm cần, chạy giống nhau ở mọi máy                                      |
| CI/CD                     | Hệ thống tự kiểm thử và tự deploy mỗi lần đẩy code lên                                                  |
| PWA                       | Trang web cài được lên màn hình chính như app, chạy được khi mất mạng                                   |
