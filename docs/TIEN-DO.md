# Tiến độ

Đọc file này đầu mỗi phiên, cập nhật trước khi kết thúc phiên. Nội dung chi tiết từng việc ở `docs/KE-HOACH.md`.

## Đang ở đâu

- **Việc đang làm:** chưa có
- **Làm tới bước:** 1.2, 1.3, 1.6, 2C.1 Xong (Hoàng). 2A xong 4/4, 2B Dự đoán xong 5/5, 2E.1, 2E.3, 2E.4 xong, 2E.2 phần bảng số xong, 3.1 backend xong (Huy). 1.7 vẫn Chờ kiểm tay
- **Bước tiếp theo:** Huy làm 3.2 nối thư viện với backend, thử trên trang test (backend chạy `uvicorn app.main:tao_app_tu_moi_truong --factory`, PostgreSQL test là container `hlm-pg-test` cổng 55433). Hoàng làm; chưa có thì làm phần bảng số trước). Hoàng làm 2C.2 (quản lý lớp và câu mẫu, nhập Excel/CSV hai cột qua `chung/doc-bang.ts` với mã `UC-V2`, câu trùng ở hai lớp; dùng `chuanHoaCau` để so trùng, P41) rồi 2C.3 (bộ phân loại chung `ml/bo-phan-loai.ts`).
- **Đang vướng:** 2E.2 phần ảnh chờ 2D.1, 2D.2 (Hoàng)
- **Ai làm gì:** Hoàng là Người A, Huy là Người B. Phân công ở `docs/PHAN-CONG.xlsx`
- **Code đang dở, test đang đỏ:** không

## Tổng quan

| Phần | Xong |
| --- | --- |
| Giai đoạn 0. Khảo sát | 1/1 |
| Giai đoạn 1. Nền móng của thư viện | 6/7 |
| 2A. Tự chơi | 4/4 |
| 2B. Dự đoán | 5/5 |
| 2C. Đọc | 1/5 |
| 2D. Nhìn | 0/4 |
| 2E. Chia nhóm | 3/4 |
| 2F. Nghe | 0/5 |
| Giai đoạn 3. Backend Python | 1/3 |
| Giai đoạn 4. Bàn giao | 0/5 |
| **Tổng** | **21/43** |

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
| 1.2 | Lớp ML: chọn và tự chuyển backend, dọn tensor, kiểm tra cấu hình máy | Xong | 2026-12-22 | Hoàng. P35. Chưa kiểm: WebGPU, WebGL thật (test dùng backend giả), Safari, máy yếu |
| 1.3 | Lớp ML: nạp và lưu đệm mô hình nền từ server mình | Xong | 2026-12-22 | Hoàng. P36, I10. Chưa kiểm: Cache Storage và fetch thật trên trình duyệt (test dùng bản giả) |
| 1.4 | Đọc và ghi file `.hlm` | Xong | 2026-12-22 | P27; BR-X02 giao cho module (2B.5, 2C.5, 2D.4, 2E.4, 2F.5) |
| 1.5 | Tự lưu IndexedDB, vùng khách, trạng thái đã xuất, `ketThuc()` | Xong | 2026-12-22 | P6, P7, P30. BR-S04 (câu nhắc trong hộp thoại xuất) và hộp thoại BR-S02, beforeunload thuộc giao diện. Chưa thử IndexedDB thật trên trình duyệt |
| 1.6 | Chạy nền không đơ trang, tiến độ, dừng | Xong | 2026-12-23 | 2C.1 | (Hoàng) modules/doc: chuẩn hóa NFC, tách tiếng và cặp hai tiếng, từ điển 5.000 mục, câu thành dãy số; P41 | 541 + 16 qua | 2C.2 |
| 2026-12-23 | Hoàng. P39. Chưa kiểm: bấm tay trên trình duyệt thật (ô "Thử không đơ trang" ở trang Module giả), tab chạy nền, máy yếu |
| 1.7 | Trang test tạm: chọn chức năng, xem dữ liệu vào ra, xuất/nhập | Chờ kiểm tay | | Code, test, review xong. Cần chạy `npm run dev`, mở http://localhost:5173, bấm qua 5 mục (nhất là mục 5: module giả chạy trọn vòng) trên Chrome |

### 2A. Tự chơi

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2A.1 | Bàn cờ, kiểm tra có đường tới đích, chỉ ra vật cản đang chặn | Xong | 2026-12-22 | P32; nút thử ở mục 6 trang test |
| 2A.2 | Q-learning, trả đường đi từng lượt và tổng điểm | Xong | 2026-12-22 | P33; bộ sinh số có hạt giống ở chung/ngau-nhien.ts |
| 2A.3 | Bản đồ trí nhớ, chạy thử, báo khi bàn cờ đã đổi sau huấn luyện | Xong | 2026-12-22 | Mũi tên khớp đường chạy thử; trang test có ô hiện bản đồ |
| 2A.4 | Xuất/nhập (BR-C06) và nghiệm thu mục 8.4 | Xong | 2026-12-22 | P34. Nghiệm thu 8.4: 3 Đạt, hoạt ảnh tua nhanh Ngoài phạm vi; chưa thử nhập trên trình duyệt khác |

### 2B. Dự đoán

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2B.1 | Cây quyết định và đối chiếu scikit-learn | Xong | 2026-12-23 | P37; 12 ca khớp scikit-learn 1.9.1; bảng 5000×50 mất 1–2,5 s nên 2B.5 phải chạy trong Worker |
| 2B.2 | Đọc .xlsx, .xls, .csv ngay trên máy, chọn cột, chỉ ra ô lỗi | Xong | 2026-12-22 | P28, P29; chưa thử trên trình duyệt thật |
| 2B.3 | Độ chính xác, bảng đúng/sai, độ quan trọng của cột | Xong | 2026-12-23 | P38; độ quan trọng khớp scikit-learn 12 ca; nút Huấn luyện cây trên trang test chưa bấm thử |
| 2B.4 | Trả cây để vẽ, dự đoán kèm xác suất và nhánh đã đi | Xong | 2026-12-23 | P40; sơ đồ cây thật thuộc giao diện thật; nút Dự đoán trên trang test chưa bấm thử |
| 2B.5 | Xuất/nhập (BR-D06) và nghiệm thu mục 7.4 | Xong | 2026-12-23 | P42; nghiệm thu 7.4: tiêu chí 1–3 Đạt, tiêu chí 4 thư viện Đạt (vẽ sơ đồ thuộc giao diện thật). Chưa kiểm: bấm tay trên trình duyệt, máy yếu |

### 2C. Đọc

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2C.1 | Chuẩn hóa, tách tiếng, từ điển, câu thành dãy số | Xong | 2026-12-23 | Hoàng. P41. Chưa xử lý kiểu bỏ dấu cũ/mới (hoà, hòa) |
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
| 2E.1 | K-means, chuẩn hóa, PCA, silhouette và đối chiếu scikit-learn | Xong | 2026-12-23 | P43; 6 ca khớp scikit-learn 1.9.1. PCA 300×1280 mất 1,5 s, silhouette O(n²): 2E.2, 2E.3 phải chia nhỏ |
| 2E.2 | Nhận ảnh và bảng số, lấy đặc trưng bằng MobileNet | Vướng | | Phần bảng số xong 2026-12-23 (P44). Phần ảnh chờ 2D.1 (nhận ảnh) và 2D.2 (MobileNet) của Hoàng; khi làm nhớ chia nhỏ PCA (300×1280 mất 1,5 s), thêm loại `anh` vào gói P46, nghiệm thu lại 9.4 tiêu chí 2 và luồng 2b |
| 2E.3 | Trả tâm từng vòng, gợi ý K, chia lại, đặt tên nhóm, xếp mẫu mới | Xong | 2026-12-23 | P45; trên bảng số. Chưa kiểm: bấm tay trên trình duyệt, hoạt ảnh thật (giao diện thật), ảnh chờ 2E.2 |
| 2E.4 | Xuất/nhập và nghiệm thu mục 9.4 | Xong | 2026-12-23 | P46; nghiệm thu 9.4 trên bảng số: tiêu chí 1, 3 (thư viện), 4 Đạt; tiêu chí 2 (ảnh 3 loại quả) và luồng 2b chờ phần ảnh 2E.2. Chưa kiểm: bấm tay trên trình duyệt |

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
| 3.1 | API lưu, mở, ghi đè, xóa file `.hlm`, khóa API chung, PostgreSQL | Xong | 2026-12-23 | P47; 91 test backend qua (có PostgreSQL 17 thật trong Docker). Chưa kiểm: chạy uvicorn thật sau Nginx (3.3), máy chủ Linux |
| 3.2 | Nối thư viện với backend, thử trên trang test | Chưa | |  |
| 3.3 | Docker (cả PostgreSQL), Nginx phát mô hình nền, HTTPS | Chưa | |  |

### Giai đoạn 4. Bàn giao

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 4.1 | Tài liệu dùng thư viện và API cho người làm web thật | Chưa | | Chờ H3 |
| 4.2 | CI: test, lint, build. Playwright trên Chrome, Edge, Firefox, WebKit | Chưa | |  |
| 4.3 | Thử máy thật: có GPU, không GPU, máy phòng tin học cũ | Chưa | | Chờ H4, người làm |
| 4.4 | Rà lại mọi NFR ở BA mục 11 | Chưa | |  |
| 4.5 | Rà bảo mật toàn bộ: cài lại security-audit, chạy full audit | Chưa | | Tốn token, hỏi trước khi chạy (P31) |

## Nhật ký

Mới nhất ở trên, mỗi phiên một dòng. Quá 15 dòng thì gộp các dòng cũ thành một dòng tóm tắt.

| Ngày | Việc | Đã làm | Kết quả test | Để lại cho phiên sau |
| --- | --- | --- | --- | --- |
| 2026-12-23 | 3.1 | backend/: FastAPI 4 đường dẫn /v1, khóa API, kiểm .hlm trong bộ nhớ như P27, kho file đĩa + PostgreSQL; review subagent sửa 6 điểm; P47 | 673 + 16 qua; backend 91 qua | 3.2 |
| 2026-12-23 | 2E.4 | moduleChiaNhom, gói chia-nhom.json kiểm chặt; K-means, chọn tâm chạy theo khối, chuẩn bị bảng 294→28 ms; nghiệm thu 9.4 (ảnh chờ); P46 | 673 + 16 qua | 3.1 |
| 2026-12-23 | 2E.3 | chia.ts (chiaNhom, goiYK từng phần, tâm từng vòng trên mặt phẳng), nhom.ts (tên nhóm, mẫu mới), chayTheoBuoc; trang test; P45 | 644 + 16 qua | 2E.4 |
| 2026-12-23 | 2E.2 (bảng số) | chia-nhom/du-lieu.ts chọn cột số, ô lỗi, bỏ dòng; chung/doc-so.ts dùng chung; nút Chia nhóm ở trang test; P44. Phần ảnh vướng chờ 2D.2 | 619 + 16 qua | 2E.3 |
| 2026-12-23 | 2E.1 | chia-nhom/: chuẩn hóa, K-means từng vòng, k-means++, PCA Jacobi, silhouette; đối chiếu 6 ca scikit-learn; P43 | 608 + 16 qua | 2E.2 |
| 2026-12-23 | 2B.5 | moduleDuDoan, xây cây từng phần qua chayTungPhan, gói du-doan.json kiểm chặt khi mở; nghiệm thu 7.4; P42; review subagent: sửa chuẩn bị bảng chạy 2 lần; gộp 2C.1 | 578 + 16 qua | 2E.1 |
| 2026-12-23 | 2B.4 | ve-cay.ts (nút phẳng, câu hỏi có/không), du-doan-moi.ts (kiểm dòng mới, xác suất, đường đi); xem cây và dự đoán ở trang test; P40 | 513 + 16 qua sau khi gộp 1.6 | 2B.5 |
| 2026-12-23 | 1.6 | (Hoàng) chung/chay-nen.ts: chia nhỏ việc, điều tiết tiến độ, phiên huấn luyện dừng được; P39; trang test có ô thử không đơ trang | 499 + 16 qua | Mở PR |
| 2026-12-23 | 2B.3 | danh-gia.ts: độ chính xác, bảng nhầm lẫn, độ quan trọng khớp scikit-learn; nút Huấn luyện cây ở trang test; P38 | 470 + 16 qua | 2B.4 |
| 2026-12-23 | 2B.1 | Cây Gini sâu 3–4, one-hot, chia 80/20 theo hạt giống; đối chiếu 12 ca với scikit-learn; P37; gộp 1.2, 1.3 của Hoàng | 451 + 16 qua | 2B.3 |
| 2026-12-22 | 1.2, 1.3 | (Hoàng) ml/backend.ts, chung/kiem-tra-may.ts; ml/mo-hinh-nen.ts, MobileNet v2 và YAMNet ở public-models/ (LFS); P35, P36; gộp với main (tới 2A.4) | 420 + 16 qua | Làm 1.6 |
| 2026-12-22 | 2A.4 | moduleTuChoi theo khuôn, xuất nhập .hlm kèm bàn/luật/tham số, Zod khi mở; nghiệm thu 8.4; P34 | 341 + 16 qua | 2B.1 |
| 2026-12-22 | 2A.3 | Bản đồ trí nhớ, so bàn, cảnh báo 7a; mũi tên trên trang test | 319 + 16 qua | 2A.4 |
| 2026-12-22 | giao diện | Trang test: menu trái, thẻ, hộp báo, nhãn trạng thái, bàn cờ lưới bấm được, biểu đồ điểm, hoạt ảnh chạy thử | 312 + 16 qua | Bấm thử, 2A.3 |
| 2026-12-22 | 2A.2 | Q-learning, chạy thử, bộ sinh số có hạt giống; đo cách giảm độ tò mò; P33 | 312 + 16 qua | Giao diện trang test, 2A.3 |
| 2026-12-22 | 2A.1 | Bàn cờ: kích thước, 1 xe 1 đích, đường ngắn nhất, vật cản đang chặn; mục 6 trang test; P32 | 285 + 16 qua | 2A.2 |
| 2026-12-22 | dọn | Bỏ skill security-audit, viết gọn review-code và trien-khai, gộp nhật ký (P31) | 265 + 16 qua | Bấm thử 1.7 |
| 2026-12-22 | 1.7 | web-test (Vite) 5 mục, module giả trọn vòng, lint I4/P1 | 265 + 16 qua | Bấm thử trên trình duyệt |
| 2026-12-22 | 1.5 | chung/luu-tru: vùng, khóa bài cũ, hai trạng thái xuất, số bản sửa, mã bài, ketThuc; P14 PostgreSQL, P30 | 265 qua | |
| 2026-12-22 | 2B.2 | doc-bang (SheetJS 0.20.3, chặn zip bomb, CSV), kiem-tra-bang Dự đoán; P28, P29 | 228 qua | |
| 2026-12-22 | 1.4 | chung/hlm đọc ghi .hlm, chống zip bomb, mục lục và CRC-32; P27 | 146 qua | |
| 2026-12-22 | 0.1–1.1 | Lập repo, tài liệu, Q6–Q8, P17–P26, phân công 2 người; khung thư viện, khuôn module, lỗi, cấu hình, ESLint | 72 qua | |

## Cách ghi

- Mỗi lúc chỉ một việc ở trạng thái Đang làm.
- Việc quá lớn cho một phiên thì chia thành 1.4a, 1.4b, thêm dòng ngay dưới việc gốc. Việc gốc chỉ Xong khi mọi phần con xong. Bảng Tổng quan chỉ đếm việc gốc.
- Chỉ ghi Xong khi đạt mục 9 của `.claude/rules/quy-tac.md`. Test chưa chạy thì chưa Xong.
- "Bước tiếp theo" phải đủ cụ thể để phiên sau làm tiếp mà không cần hỏi lại: file nào, hàm nào, còn thiếu gì.
- Quyết định mới không ghi ở đây, ghi vào `docs/QUYET-DINH.md`.
