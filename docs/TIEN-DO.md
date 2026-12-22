# Tiến độ

Đọc file này đầu mỗi phiên, cập nhật trước khi kết thúc phiên. Nội dung chi tiết từng việc ở `docs/KE-HOACH.md`.

## Đang ở đâu

- **Việc đang làm:** chưa có
- **Làm tới bước:** 1.5 Xong (Huy): `chung/luu-tru/` lưu bài theo vùng trong IndexedDB, khóa bài cũ (P7), hai trạng thái xuất (P6), số bản sửa, mã bài, `ketThuc()`
- **Bước tiếp theo:** Huy làm 1.7 (trang test tạm) theo PHAN-CONG, hoặc 2A.1 (bàn cờ Tự chơi). Người A làm 1.2. Backend (3.1) dùng PostgreSQL (P14)
- **Đang vướng:** không
- **Ai làm gì:** Huy là Người B, Người A chưa có tên. Phân công ở `docs/PHAN-CONG.xlsx`
- **Code đang dở, test đang đỏ:** không

## Tổng quan

| Phần | Xong |
| --- | --- |
| Giai đoạn 0. Khảo sát | 1/1 |
| Giai đoạn 1. Nền móng của thư viện | 3/7 |
| 2A. Tự chơi | 0/4 |
| 2B. Dự đoán | 1/5 |
| 2C. Đọc | 0/5 |
| 2D. Nhìn | 0/4 |
| 2E. Chia nhóm | 0/4 |
| 2F. Nghe | 0/5 |
| Giai đoạn 3. Backend Python | 0/3 |
| Giai đoạn 4. Bàn giao | 0/5 |
| **Tổng** | **5/43** |

## Từng việc

Trạng thái: **Chưa** · **Đang làm** · **Vướng** (ghi lý do) · **Chờ kiểm tay** (code và test xong, còn phần phải thử trên máy thật) · **Xong**

### Giai đoạn 0. Khảo sát

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 0.1 | Khảo sát repo, sửa phần cuối CLAUDE.md và docs/CAU-TRUC.md, trả lời H1, H2 | Xong | 2026-12-22 | Không có code cũ (Q6, Q8); P22–P24 đã đồng ý |

### Giai đoạn 1. Nền móng của thư viện

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 1.1 | Khung thư viện TypeScript, khuôn module, kiểu lỗi chung, file cấu hình, luật ESLint | Xong | 2026-12-22 | Review Đạt sau khi sửa; P25, P26 |
| 1.2 | Lớp ML: chọn và tự chuyển backend, dọn tensor, kiểm tra cấu hình máy | Chưa | |  |
| 1.3 | Lớp ML: nạp và lưu đệm mô hình nền từ server mình | Chưa | |  |
| 1.4 | Đọc và ghi file `.hlm` | Xong | 2026-12-22 | P27; BR-X02 giao cho module (2B.5, 2C.5, 2D.4, 2E.4, 2F.5) |
| 1.5 | Tự lưu IndexedDB, vùng khách, trạng thái đã xuất, `ketThuc()` | Xong | 2026-12-22 | P6, P7, P30. BR-S04 (câu nhắc trong hộp thoại xuất) và hộp thoại BR-S02, beforeunload thuộc giao diện. Chưa thử IndexedDB thật trên trình duyệt |
| 1.6 | Chạy nền không đơ trang, tiến độ, dừng | Chưa | |  |
| 1.7 | Trang test tạm: chọn chức năng, xem dữ liệu vào ra, xuất/nhập | Chưa | |  |

### 2A. Tự chơi

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2A.1 | Bàn cờ, kiểm tra có đường tới đích, chỉ ra vật cản đang chặn | Chưa | |  |
| 2A.2 | Q-learning, trả đường đi từng lượt và tổng điểm | Chưa | |  |
| 2A.3 | Bản đồ trí nhớ, chạy thử, báo khi bàn cờ đã đổi sau huấn luyện | Chưa | |  |
| 2A.4 | Xuất/nhập (BR-C06) và nghiệm thu mục 8.4 | Chưa | |  |

### 2B. Dự đoán

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2B.1 | Cây quyết định và đối chiếu scikit-learn | Chưa | |  |
| 2B.2 | Đọc .xlsx, .xls, .csv ngay trên máy, chọn cột, chỉ ra ô lỗi | Xong | 2026-12-22 | P28, P29; chưa thử trên trình duyệt thật |
| 2B.3 | Độ chính xác, bảng đúng/sai, độ quan trọng của cột | Chưa | |  |
| 2B.4 | Trả cây để vẽ, dự đoán kèm xác suất và nhánh đã đi | Chưa | |  |
| 2B.5 | Xuất/nhập (BR-D06) và nghiệm thu mục 7.4 | Chưa | |  |

### 2C. Đọc

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2C.1 | Chuẩn hóa, tách tiếng, từ điển, câu thành dãy số | Chưa | |  |
| 2C.2 | Quản lý lớp và câu mẫu, nhập Excel/CSV, câu trùng | Chưa | |  |
| 2C.3 | Bộ phân loại nhỏ dùng chung, chạy trên 3 backend | Chưa | |  |
| 2C.4 | Đọc thử: % từng lớp, từ máy dựa vào, câu toàn từ lạ | Chưa | |  |
| 2C.5 | Xuất/nhập kèm từ điển (BR-V09) và nghiệm thu mục V.4 | Chưa | |  |

### 2D. Nhìn

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2D.1 | Nhận ảnh từ file và webcam, cắt vuông 224×224 | Chưa | |  |
| 2D.2 | MobileNet rút đặc trưng, dùng chung với Chia nhóm | Chưa | |  |
| 2D.3 | Quản lý lớp và ảnh, huấn luyện, nhìn thử 10 phút không rò bộ nhớ | Chưa | |  |
| 2D.4 | Xuất/nhập (BR-H06) và nghiệm thu mục H.4 | Chưa | |  |

### 2E. Chia nhóm

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2E.1 | K-means, chuẩn hóa, PCA, silhouette và đối chiếu scikit-learn | Chưa | |  |
| 2E.2 | Nhận ảnh và bảng số, lấy đặc trưng bằng MobileNet | Chưa | |  |
| 2E.3 | Trả tâm từng vòng, gợi ý K, chia lại, đặt tên nhóm, xếp mẫu mới | Chưa | |  |
| 2E.4 | Xuất/nhập và nghiệm thu mục 9.4 | Chưa | |  |

### 2F. Nghe

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2F.1 | Thu âm, đổi về 16 kHz mono, cắt mẫu 1 giây | Chưa | |  |
| 2F.2 | Quản lý lớp và mẫu, xử lý từ chối micro | Chưa | |  |
| 2F.3 | YAMNet và bộ phân loại, chạy được trên cả 3 backend | Chưa | |  |
| 2F.4 | Nghe thử liên tục, ngưỡng tin cậy, 10 phút không rò bộ nhớ | Chưa | |  |
| 2F.5 | Xuất/nhập (BR-N07) và nghiệm thu mục 6.4 | Chưa | |  |

### Giai đoạn 3. Backend Python

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 3.1 | API lưu, mở, ghi đè, xóa file `.hlm`, khóa API chung, PostgreSQL | Chưa | |  |
| 3.2 | Nối thư viện với backend, thử trên trang test | Chưa | |  |
| 3.3 | Docker (cả PostgreSQL), Nginx phát mô hình nền, HTTPS | Chưa | |  |

### Giai đoạn 4. Bàn giao

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 4.1 | Tài liệu dùng thư viện và API cho người làm web thật | Chưa | | Chờ H3 |
| 4.2 | CI: test, lint, build. Playwright trên Chrome, Edge, Firefox, WebKit | Chưa | |  |
| 4.3 | Thử máy thật: có GPU, không GPU, máy phòng tin học cũ | Chưa | | Chờ H4, người làm |
| 4.4 | Rà lại mọi NFR ở BA mục 11 | Chưa | |  |
| 4.5 | Rà bảo mật toàn bộ bằng `/review-code toan-bo` | Chưa | | Tốn token, hỏi trước khi chạy |

## Nhật ký

Mới nhất ở trên, mỗi phiên một dòng. Quá 15 dòng thì gộp các dòng cũ thành một dòng tóm tắt.

| Ngày | Việc | Đã làm | Kết quả test | Để lại cho phiên sau |
| --- | --- | --- | --- | --- |
| 2026-12-22 | 1.5 | Người dùng chốt PostgreSQL cho backend (P14) và lớp IndexedDB tự viết (P30); chung/luu-tru: vùng, khóa bài cũ, hết hạn 4 giờ cho vùng khách, hai trạng thái xuất, số bản sửa, mã bài, số thế hệ, đổi lỗi IndexedDB sang lỗi có mã, ketThuc; review đủ 5 vai, sửa 1 nghiêm trọng (bài sống lại khi Kết thúc lúc đang lưu) và các lỗi nhiều tab | 265 qua, 0 trượt; typecheck, lint, build qua | 1.7 hoặc 2A.1 |
| 2026-12-22 | 2B.2 | SheetJS 0.20.3 từ cdn (P28); doc-bang (chặn zip bomb theo mục lục như SheetJS, kích thước khai báo, ZIP64, CSV UTF-8 tự chọn dấu phân cách, không cắt dòng âm thầm, cột thật trong file); kiem-tra-bang (BR-D01–D03, UC-D2, UC-D3 3a/3b, số mơ hồ, viết khác nhau); review đủ 5 vai, sửa 1 nghiêm trọng, 1 lỗ bảo mật, nhiều cảnh báo; P29 | 228 qua, 0 trượt; typecheck, lint, build qua | 1.5 hoặc 2A.1 |
| 2026-12-22 | 1.4 | chung/hlm: taoFileHlm, docFileHlm (fflate theo luồng, đếm byte thật, Zod strict, tên tệp, phiên bản, chức năng, mô hình nền, mục lục và CRC-32); review đủ 5 vai, sửa 2 cảnh báo file hỏng/cắt cụt và các gợi ý; P27 | 146 qua, 0 trượt; typecheck, lint, build qua | 2B.2 |
| 2026-12-22 | 1.1 | npm workspaces, thu-vien (TS 6.0 NodeNext, ESLint 10, Vitest 5), khuôn module, LoiHuanLuyenMay và baoCaoLoi, CAU_HINH, luật ESLint kiến trúc; review đủ 5 vai, sửa 13 điểm; P25, P26; lập PHAN-CONG.xlsx | 72 qua, 0 trượt; typecheck, lint, build qua | Làm 1.2 (A) và 1.4 (B) song song |
| 2026-12-22 | 0.1 | Người dùng đồng ý P22–P24, không có backend JS (Q8): bỏ việc 3.2 cũ, đánh số lại 3.2–3.3; 0.1 Xong | Chưa có test | Làm 1.1 |
| 2026-12-22 | 0.1 | Khảo sát: repo chỉ có tài liệu, không có code cũ hay backend JS; công cụ trên máy; TS phải là 6.0.x; ghi P22–P24, lệnh dự kiến | Chưa có test (chưa có code) | Chờ đồng ý P22–P24, H2; rồi làm 1.1 |
| 2026-12-22 | 0.1 | Thêm skill review-code, security-audit (đã đối chiếu bản gốc Cloudflare ff8913c), docs/threat-model.md (thêm Nhìn, Đọc), việc 4.5, P21 | Test skill: 463 qua, 43 trượt do Windows, 50 bỏ qua | Hỏi H2, chạy khảo sát |
| 2026-12-22 | 0.1 | Ghi Q6 (làm lại Nhìn, Đọc), Q7 (remote GitHub), P17–P20; viết docs/DAC-TA-NHIN-DOC.md; thêm 2C Đọc, 2D Nhìn, đánh số lại Chia nhóm 2E, Nghe 2F | Chưa có test | Hỏi H2, chạy khảo sát |
| 2026-12-22 | 0.1 | git init (nhánh main, Git LFS cho mô hình), .gitignore, .gitattributes; gộp bộ tài liệu mới vào gốc repo, đặt file BA .docx vào docs/ba/ | Chưa có test | Chạy khảo sát; hỏi H1, H2 |

## Cách ghi

- Mỗi lúc chỉ một việc ở trạng thái Đang làm.
- Việc quá lớn cho một phiên thì chia thành 1.4a, 1.4b, thêm dòng ngay dưới việc gốc. Việc gốc chỉ Xong khi mọi phần con xong. Bảng Tổng quan chỉ đếm việc gốc.
- Chỉ ghi Xong khi đạt mục 9 của `.claude/rules/quy-tac.md`. Test chưa chạy thì chưa Xong.
- "Bước tiếp theo" phải đủ cụ thể để phiên sau làm tiếp mà không cần hỏi lại: file nào, hàm nào, còn thiếu gì.
- Quyết định mới không ghi ở đây, ghi vào `docs/QUYET-DINH.md`.
