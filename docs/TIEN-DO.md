# Tiến độ

Đọc file này đầu mỗi phiên, cập nhật trước khi kết thúc phiên. Nội dung chi tiết từng việc ở `docs/KE-HOACH.md`.

## Đang ở đâu

- **Việc đang làm:** chưa có
- **Làm tới bước:** 1.1, 1.2, 1.3 Xong. Phân công 2 người ở `docs/PHAN-CONG.xlsx`
- **Bước tiếp theo:** Hoàng (A) làm 1.6: chạy nền không đơ trang, tiến độ, dừng (NFR-04), dùng `TienTrien` và `nemLoiNeuDaDung` ở `chung/khuon-module.ts`. Huy (B) làm 1.4 rồi 2B.2. Cho Huy: Nginx (3.3) và trang test (1.7, Vite) phải phát `public-models/` ở `/mo-hinh-nen/` (P28). **Thư mục hiện không có `.git`**: cần lấy lại repo từ GitHub (Q7) trước khi mở PR; `public-models/**/*.bin` phải đi qua Git LFS
- **Đang vướng:** không
- **Ai làm gì:** Hoàng là Người A, Huy là Người B. Phân công ở `docs/PHAN-CONG.xlsx`
- **Code đang dở, test đang đỏ:** không

## Tổng quan

| Phần | Xong |
| --- | --- |
| Giai đoạn 0. Khảo sát | 1/1 |
| Giai đoạn 1. Nền móng của thư viện | 3/7 |
| 2A. Tự chơi | 0/4 |
| 2B. Dự đoán | 0/5 |
| 2C. Đọc | 0/5 |
| 2D. Nhìn | 0/4 |
| 2E. Chia nhóm | 0/4 |
| 2F. Nghe | 0/5 |
| Giai đoạn 3. Backend Python | 0/3 |
| Giai đoạn 4. Bàn giao | 0/5 |
| **Tổng** | **4/43** |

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
| 1.2 | Lớp ML: chọn và tự chuyển backend, dọn tensor, kiểm tra cấu hình máy | Xong | 2026-12-22 | Hoàng. Review Đạt, cần lưu ý; P27. Chưa kiểm: WebGPU, WebGL thật (test dùng backend giả), Safari, máy yếu, gate security-audit (không có git) |
| 1.3 | Lớp ML: nạp và lưu đệm mô hình nền từ server mình | Xong | 2026-12-22 | Hoàng. Review Đạt, cần lưu ý; P28, I10. Chưa kiểm: Cache Storage và fetch thật trên trình duyệt (test dùng bản giả), WebGPU/WebGL thật, gate security-audit (không có git) |
| 1.4 | Đọc và ghi file `.hlm` | Chưa | |  |
| 1.5 | Tự lưu IndexedDB, vùng khách, trạng thái đã xuất, `ketThuc()` | Chưa | |  |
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
| 2B.2 | Đọc .xlsx, .xls, .csv ngay trên máy, chọn cột, chỉ ra ô lỗi | Chưa | |  |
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
| 3.1 | API lưu, mở, ghi đè, xóa file `.hlm`, khóa API chung | Chưa | |  |
| 3.2 | Nối thư viện với backend, thử trên trang test | Chưa | |  |
| 3.3 | Docker, Nginx phát mô hình nền, HTTPS | Chưa | |  |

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
| 2026-12-22 | 1.3 | Tải MobileNet v2 và YAMNet (TF.js, Kaggle) vào `public-models/` kèm README; `ml/mo-hinh-nen.ts`: kiểm số byte + SHA-256, Cache Storage, tiến độ, Dừng, dùng chung khi gọi đồng thời, tạo lại khi đổi backend; review 5 vai, sửa 7 cảnh báo (dispose nhầm khi đổi backend giữa chừng, giữ thừa 25 MB, tiến độ đứng 100%, test không kiểm đúng...); P28 | 151 qua, 0 trượt; typecheck, lint qua | Làm 1.6 (A). Lấy lại `.git` |
| 2026-12-22 | 1.2 | Cài TF.js 4.22.0 khóa cứng; `ml/backend.ts` (chọn WebGPU → WebGL → WASM bằng phép tính thật, hạn giờ, chayCoDuPhong, gỡ backend hỏng, datLaiLopMl, thongTinBoNho), `chung/kiem-tra-may.ts`; review 5 vai, sửa 1 nghiêm trọng (đặt lại giữa chừng làm việc tự chạy lại) và 4 cảnh báo; P27, I11 | 125 qua, 0 trượt; typecheck, lint, build qua | Làm 1.3 (A). Lấy lại `.git` |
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
