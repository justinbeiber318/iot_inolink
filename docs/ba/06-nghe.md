## 6. Dạy máy nghe

Học sinh ghi âm vài mẫu cho mỗi loại âm thanh (vỗ tay, huýt sáo, câu lệnh “bật đèn”), bấm huấn luyện, rồi nói vào micro để xem máy nhận ra. Kiểu học: học có giám sát, bài toán phân loại.

**Cách máy học:** mỗi đoạn âm 1 giây được chuyển về 16 kHz mono (16.000 điểm đo mỗi giây, 1 kênh tiếng), đưa qua YAMNet để lấy dãy 1.024 con số đặc trưng. Một bộ phân loại nhỏ học từ các dãy số đó để biết dãy nào ứng với lớp nào. YAMNet đã biết phân biệt 521 loại âm thanh, nên học sinh chỉ cần vài mẫu mỗi lớp.

### 6.1 Đặc tả use case chính

| Mục            | Nội dung                                                                                                                 |
|----------------|--------------------------------------------------------------------------------------------------------------------------|
| Use case       | UC-N3 Huấn luyện mô hình âm thanh, nối tiếp UC-N4 Nghe thử trực tiếp                                                     |
| Tác nhân       | Học sinh                                                                                                                 |
| Tiền điều kiện | Trang chạy trên HTTPS; trình duyệt được cấp quyền micro hoặc học sinh có sẵn file âm thanh; mô hình YAMNet đã tải về máy |
| Hậu điều kiện  | Mô hình được tự lưu vào IndexedDB; có thể xuất file hoặc lưu lên tài khoản                                               |

**Luồng chính:**

1.  Học sinh tạo dự án Dạy máy nghe. Hệ thống tạo sẵn lớp “Tiếng ồn nền”.

2.  Học sinh thêm các lớp và đặt tên.

3.  Với mỗi lớp, học sinh bấm ghi âm (mỗi mẫu 1 giây, có hình sóng âm) hoặc tải file lên.

4.  Học sinh bấm Huấn luyện. Hệ thống kiểm tra dữ liệu (UC-K1).

5.  Hệ thống chuyển mẫu về 16 kHz mono và lấy đặc trưng bằng YAMNet.

6.  Hệ thống huấn luyện bộ phân loại, hiện thanh tiến độ theo từng epoch và nút Dừng.

7.  Học sinh bật Nghe thử. Hệ thống nghe liên tục, hiện % từng lớp, báo kết quả khi vượt ngưỡng tin cậy.

8.  Nếu máy nhận chưa tốt, học sinh quay lại bước 3 thêm mẫu.

**Luồng ngoại lệ:**

- 3a. Học sinh từ chối quyền micro: hiện hướng dẫn cấp lại quyền, vẫn cho tải file lên.

- 4a. Có lớp thiếu mẫu: báo tên lớp và số mẫu còn thiếu, không bắt đầu huấn luyện.

- 6a. Học sinh bấm Dừng: giữ lại mô hình của lần huấn luyện trước (nếu có).

- 6b. Backend GPU gặp lỗi: tự chuyển sang backend kế tiếp và huấn luyện lại từ đầu.

### 6.2 Workflow

![Workflow Dạy máy nghe · 2 làn, 2 điểm quyết định, 1 vòng lặp thêm mẫu](hinh/workflow-nghe.png)

Workflow Dạy máy nghe · 2 làn, 2 điểm quyết định, 1 vòng lặp thêm mẫu

Cả hai nhánh “không” đều quay về bước ghi âm: thiếu mẫu thì ứng dụng chặn trước khi huấn luyện, còn nhận sai thì học sinh tự quyết định thêm mẫu.

### 6.3 Quy tắc nghiệp vụ

Các con số ghi “đề xuất” cần chốt lại sau khi thử với học sinh thật.

| Mã     | Quy tắc                                                                                                        |
|--------|----------------------------------------------------------------------------------------------------------------|
| BR-N01 | Mỗi dự án luôn có lớp “Tiếng ồn nền”, không xóa được. Thiếu lớp này, phòng im lặng máy vẫn sẽ báo một lớp khác |
| BR-N02 | Tối thiểu 2 lớp (tính cả Tiếng ồn nền) mới được huấn luyện                                                     |
| BR-N03 | Mỗi lớp tối thiểu 8 mẫu (đề xuất)                                                                              |
| BR-N04 | Mỗi mẫu dài 1 giây. File tải lên dài hơn được cắt thành nhiều mẫu 1 giây                                       |
| BR-N05 | Mọi mẫu được chuyển về 16 kHz mono trước khi đưa vào YAMNet                                                    |
| BR-N06 | Ngưỡng tin cậy mặc định 80%, học sinh chỉnh được (đề xuất)                                                     |
| BR-N07 | Âm thanh của học sinh không gửi lên server, trừ khi học sinh chọn “Kèm dữ liệu mẫu” khi lưu lên tài khoản      |

### 6.4 Tiêu chí nghiệm thu

- ☐ Huấn luyện với 3 lớp × 8 mẫu chạy xong trên cả 3 backend WebGPU, WebGL, WASM.

- ☐ Nghe thử liên tục 10 phút không làm tăng số tensor trong bộ nhớ (không rò bộ nhớ).

- ☐ Phòng im lặng thì máy báo “Tiếng ồn nền”.

- ☐ Từ chối quyền micro vẫn dùng được bằng cách tải file.

- ☐ Tải lại trang giữa chừng không mất mẫu đã ghi.
