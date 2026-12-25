# Tiến độ

Đọc file này đầu mỗi phiên, cập nhật trước khi kết thúc phiên. Nội dung chi tiết từng việc ở `docs/KE-HOACH.md`.

## Đang ở đâu

- **Việc đang làm:** 4.1 (Hoàng) Chờ kiểm tay: anh đọc lại `docs/HUONG-DAN-THU-VIEN.md`. 4.3 (Huy) Chờ kiểm tay: cần đo máy thật
- **Làm tới bước:** 1.2, 1.3, 1.6, 2C Đọc xong 5/5, 2D Nhìn xong 4/4, 2F Nghe xong 5/5 (Hoàng). 2A xong 4/4, 2B Dự đoán xong 5/5, 2E Chia nhóm xong 4/4, giai đoạn 3 backend xong 3/3, 4.2 CI, 4.4 rà NFR, 4.5 rà bảo mật xong (Huy). 1.7 trang test đã bấm thử xong
- **Bước tiếp theo:** Hoàng đọc lại tài liệu 4.1, đạt thì ghi Xong; H3 vẫn chờ nhóm web trả lời (tạm theo P67). Rủi ro file nén dài cố ý của P61 đã chốt chấp nhận (25/12/2026). 4.3 (Huy): mang `docs/THU-MAY-THAT.md` đi đo máy phòng tin cũ, Chromebook, iPad, Android; cần chốt có sửa trang đứng của Đọc, Nhìn (biên dịch shader trước, lô 1 ảnh khi WASM, hay Web Worker) không; thêm bước Nghe vào mục Đo máy và test Playwright cho Nhìn, Nghe khi xong 2F. Xong 2F, 4.3 thì rà lại các NFR còn mở trong `docs/RA-SOAT-NFR.md`
- **Đang vướng:** không
- **Ai làm gì:** Hoàng là Người A, Huy là Người B. Phân công ở `docs/PHAN-CONG.xlsx`
- **Code đang dở, test đang đỏ:** không

## Tổng quan

| Phần | Xong |
| --- | --- |
| Giai đoạn 0. Khảo sát | 1/1 |
| Giai đoạn 1. Nền móng của thư viện | 7/7 |
| 2A. Tự chơi | 4/4 |
| 2B. Dự đoán | 5/5 |
| 2C. Đọc | 5/5 |
| 2D. Nhìn | 4/4 |
| 2E. Chia nhóm | 4/4 |
| 2F. Nghe | 5/5 |
| Giai đoạn 3. Backend Python | 3/3 |
| Giai đoạn 4. Bàn giao | 3/5 |
| **Tổng** | **41/43** |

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
| 1.6 | Chạy nền không đơ trang, tiến độ, dừng | Xong | 2026-12-23 | Hoàng. P39. Chưa kiểm: bấm tay trên trình duyệt thật (ô "Thử không đơ trang" ở trang Module giả), tab chạy nền, máy yếu |
| 1.7 | Trang test tạm: chọn chức năng, xem dữ liệu vào ra, xuất/nhập | Xong | 2026-12-25 | Bấm bằng Chrome headless qua CDP: kho, .hlm, bảng và cây, module giả trọn vòng (dừng, xuất, nhập, Kết thúc rồi mở lại trống), việc nặng; 0 lỗi console, 0 request ra ngoài. Chưa kiểm: Edge, Firefox, chuột tay |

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
| 2C.2 | Quản lý lớp và câu mẫu, nhập Excel/CSV, câu trùng | Xong | 2026-12-23 | Hoàng. P48. Đã bấm tay trên Chrome: nhập CSV đúng, CSV có lỗi (giữ dữ liệu cũ), câu trùng hai lớp. Chưa kiểm: file .xlsx thật |
| 2C.3 | Bộ phân loại nhỏ dùng chung, chạy trên 3 backend | Xong | 2026-12-23 | Hoàng. P49. Test Node: WASM thật, WebGPU và WebGL là backend giả mượn CPU. Chưa kiểm: GPU thật trên trình duyệt, máy yếu, 5.000 câu × 5.000 từ |
| 2C.4 | Đọc thử: % từng lớp, từ máy dựa vào, câu toàn từ lạ | Xong | 2026-12-23 | Hoàng. P50. Trang test mục Đọc có Huấn luyện, Dừng, Đọc thử. Chưa kiểm: bấm tay trên trình duyệt, GPU thật |
| 2C.5 | Xuất/nhập kèm từ điển (BR-V09) và nghiệm thu mục V.4 | Xong | 2026-12-23 | Hoàng. P51. Nghiệm thu V.4: 4 mục Đạt bằng test (Unikey, .xlsx/.xls/.csv tiếng Việt, câu toàn từ lạ, 500 câu không tăng tensor); 3 backend và xuất nhập Đạt trong Node. Chưa kiểm: GPU thật, xuất ở trình duyệt này nhập ở trình duyệt khác, bấm tay. Gói kèm mẫu chưa có (như module khác) |

### 2D. Nhìn

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2D.1 | Nhận ảnh từ file và webcam, cắt vuông 224×224 | Xong | 2026-12-24 | P52. `chung/anh.ts`, `chung/nhan-anh.ts` (dùng chung Chia nhóm). Anh Hoàng bấm tay trên Chrome/Edge đạt hết (JPEG, PNG, WebP, file lỗi, ảnh xoay, webcam, từ chối camera vẫn tải ảnh). Chưa kiểm: Firefox, Safari, máy yếu |
| 2D.2 | MobileNet rút đặc trưng, dùng chung với Chia nhóm | Xong | 2026-12-24 | P53. `ml/dac-trung.ts` `rutDacTrungAnh` (mỗi ảnh một lần, lô 4, quên khi Kết thúc). Test chạy MobileNet thật trên WASM; anh Hoàng bấm tay trên trang test đạt. Chưa kiểm: GPU thật (WebGPU, WebGL), máy yếu |
| 2D.3 | Quản lý lớp và ảnh, huấn luyện, nhìn thử 10 phút không rò bộ nhớ | Xong | 2026-12-24 | P54. `modules/nhin/du-lieu.ts`, `nhin-thu.ts`, `loiCamera`. Test 300 khung liên tục không tăng tensor (MobileNet thật, WASM); anh Hoàng bấm tay trên trang test đạt (học 100%, webcam 9,8 khung/giây). Chưa kiểm: GPU thật, camera thật chạy đủ 10 phút, Firefox, Safari, máy yếu |
| 2D.4 | Xuất/nhập (BR-H06) và nghiệm thu mục H.4 | Xong | 2026-12-25 | P59. `modules/nhin/module.ts` (`moduleNhin`), `luu-tam.ts` (tự lưu ảnh). Nghiệm thu H.4: 3 lớp × 8 ảnh học trên WASM (test), 300 khung không tăng tensor (test, thay 10 phút), từ chối camera vẫn tải ảnh (bấm tay 2D.1), xuất rồi nhập lệch ≤ 1 điểm (test, cùng máy), tải lại không mất ảnh (test IndexedDB giả). Anh Hoàng bấm tay đạt: tải lại trang lấy lại đủ ảnh, xuất rồi nhập ở trình duyệt khác, Kết thúc xóa sạch. Chưa kiểm: WebGPU, WebGL thật, camera thật 10 phút, máy yếu |

### 2E. Chia nhóm

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2E.1 | K-means, chuẩn hóa, PCA, silhouette và đối chiếu scikit-learn | Xong | 2026-12-23 | P43; 6 ca khớp scikit-learn 1.9.1. PCA 300×1280 mất 1,5 s, silhouette O(n²): 2E.2, 2E.3 phải chia nhỏ |
| 2E.2 | Nhận ảnh và bảng số, lấy đặc trưng bằng MobileNet | Xong | 2026-12-24 | P44 (bảng số), P55 (ảnh). Ảnh tổng hợp 3 màu chia đúng 3 nhóm với MobileNet thật; chưa thử bộ ảnh quả thật, chưa bấm tay trang test, chưa đo 500 ảnh trên máy yếu |
| 2E.3 | Trả tâm từng vòng, gợi ý K, chia lại, đặt tên nhóm, xếp mẫu mới | Xong | 2026-12-23 | P45; trên bảng số. Chưa kiểm: bấm tay trên trình duyệt, hoạt ảnh thật (giao diện thật), ảnh chờ 2E.2 |
| 2E.4 | Xuất/nhập và nghiệm thu mục 9.4 | Xong | 2026-12-23 | P46; nghiệm thu 9.4 trên bảng số: tiêu chí 1, 3 (thư viện), 4 Đạt; tiêu chí 2 Đạt với ảnh tổng hợp 3 màu (2E.2, chưa thử ảnh quả thật), luồng 2b qua `nhanNhieuTepAnh` (P52). Chưa kiểm: bấm tay trên trình duyệt |

### 2F. Nghe

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 2F.1 | Thu âm, đổi về 16 kHz mono, cắt mẫu 1 giây | Xong | 2026-12-25 | P61. Bấm tay đạt (micro, nhiều file, file hỏng, ngắn, dài, lọc tiếng cao). `modules/nghe/tep-am.ts`, `cat-mau.ts`, `thu-am.ts`; trang test mục Nghe. Chưa kiểm: micro thật, giải mã MP3/M4A/OGG, AudioWorklet và đường lùi ScriptProcessor, Safari. Còn rủi ro file nén dài cố ý (P61, chờ chốt) |
| 2F.2 | Quản lý lớp và mẫu, xử lý từ chối micro | Xong | 2026-12-25 | P62. Bấm tay đạt (lớp nền, kiểm tra, ghi 8 mẫu, Dừng, tải file, từ chối micro). `modules/nghe/du-lieu.ts`, `loiMicro` trong `thu-am.ts`; trang test mục Nghe theo lớp. Chưa kiểm: từ chối quyền micro trên trình duyệt thật, trang không có https, Safari |
| 2F.3 | YAMNet và bộ phân loại, chạy được trên cả 3 backend | Xong | 2026-12-25 | P64. Bấm tay đạt (huấn luyện, học lại không chạy lại mẫu cũ, Dừng, thiếu mẫu). `ml/dac-trung-am.ts` (trung bình nhúng YAMNet 1.024 số, mỗi mẫu một lần, `rutCoNho` dùng chung với ảnh), `modules/nghe/nghe-thu.ts` (`huanLuyenNghe`), nút Huấn luyện ở trang Nghe. Đột biến: 33, bắt 30, 3 tương đương. Chưa kiểm: WebGPU, WebGL thật trên GPU (Node giả bằng kernel CPU), tốc độ máy phòng tin |
| 2F.4 | Nghe thử liên tục, ngưỡng tin cậy, 10 phút không rò bộ nhớ | Xong | 2026-12-25 | P65. Bấm tay đạt (micro thật: phòng im ra Tiếng ồn nền, vỗ tay, ngưỡng, tắt, học lại, Xóa hết, file); sửa nút Thêm lớp trang test (đọc tên sau khi xóa ô). `ngheThu`, `batDauNgheThu` (`nghe-thu.ts`), `moNgheLienTuc` vòng đệm 1 giây (`thu-am.ts`); test 1.200 lượt (10 phút) không tăng tensor; Bước 3 trang Nghe. Đột biến: 26, bắt 25, 1 tương đương. Chưa kiểm: micro thật nghe lâu, phòng im lặng thật, đường lùi ScriptProcessor khi micro tắt, tab chạy nền, máy phòng tin |
| 2F.5 | Xuất/nhập (BR-N07) và nghiệm thu mục 6.4 | Xong | 2026-12-25 | P66. Bấm tay đạt (tự lưu, lấy lại sau tải lại trang, xuất rồi nhập, nhập file chức năng khác bị từ chối, Kết thúc xóa sạch). `moduleNghe` (`modules/nghe/module.ts`: `nghe.json` kèm `TIEN_XU_LY_AM`, thiếu hay khác thì BR-X02, không có lớp nền thì BR-X06), `taoBoTuLuuNghe` (`luu-tam.ts`, luôn có lớp nền BR-N01); trang Nghe: Tự lưu mẫu, Bước 4 Xuất/Nhập. Nghiệm thu 6.4: đủ 5 mục có test (3 backend 2F.3, 10 phút 2F.4, phòng im 2F.3, từ chối micro 2F.2, tải lại trang 2F.5). Đột biến: 30, bắt 29, 1 tương đương. Chưa kiểm: IndexedDB trình duyệt thật và lúc đầy, GPU thật, micro thật, Safari |

### Giai đoạn 3. Backend Python

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 3.1 | API lưu, mở, ghi đè, xóa file `.hlm`, khóa API chung, PostgreSQL | Xong | 2026-12-23 | P47; 91 test backend qua (có PostgreSQL 17 thật trong Docker). Chưa kiểm: chạy uvicorn thật sau Nginx (3.3), máy chủ Linux |
| 3.2 | Nối thư viện với backend, thử trên trang test | Xong | 2026-12-24 | P56. Chạy thật: thư viện → proxy Vite → backend → PostgreSQL 17 (lưu, mở, ghi đè, xóa, file xấu). Chưa kiểm: bấm tay các nút trên trình duyệt thật |
| 3.3 | Docker (cả PostgreSQL), Nginx phát mô hình nền, HTTPS | Xong | 2026-12-25 | P57; cụm chạy thật trên máy, `kiem-tra-cum.sh` đạt 13/13 (chứng chỉ tự ký). Chưa kiểm: chứng chỉ thật, máy chủ Linux, sao lưu PostgreSQL và thư mục bài |

### Giai đoạn 4. Bàn giao

| Mã | Việc | Trạng thái | Ngày xong | Ghi chú |
| --- | --- | --- | --- | --- |
| 4.1 | Tài liệu dùng thư viện và API cho người làm web thật | Chờ kiểm tay | 2026-12-25 | P67. `docs/HUONG-DAN-THU-VIEN.md` (cài bằng file `.tgz`, server phát gì, khởi động, quy ước, 6 chức năng, `.hlm`, kho trên máy, API backend, giới hạn); code mẫu `web-test/vi-du/` kiểm kiểu, lint, `tests/huong-dan.test.ts` so với tài liệu; đã thử cài gói vào dự án Vite trống và build được. H3 chưa trả lời. Chưa kiểm: framework thật của web thật |
| 4.2 | CI: test, lint, build. Playwright trên Chrome, Edge, Firefox, WebKit | Xong | 2026-12-25 | Huy làm thay A. `.github/workflows/ci.yml`, `web-test/e2e/` 7 test × 4 trình duyệt qua trên máy; ép WASM chạy cả 4 (P60). CI trên GitHub chạy lần đầu: cả 3 job qua. Chưa kiểm: Safari thật, Nhìn và Nghe trên trình duyệt |
| 4.3 | Thử máy thật: có GPU, không GPU, máy phòng tin học cũ | Chờ kiểm tay | | Huy làm thay A. H4: máy phòng tin cũ 4 GB (P63). Mục Đo máy trên trang test, `docs/THU-MAY-THAT.md`; đã đo máy dev 4 trình duyệt và giả lập máy yếu: Đọc, Nhìn quá ngưỡng đơ trên WebGL và WASM. Còn đo máy thật (phòng tin, Chromebook, iPad, Android) |
| 4.4 | Rà lại mọi NFR ở BA mục 11 | Xong | 2026-12-25 | `docs/RA-SOAT-NFR.md`: không mục Chưa đạt ở phần đã làm; rà lại khi xong 2F, 2D.4, 4.2, 4.3 (NFR-01, 03, 04, 06, 15) |
| 4.5 | Rà bảo mật toàn bộ: cài lại security-audit, chạy full audit | Xong | 2026-12-25 | Phần lõi, 4 phát hiện (2 vừa, 2 thấp) đã sửa (P58); chưa chạy dependency check, rà chéo vòng 2, lifecycle, variant |

## Nhật ký

Mới nhất ở trên, mỗi phiên một dòng. Quá 15 dòng thì gộp các dòng cũ thành một dòng tóm tắt.

| Ngày | Việc | Đã làm | Kết quả test | Để lại cho phiên sau |
| --- | --- | --- | --- | --- |
| 2026-12-25 | 4.1 | (Hoàng) docs/HUONG-DAN-THU-VIEN.md cho nhóm web, 12 code mẫu kiểm kiểu và so với tài liệu, thử cài gói .tgz vào Vite trống; tự review: sửa mẫu tự lưu; P67 | 1150 + 18 qua | đọc lại 4.1 |
| 2026-12-25 | 2F.5 | (Hoàng) moduleNghe xuất/nhập kèm tiền xử lý âm, tự lưu mẫu (lớp nền luôn có), trang test tự lưu và Bước 4; review subagent Đạt cần lưu ý, 4 gợi ý đã sửa; P66 | 1150 + 16 qua; bấm tay đạt | giai đoạn 4 |
| 2026-12-25 | 2F.4 | (Hoàng) nghe thử một mẫu và liên tục bằng micro, ngưỡng BR-N06, micro im báo UC-N2, 10 phút không rò; review Đạt cần lưu ý, 4 gợi ý đã sửa; P65 | 1114 + 16 qua; bấm tay đạt | 2F.5 |
| 2026-12-25 | 2F.3 | (Hoàng) YAMNet rút đặc trưng âm, huấn luyện Nghe, 3 backend (WebGPU, WebGL giả); P61 chốt chấp nhận rủi ro; review Đạt, 1 gợi ý đã sửa; P64 | 1086 + 16 qua; bấm tay đạt | 2F.4 |
| 2026-12-25 | 4.3 | Mục Đo máy trên trang test, docs/THU-MAY-THAT.md, e2e do-may; đo máy dev 4 trình duyệt + giả lập máy yếu: Đọc, Nhìn quá 200 ms; P63, H4 | 969 + 16; e2e 32 qua | đo máy thật; sau khi merge main (2F dùng P61, P62; 4.3 thành P63) |
| 2026-12-25 | 2F.2 | (Hoàng) lớp và mẫu Nghe, lớp Tiếng ồn nền không xóa, không đổi tên (BR-N01), kiểm BR-N02, N03, loiMicro (luồng 3a); review subagent: 3 gợi ý đã sửa; P62 | 1053 + 16 qua; bấm tay đạt | 2F.3 |
| 2026-12-25 | 2F.1 | (Hoàng) nhận file âm thanh (WAV đọc bằng TS), về 16 kHz một kênh bằng bộ lọc tự viết, cắt mẫu P11, ghi 1 giây từ micro; review subagent: WAV data 0, mở micro treo; P61 | 1029 + 16 qua; bấm tay đạt; sau khi merge main (4.2 dùng P60, 2F.1 thành P61) | 2F.2 |
| 2026-12-25 | 4.2 | CI GitHub Actions (check, build, Playwright, pytest + PostgreSQL); Playwright 1.66.1, 7 test × 4 trình duyệt; trang test kiểm máy khi mở, phát .wasm ở /tfjs-wasm/; P60 | 935 + 16 qua; e2e 28 qua | CI lần đầu |
| 2026-12-25 | 2D.4 | (Hoàng) moduleNhin xuất/nhập kèm tiền xử lý (thiếu hay khác thì BR-X02), tự lưu ảnh vào kho trên máy, trang test Bước 0 và 4; review subagent: bộ tự lưu nhớ ảnh bài cũ; P59 | 959 + 16 qua; bấm tay đạt; sau khi merge main (P57, P58 của Huy, 2D.4 thành P59): 969 + 16 | 2F |
| 2026-12-25 | 1.7 | Bấm thử trang test bằng Chrome headless (CDP): 5 mục chạy được, module giả trọn vòng, Kết thúc rồi mở lại trống; 0 lỗi console, 0 request ngoài | 935 + 16 qua (không đổi) | đỡ 2F/4.x |
| 2026-12-25 | 4.5 | security-audit phần lõi: 4 phát hiện đã sửa (csv nhị phân, vùng nén chồng, tiepTuc quá hạn, nhóm dưới 3 mẫu không xuất); P58 | 935 + 16 qua | 1.7 kiểm tay |
| 2026-12-25 | 4.4 | docs/RA-SOAT-NFR.md: 15 NFR, 11 Đạt, 1 Ngoài phạm vi (Sentry, P15), 3 Chưa kiểm được (trình duyệt, máy thật); không Chưa đạt | 925 + 16 qua; backend 94 | 4.5 |
| 2026-12-25 | 3.3 | may-chu/: compose PostgreSQL + backend + Nginx 1.30 HTTPS, proxy gắn khóa, log không mã bài, giới hạn ghi, chặn đĩa đầy; kiem-tra-cum 13/13; P57 | backend 94 qua; thu-vien 925 + 16 (không đổi) | 4.4 |
| 2026-12-24 | 3.2 | chung/luu-bai.ts (khách lưu bài không giữ khóa), proxy Vite gắn khóa phía Node, nút trên trang .hlm; chạy thật tới PostgreSQL; review sửa 2 lỗi; P56 | 925 + 16 qua | 3.3 |
| 2026-12-24 | 2E.2 (ảnh) | chiaNhomAnh, goiYKAnh, xepAnhMoi qua MobileNet (P53), module loại anh, gói khai MobileNet; review subagent sửa 3 điểm; P55 | 903 + 16 qua | 3.2 |
| 2026-12-24 | 2D.3 | (Hoàng) lớp và ảnh, `huanLuyenNhin`, `nhinThu` có ngưỡng, `batDauNhinThu` tối đa 10 khung/giây không chồng lượt; trang test 3 bước; bấm tay đạt; review subagent: khiLoi sau dung, lỗi lạ bỏ lượt mãi; P54 | 890 + 16 qua; bấm tay đạt | 2D.4 |
| 2026-12-24 | 2D.2 | (Hoàng) `rutDacTrungAnh`: MobileNet mỗi ảnh một lần, lô 4, chuyển backend chạy lại, quên khi Kết thúc; trang test phát mô hình nền; bấm tay đạt; review subagent: lỗi giao diện không làm hỏng backend, test đếm tensor; P53 | 848 + 16 qua | 2D.3 |
| 2026-12-24 | 2D.1 | (Hoàng) nhận ảnh: định dạng theo byte đầu, chặn ảnh khổng lồ trước giải mã, cắt vuông, thu 224 bằng TS, webcam; review subagent: file không đọc được, camera bấm 2 lần; P52 | 825 + 16 qua; bấm tay đạt | 2D.2 |
| 2026-12-23 | 2C.5 | (Hoàng) moduleDoc, lưu và nạp trọng số an toàn (không dựng mạng theo file), doc.json kèm từ điển; nghiệm thu V.4; review subagent: sửa bài tự xuất không mở lại được; P51 | 775 + 16 qua | 2D.1 |
| 2026-12-23 | 2C.4 | (Hoàng) doc/doc-thu.ts: huanLuyenDoc, docThu (% từng lớp, 3 từ dựa vào, chưa gặp); trang test Huấn luyện, Dừng, Đọc thử; Kết thúc dọn Đọc; P50 | 754 + 16 qua | 2C.5 |
| 2026-12-23 | 2C.3 | (Hoàng) ml/bo-phan-loai.ts: dense relu, dropout, softmax, Adam, vòng học tự viết có hạt giống, Dừng từng lô, chuyển backend, lô dự đoán; P49 | 740 + 16 qua | 2C.4 |
| 2026-12-23 | 2C.2 | (Hoàng) doc/du-lieu.ts: thêm, sửa, xóa lớp và câu; kiểm BR-V01/02/03/07; nhập Excel/CSV hai cột, gộp lớp trùng tên; trang test mục Đọc; P48; review subagent Đạt, cần lưu ý: thêm vị trí lỗi tên lớp và 6 test; sửa dòng 1.6 bị trộn; gộp main (tới 3.1), đổi P44 thành P48 | 711 + 16 qua sau khi gộp | 2C.3 |
| 2026-12-23 | 2C.1 | (Hoàng) modules/doc: chuẩn hóa NFC, tách tiếng và cặp hai tiếng, từ điển 5.000 mục, câu thành dãy số; P41 | 541 + 16 qua | 2C.2 |
| 2026-12-23 | 3.1 | backend/: FastAPI 4 đường dẫn /v1, khóa API, kiểm .hlm trong bộ nhớ như P27, kho file đĩa + PostgreSQL; review subagent sửa 6 điểm; P47 | 673 + 16 qua; backend 91 qua | 3.2 |
| 2026-12-23 | 2E.4 | moduleChiaNhom, gói chia-nhom.json kiểm chặt; K-means, chọn tâm chạy theo khối, chuẩn bị bảng 294→28 ms; nghiệm thu 9.4 (ảnh chờ); P46 | 673 + 16 qua | 3.1 |
| 2026-12-23 | 2E.3 | chia.ts (chiaNhom, goiYK từng phần, tâm từng vòng trên mặt phẳng), nhom.ts (tên nhóm, mẫu mới), chayTheoBuoc; trang test; P45 | 644 + 16 qua | 2E.4 |
| 2026-12-23 | 2E.2 (bảng số) | chia-nhom/du-lieu.ts chọn cột số, ô lỗi, bỏ dòng; chung/doc-so.ts dùng chung; nút Chia nhóm ở trang test; P44. Phần ảnh vướng chờ 2D.2 | 619 + 16 qua | 2E.3 |
| 2026-12-23 | 2E.1 | chia-nhom/: chuẩn hóa, K-means từng vòng, k-means++, PCA Jacobi, silhouette; đối chiếu 6 ca scikit-learn; P43 | 608 + 16 qua | 2E.2 |
| 2026-12-23 | 2B.5 | moduleDuDoan, xây cây từng phần qua chayTungPhan, gói du-doan.json kiểm chặt khi mở; nghiệm thu 7.4; P42; review subagent: sửa chuẩn bị bảng chạy 2 lần; gộp 2C.1 | 578 + 16 qua | 2E.1 |
| 2026-12-23 | 2B.4 | ve-cay.ts (nút phẳng, câu hỏi có/không), du-doan-moi.ts (kiểm dòng mới, xác suất, đường đi); xem cây và dự đoán ở trang test; P40 | 513 + 16 qua sau khi gộp 1.6 | 2B.5 |
| 2026-12-23 | 1.6 | (Hoàng) chung/chay-nen.ts: chia nhỏ việc, điều tiết tiến độ, phiên huấn luyện dừng được; P39; trang test có ô thử không đơ trang | 499 + 16 qua | Mở PR |
| 2026-12-22, 23 | 0.1–2B.3 | Gộp: lập repo, tài liệu, khung thư viện; .hlm (P27), doc-bang (P28, P29), luu-tru (P14, P30), trang test; Tự chơi 2A (P32–P34); 1.2, 1.3 (P35, P36); cây Gini và đánh giá khớp scikit-learn (P37, P38) | 72 → 470 qua | |

## Cách ghi

- Mỗi lúc chỉ một việc ở trạng thái Đang làm.
- Việc quá lớn cho một phiên thì chia thành 1.4a, 1.4b, thêm dòng ngay dưới việc gốc. Việc gốc chỉ Xong khi mọi phần con xong. Bảng Tổng quan chỉ đếm việc gốc.
- Chỉ ghi Xong khi đạt mục 9 của `.claude/rules/quy-tac.md`. Test chưa chạy thì chưa Xong.
- "Bước tiếp theo" phải đủ cụ thể để phiên sau làm tiếp mà không cần hỏi lại: file nào, hàm nào, còn thiếu gì.
- Quyết định mới không ghi ở đây, ghi vào `docs/QUYET-DINH.md`.
