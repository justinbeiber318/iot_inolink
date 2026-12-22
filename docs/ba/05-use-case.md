## 5. Tác nhân và use case tổng thể

Học sinh là tác nhân duy nhất của 4 chức năng; việc huấn luyện chạy ngay trong ứng dụng nên không có hệ thống AI bên ngoài. Có tổng cộng 24 use case, chia thành 4 nhóm chức năng và 1 nhóm dùng chung.

**Cách đọc sơ đồ:**

- **Tác nhân (actor):** người hoặc hệ thống bên ngoài tương tác với sản phẩm.

- **Use case:** một việc tác nhân làm được.

- **«include»:** use case A luôn tự thực hiện use case B bên trong nó. Ví dụ: mỗi lần huấn luyện luôn kiểm tra dữ liệu đầu vào.

- **«extend»:** use case B là phần thêm, có thể có hoặc không, gắn vào A. Ví dụ: xem bản đồ trí nhớ là phần thêm của huấn luyện xe.

![Sơ đồ use case tổng thể · 1 tác nhân, 24 use case, 5 nhóm](hinh/use-case.png)

Sơ đồ use case tổng thể · 1 tác nhân, 24 use case, 5 nhóm

Mũi tên nét đứt chỉ từ use case phụ về use case gốc với «extend», và từ use case gốc tới use case bị gọi với «include». Quan hệ «include» tới UC-K1 ghi trong khung Dùng chung để sơ đồ không bị rối đường; chi tiết từng quan hệ nằm trong bảng 5.1.

### 5.1 Danh sách use case

| Mã    | Use case                         | Nhóm                 | Quan hệ                                |
|-------|----------------------------------|----------------------|----------------------------------------|
| UC-N1 | Tạo lớp âm thanh                 | Dạy máy nghe         |                                        |
| UC-N2 | Ghi âm / tải mẫu                 | Dạy máy nghe         |                                        |
| UC-N3 | Huấn luyện mô hình âm thanh      | Dạy máy nghe         | «include» UC-K1                        |
| UC-N4 | Nghe thử trực tiếp               | Dạy máy nghe         | Cần đã huấn luyện hoặc đã nhập mô hình |
| UC-D1 | Nhập bảng / Excel                | Dạy máy dự đoán      |                                        |
| UC-D2 | Chọn cột đầu vào và cột cần đoán | Dạy máy dự đoán      |                                        |
| UC-D3 | Huấn luyện mô hình dự đoán       | Dạy máy dự đoán      | «include» UC-K1                        |
| UC-D4 | Xem cây quyết định               | Dạy máy dự đoán      | «extend» UC-D3                         |
| UC-D5 | Dự đoán ngày mới                 | Dạy máy dự đoán      | Cần đã huấn luyện hoặc đã nhập mô hình |
| UC-C1 | Dựng bàn cờ                      | Dạy máy tự chơi      |                                        |
| UC-C2 | Đặt luật thưởng / phạt           | Dạy máy tự chơi      |                                        |
| UC-C3 | Huấn luyện xe                    | Dạy máy tự chơi      | «include» UC-K1                        |
| UC-C4 | Xem bản đồ trí nhớ               | Dạy máy tự chơi      | «extend» UC-C3                         |
| UC-C5 | Cho xe chạy thử                  | Dạy máy tự chơi      | Cần đã huấn luyện hoặc đã nhập mô hình |
| UC-G1 | Tải ảnh / số liệu                | Dạy máy tự chia nhóm |                                        |
| UC-G2 | Chia nhóm                        | Dạy máy tự chia nhóm | «include» UC-K1                        |
| UC-G3 | Gợi ý số nhóm                    | Dạy máy tự chia nhóm | «extend» UC-G2                         |
| UC-G4 | Đặt tên nhóm                     | Dạy máy tự chia nhóm |                                        |
| UC-K1 | Kiểm tra dữ liệu đầu vào         | Dùng chung           |                                        |
| UC-X1 | Xuất mô hình ra file             | Dùng chung           | Cần đã huấn luyện hoặc đã nhập mô hình |
| UC-X2 | Kèm dữ liệu mẫu                  | Dùng chung           | «extend» UC-X1                         |
| UC-I1 | Nhập mô hình từ file             | Dùng chung           | «include» UC-I2                        |
| UC-I2 | Kiểm tra file hợp lệ             | Dùng chung           |                                        |
| UC-S1 | Lưu / mở dự án trên tài khoản    | Dùng chung           |                                        |
