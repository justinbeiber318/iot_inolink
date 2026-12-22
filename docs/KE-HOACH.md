# Kế hoạch triển khai

File này ghi **làm gì**. Làm tới đâu thì xem và ghi ở `docs/TIEN-DO.md`. Trong ngoặc là quy tắc BA hoặc quyết định liên quan.

## Giai đoạn 0. Khảo sát
- 0.1 Khảo sát repo, sửa phần cuối CLAUDE.md và docs/CAU-TRUC.md, trả lời H1, H2

## Giai đoạn 1. Nền móng của thư viện
- 1.1 Khung thư viện TypeScript, khuôn module, kiểu lỗi chung, file cấu hình, luật ESLint (UC-K1, P1, P2, P16)
- 1.2 Lớp ML: chọn và tự chuyển backend, dọn tensor, kiểm tra cấu hình máy (NFR-02, 03, 05, 12)
- 1.3 Lớp ML: nạp và lưu đệm mô hình nền từ server mình (NFR-11)
- 1.4 Đọc và ghi file `.hlm` (UC-X1, X2, I1, I2, BR-X01 đến X07, NFR-10, P10, P12)
- 1.5 Tự lưu IndexedDB, vùng khách, trạng thái đã xuất, `ketThuc()` (NFR-06, BR-S01 đến S05, P6, P7)
- 1.6 Chạy nền không đơ trang, tiến độ, dừng (NFR-04)
- 1.7 Trang test tạm: chọn chức năng, xem dữ liệu vào ra, xuất/nhập

**Xong khi:** một module giả chạy hết vòng kiểm tra, huấn luyện, dự đoán, xuất, nhập, kết thúc trên trang test.

## Giai đoạn 2. Sáu chức năng

Thứ tự theo P19. Đọc và Nhìn đặc tả ở `docs/DAC-TA-NHIN-DOC.md`.

### 2A. Tự chơi (BA mục 8)
- 2A.1 Bàn cờ, kiểm tra có đường tới đích, chỉ ra vật cản đang chặn (BR-C01, C02)
- 2A.2 Q-learning, trả đường đi từng lượt và tổng điểm (BR-C03 đến C05, P3, P4, P5)
- 2A.3 Bản đồ trí nhớ, chạy thử, báo khi bàn cờ đã đổi sau huấn luyện (UC-C4, C5)
- 2A.4 Xuất/nhập (BR-C06) và nghiệm thu mục 8.4

### 2B. Dự đoán (BA mục 7)
- 2B.1 Cây quyết định và đối chiếu scikit-learn (BR-D04, D05)
- 2B.2 Đọc .xlsx, .xls, .csv ngay trên máy, chọn cột, chỉ ra ô lỗi (UC-D1, D2, UC-D3 luồng 1a, 3a, 3b, BR-D01 đến D03, D07, P28, P29)
- 2B.3 Độ chính xác, bảng đúng/sai, độ quan trọng của cột (UC-D3)
- 2B.4 Trả cây để vẽ, dự đoán kèm xác suất và nhánh đã đi (UC-D4, D5)
- 2B.5 Xuất/nhập (BR-D06) và nghiệm thu mục 7.4

### 2C. Đọc (làm lại, mục V)
- 2C.1 Chuẩn hóa NFC, tách tiếng và cặp hai tiếng, lập từ điển, biến câu thành dãy số; một hàm cho cả huấn luyện và đọc thử (BR-V03 đến V05, P17)
- 2C.2 Quản lý lớp và câu mẫu, nhập Excel/CSV hai cột qua `chung/doc-bang.ts` với mã lỗi `UC-V2`, câu trùng ở hai lớp (UC-V1, V2, BR-V01, V02, V07, V08, P20)
- 2C.3 Bộ phân loại nhỏ dùng chung `ml/bo-phan-loai.ts`, chạy trên 3 backend, số tensor không tăng (UC-V3)
- 2C.4 Đọc thử: % từng lớp, 3 từ máy dựa vào, câu toàn từ lạ (UC-V4, BR-V06)
- 2C.5 Xuất/nhập kèm từ điển (BR-V09) và nghiệm thu mục V.4

### 2D. Nhìn (làm lại, mục H)
- 2D.1 Nhận ảnh từ file và khung hình webcam, cắt vuông 224×224, bỏ ảnh lỗi kèm tên file (BR-H03, H04)
- 2D.2 MobileNet rút đặc trưng mỗi ảnh một lần, dùng chung với Chia nhóm (P18)
- 2D.3 Quản lý lớp và ảnh, từ chối camera, huấn luyện, nhìn thử liên tục 10 phút không rò bộ nhớ (UC-H1 đến H4, BR-H01, H02, H05, H07)
- 2D.4 Xuất/nhập kèm thông số tiền xử lý (BR-H06, BR-X02) và nghiệm thu mục H.4

### 2E. Chia nhóm (BA mục 9)
- 2E.1 K-means, chuẩn hóa, PCA, silhouette và đối chiếu scikit-learn (BR-G01 đến G04, P9)
- 2E.2 Nhận ảnh và bảng số, lấy đặc trưng bằng hàm MobileNet của 2D.2 (UC-G1, BR-G05)
- 2E.3 Trả tâm từng vòng, gợi ý K, chia lại, đặt tên nhóm, xếp mẫu mới (UC-G2, G3, G4)
- 2E.4 Xuất/nhập kèm chuẩn hóa và PCA (BR-G04, BR-X02) và nghiệm thu mục 9.4

### 2F. Nghe (BA mục 6)
- 2F.1 Thu âm, đổi về 16 kHz mono, cắt mẫu 1 giây (BR-N04, N05, P11)
- 2F.2 Quản lý lớp và mẫu, xử lý từ chối micro (UC-N1, N2, BR-N01 đến N03)
- 2F.3 YAMNet và bộ phân loại chung của 2C.3, chạy được trên cả 3 backend (UC-N3)
- 2F.4 Nghe thử liên tục, ngưỡng tin cậy, 10 phút không rò bộ nhớ (UC-N4, BR-N06)
- 2F.5 Xuất/nhập kèm thông số tiền xử lý (BR-N07, BR-X02) và nghiệm thu mục 6.4

## Giai đoạn 3. Backend Python
- 3.1 API lưu, mở, ghi đè, xóa file `.hlm`, khóa API chung, PostgreSQL (UC-S1, P13, P14)
- 3.2 Nối thư viện với backend, thử trên trang test
- 3.3 Docker (cả PostgreSQL), Nginx phát mô hình nền, HTTPS (NFR-08)

## Giai đoạn 4. Bàn giao
- 4.1 Tài liệu dùng thư viện và API cho người làm web thật (H3)
- 4.2 CI: test, lint, build. Playwright trên Chrome, Edge, Firefox, WebKit (NFR-01)
- 4.3 Thử máy thật: có GPU, không GPU, máy phòng tin học cũ (NFR-15, H4, người làm)
- 4.4 Rà lại mọi NFR ở BA mục 11 (NFR-07, 09, 13, 14)
- 4.5 Rà bảo mật toàn bộ: cài lại skill security-audit, chạy full audit, sửa hết lỗi nghiêm trọng (NFR-10, P31)

## Để sau
Tài khoản, phân quyền, chia sẻ, giao diện thật, đóng gói app, huấn luyện trên server.
