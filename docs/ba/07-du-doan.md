## 7. Dạy máy dự đoán

Học sinh đưa vào bảng số đo nhiều ngày (nhiệt độ, độ ẩm, gió) kèm kết quả có mưa hay không, để máy đoán hôm nay có mưa không. Kiểu học: học có giám sát trên dữ liệu bảng.

**Cách máy học:** thuật toán cây quyết định tự đặt ra chuỗi câu hỏi có/không, ví dụ “Độ ẩm \> 80%? → Có → Gió \> 20 km/h? → Mưa”. Cây được giới hạn 3–4 tầng câu hỏi để học sinh đọc hiểu được và để máy không học vẹt. Không cần mạng nơ-ron, viết bằng TypeScript thuần.

### 7.1 Đặc tả use case chính

| Mục            | Nội dung                                                                          |
|----------------|-----------------------------------------------------------------------------------|
| Use case       | UC-D3 Huấn luyện mô hình dự đoán, nối tiếp UC-D5 Dự đoán ngày mới                 |
| Tác nhân       | Học sinh                                                                          |
| Tiền điều kiện | Học sinh có số liệu: gõ tay hoặc file Excel / CSV                                 |
| Hậu điều kiện  | Cây quyết định được tự lưu vào IndexedDB; có thể xuất file hoặc lưu lên tài khoản |

**Luồng chính:**

1.  Học sinh gõ bảng hoặc nhập file Excel / CSV. Hệ thống đọc file ngay trên máy bằng SheetJS và hiện bản xem trước.

2.  Học sinh chọn các cột đầu vào và một cột cần đoán.

3.  Học sinh bấm Huấn luyện. Hệ thống kiểm tra dữ liệu (UC-K1): ô trống, sai kiểu, số dòng.

4.  Hệ thống giấu ngẫu nhiên 20% số dòng để kiểm tra, dùng 80% còn lại để xây cây.

5.  Hệ thống hiện kết quả: độ chính xác, bảng đúng/sai, mức độ quan trọng của từng cột.

6.  Học sinh mở Xem cây quyết định (UC-D4) nếu muốn.

7.  Học sinh nhập số đo hôm nay. Hệ thống trả về kết quả kèm xác suất và tô sáng nhánh cây đã đi qua.

**Luồng ngoại lệ:**

- 1a. File không đọc được hoặc vượt giới hạn dung lượng: báo lỗi, giữ nguyên dữ liệu cũ.

- 3a. Có ô trống hoặc chữ trong cột số: tô đỏ ô lỗi; học sinh sửa hoặc chọn bỏ dòng đó.

- 3b. Cột cần đoán chỉ có một giá trị (ví dụ ngày nào cũng mưa): báo không thể học, cần thêm dữ liệu.

### 7.2 Workflow

![Workflow Dạy máy dự đoán · 2 làn, 2 điểm quyết định](hinh/workflow-du-doan.png)

Workflow Dạy máy dự đoán · 2 làn, 2 điểm quyết định

Dữ liệu không hợp lệ (ô trống, sai kiểu) hoặc kết quả chưa tốt đều đưa học sinh về bước nhập bảng để sửa hoặc thêm dòng. Bước Xem cây quyết định (UC-D4) là tùy chọn sau khi hiện kết quả nên không vẽ thành bước riêng.

### 7.3 Quy tắc nghiệp vụ

| Mã     | Quy tắc                                                                                                |
|--------|--------------------------------------------------------------------------------------------------------|
| BR-D01 | Cột đầu vào phải là số, hoặc chữ thuộc một số giá trị cố định (ví dụ hướng gió)                        |
| BR-D02 | Cột cần đoán phải có ít nhất 2 giá trị khác nhau                                                       |
| BR-D03 | Tối thiểu 20 dòng dữ liệu (đề xuất)                                                                    |
| BR-D04 | Độ sâu cây mặc định 3, tối đa 4                                                                        |
| BR-D05 | Chia 80/20 ngẫu nhiên nhưng cố định theo dự án, để huấn luyện lại cùng dữ liệu cho cùng kết quả        |
| BR-D06 | Mô hình lưu kèm tên và kiểu dữ liệu của từng cột đầu vào, để khi nhập file ở máy khác vẫn dự đoán đúng |
| BR-D07 | File Excel đọc ngay trên máy, không gửi lên server                                                     |

### 7.4 Tiêu chí nghiệm thu

- ☐ Kết quả cây quyết định bản TypeScript khớp với scikit-learn trên cùng bộ dữ liệu mẫu.

- ☐ Đọc được file .xlsx, .xls, .csv có tiêu đề tiếng Việt có dấu.

- ☐ Ô trống và ô sai kiểu được chỉ rõ vị trí.

- ☐ Sơ đồ cây hiển thị đủ mọi nhánh, không bị cắt khi cây sâu 4 tầng.
