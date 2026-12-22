## 9. Dạy máy tự chia nhóm

Học sinh đưa cho máy nhiều ảnh hoặc số liệu mà không nói trước nhóm nào, máy tự xếp những thứ giống nhau vào một nhóm. Kiểu học: học không giám sát, bài toán phân cụm, thuật toán K-means.

**Cách máy học (K-means):**

1.  Chọn K, số nhóm muốn chia.

2.  Máy đặt bừa K điểm làm tâm nhóm.

3.  Mỗi mẫu gia nhập nhóm có tâm gần nó nhất.

4.  Dời mỗi tâm về chính giữa các thành viên của nhóm.

5.  Lặp bước 3–4 tới khi các tâm đứng yên.

Với ảnh: MobileNet biến mỗi ảnh thành dãy hơn 1.000 con số, K-means chia nhóm trên các dãy số đó. Với bảng số: chuẩn hóa các cột trước. Để vẽ lên màn hình, **PCA** nén mỗi dãy số xuống còn 2 con số (2 chiều) mà vẫn giữ được chấm nào gần, chấm nào xa.

### 9.1 Đặc tả use case chính

| Mục            | Nội dung                                                                      |
|----------------|-------------------------------------------------------------------------------|
| Use case       | UC-G2 Chia nhóm, kèm UC-G3 Gợi ý số nhóm và UC-G4 Đặt tên nhóm                |
| Tác nhân       | Học sinh                                                                      |
| Tiền điều kiện | Học sinh có ảnh hoặc bảng số liệu; với ảnh, mô hình MobileNet đã tải về máy   |
| Hậu điều kiện  | Vị trí các tâm nhóm, tên nhóm và thông số chuẩn hóa được tự lưu vào IndexedDB |

**Luồng chính:**

1.  Học sinh tải lên nhiều ảnh, hoặc gõ / nhập bảng số liệu (UC-G1).

2.  Hệ thống kiểm tra dữ liệu (UC-K1) rồi chuẩn bị: ảnh → lấy đặc trưng bằng MobileNet; số liệu → chuẩn hóa.

3.  Học sinh nhập K, hoặc bấm “Để máy gợi ý” (UC-G3): máy thử K từ 2 đến 6, chọn K có điểm silhouette cao nhất. Điểm silhouette đo mức mỗi mẫu gần nhóm mình và xa nhóm khác.

4.  Hệ thống chạy K-means, có hoạt ảnh các tâm dịch chuyển qua từng vòng lặp.

5.  Hệ thống hiện các chấm trên mặt phẳng 2D (qua PCA) và lưới ảnh theo từng nhóm.

6.  Học sinh đặt tên cho từng nhóm (UC-G4).

7.  Học sinh đưa mẫu mới vào, hệ thống xếp mẫu đó vào nhóm có tâm gần nhất.

**Luồng ngoại lệ:**

- 2a. Số mẫu ít hơn K: báo cần thêm mẫu hoặc giảm K.

- 2b. Ảnh lỗi hoặc sai định dạng: bỏ qua ảnh đó, báo tên file.

- 4a. Kết quả mỗi lần chạy khác nhau do tâm ban đầu ngẫu nhiên: có nút “Chia lại” và giải thích ngắn cho học sinh vì sao.

### 9.2 Workflow

![Workflow Dạy máy tự chia nhóm · 2 làn, 3 điểm quyết định](hinh/workflow-chia-nhom.png)

Workflow Dạy máy tự chia nhóm · 2 làn, 3 điểm quyết định

Hai nhánh chọn K (tự nhập hoặc để máy gợi ý) gặp lại ở bước chạy K-means. Nếu các nhóm chưa hợp lý, học sinh quay lại chọn K khác mà không phải tải lại dữ liệu.

### 9.3 Quy tắc nghiệp vụ

| Mã     | Quy tắc                                                                       |
|--------|-------------------------------------------------------------------------------|
| BR-G01 | K từ 2 đến 8 (đề xuất)                                                        |
| BR-G02 | Số mẫu tối thiểu bằng 3 × K (đề xuất)                                         |
| BR-G03 | Bảng số luôn được chuẩn hóa trước khi chia nhóm                               |
| BR-G04 | Mô hình lưu kèm thông số chuẩn hóa và PCA, để mẫu mới được xử lý đúng cách cũ |
| BR-G05 | Ảnh của học sinh xử lý ngay trên máy, không gửi lên server                    |

### 9.4 Tiêu chí nghiệm thu

- ☐ Với cùng tâm ban đầu, K-means bản TypeScript cho kết quả khớp scikit-learn.

- ☐ Bộ ảnh mẫu 3 loại quả khác hẳn nhau được chia đúng 3 nhóm khi K = 3.

- ☐ Hoạt ảnh tâm dịch chuyển không làm đơ trang.

- ☐ Tên nhóm giữ nguyên sau khi xuất rồi nhập lại.
