# Rà soát yêu cầu phi chức năng (việc 4.4)

Rà ngày 25/12/2026 trên `main` sau việc 3.3, theo BA mục 11 và `docs/QUYET-DINH.md`. Bằng chứng là test đã chạy thật: `thu-vien` 925/925 qua (số test mang mã NFR ghi trong ngoặc), backend 94/94, cụm Docker `may-chu/kiem-tra-cum.sh` 13/13. Đọc code thấy có vẻ đúng không tính là Đạt.

Trạng thái: **Đạt** (có bằng chứng chạy thật) · **Chưa đạt** (có bằng chứng là sai) · **Chưa kiểm được** (cần máy, trình duyệt hay việc chưa làm) · **Ngoài phạm vi** (thuộc web thật hay đã chốt khác).

| Mã | Trạng thái | Bằng chứng, hoặc còn thiếu gì |
| --- | --- | --- |
| NFR-01 Tương thích | Chưa kiểm được | Phần "không GPU vẫn chạy bằng WASM": Đạt, test lớp ML chạy TF.js WASM trong Node (`tests/ml/backend.test.ts`). 4.2: Playwright `web-test/e2e/` 7 test × Chrome, Edge, Firefox, WebKit đều qua (kho, Dự đoán, Chia nhóm bảng, Đọc huấn luyện bằng TF.js, Tự chơi, module giả, việc nặng; ép WASM cũng chạy cả 4), P59. Còn chờ: Safari thật trên macOS, Nhìn và Nghe trên trình duyệt (camera, micro), máy thật (4.3). |
| NFR-02 Tự chuyển backend | Đạt | 40 test: thứ tự WebGPU → WebGL → WASM, lỗi giữa chừng thì chuyển và chạy lại từ đầu (P35; `backend.test.ts`, `mo-hinh-nen.test.ts`). Chưa thử GPU thật (4.3). |
| NFR-03 Không rò bộ nhớ | Đạt | 22 test: số tensor không tăng sau nhiều lần chạy, đặt lại lớp ML xóa hết tensor, nạp mô hình nền nhiều lần không rò. Tự chơi, Dự đoán, Chia nhóm bảng số là TypeScript thuần, không tạo tensor. Nghe chưa làm (2F). |
| NFR-04 Không đơ trang, tiến độ, Dừng | Đạt (phần đã làm) | 54 test: `chayTungPhan`, `chayTheoBuoc`, `taoPhienHuanLuyen` (P39); Dự đoán xây cây từng bước (P42), Chia nhóm chạy theo khối, bảng 5000 × 50 đo được đoạn liền dài nhất dưới 40 ms (P46); Đọc, Nhìn nhả luồng mỗi lô. Thư viện trả tiến độ và nhận AbortSignal, thanh tiến độ và nút là của giao diện. Còn: Tự chơi `huanLuyenQ` vẫn đồng bộ (46 ms máy dev, P39 ghi đo trên máy yếu quá 100 ms thì chia nhỏ), chưa đo máy yếu (4.3); Nghe chưa làm. |
| NFR-05 Kiểm cấu hình máy | Đạt | 17 test `kiem-tra-may.test.ts`: không backend nào chạy được thì báo rõ, không sập; không GPU, ít RAM thì cảnh báo; thiếu micro, âm thanh báo riêng cho Nghe; mọi câu báo tiếng Việt. Thiếu IndexedDB thì nhắc xuất file (test NFR-06). |
| NFR-06 Tự lưu trong buổi học, Kết thúc thì xóa | Đạt ở thư viện | `KhoBai` (P30): số thế hệ, cảnh báo khi Kết thúc, `ketThuc()` xóa sạch (test `luu-tru.test.ts`). Chạy thử 25/12: mô hình Tự chơi, Dự đoán, Chia nhóm và bảng số ghi vào IndexedDB, mở kho lại (như tải lại trang) vẫn dự đoán giống hệt. Gọi `ghi` sau mỗi thay đổi là việc của web thật; Nhìn tự lưu ảnh ở 2D.4 (chưa làm), Nghe ở 2F. |
| NFR-07 Tiếng Việt | Đạt | Mọi lỗi trả ra là `LoiHuanLuyenMay` có mã và câu tiếng Việt (P26), backend trả `{ma, thongBao}` tiếng Việt. Vài `throw new Error` trong lớp ML đều được `chayCoDuPhong` bắt rồi đổi thành lỗi có mã. Chữ trên giao diện thật: ngoài phạm vi. |
| NFR-08 HTTPS | Đạt | `kiem-tra-cum.sh`: HTTP chuyển 301 sang HTTPS, TLS 1.2 và 1.3, HSTS (P57). Chưa có chứng chỉ thật của máy chủ thật. |
| NFR-09 Dữ liệu ở lại trên máy | Đạt | "Kèm dữ liệu mẫu" mặc định tắt (`taoFileHlm`, BR-X03); gói mô hình mọi module không có mẫu hay kết quả từng dòng (test BR-D06, P46, P55); khách lưu bài không giữ khóa, chỉ gửi file học sinh chọn lưu (P56). |
| NFR-10 File nhập không đáng tin | Đạt | 35 test thư viện (zip bomb, tên tệp, mục lục, CRC, Zod) và 60 test kiểm .hlm ở backend cùng luật P27; mỗi module mở gói bằng Zod chặt, có giới hạn cỡ. |
| NFR-11 Mô hình nền ở server công ty, lưu đệm | Đạt | 18 test `mo-hinh-nen.test.ts`: chỉ tải cùng origin, kiểm số byte và SHA-256, bộ đệm hỏng thì tải lại (P36); Nginx phát đúng từng byte (`kiem-tra-cum.sh`). |
| NFR-12 Khóa phiên bản TF.js | Đạt | `thu-vien/package.json` khóa `4.22.0` không có `^`, `package-lock.json` cùng bản; 2 test: ba gói khai đúng 4.22.0, TF.js đang chạy là 4.22.0. |
| NFR-13 Gửi lỗi về Sentry | Ngoài phạm vi | P15: chưa gắn Sentry, web thật tự nối. Thư viện có `baoCaoLoi` (bản báo cáo không chứa dữ liệu học sinh) và `backendDangDung()` để gửi kèm backend TF.js đang chạy. |
| NFR-14 Thêm chức năng chỉ cần thêm module | Đạt | Khuôn `ModuleChucNang` (mục 3 QUYET-DINH), các module đã làm theo khuôn; 52 test luật ESLint kiến trúc: chỉ `src/ml/` import TF.js, module không import module khác. |
| NFR-15 Thử máy thật | Chưa kiểm được | Chờ 4.3 (máy phòng tin học cũ, Chromebook, iPad, Android). |

**Kết luận:** không có mục Chưa đạt ở phần đã làm. Còn mở, phải rà lại khi xong:

- 2F Nghe: NFR-03, NFR-04, NFR-06 cho Nghe.
- 2D.4 Nhìn: tự lưu ảnh (NFR-06).
- 4.2 Playwright, 4.3 máy thật: NFR-01, NFR-02 trên GPU thật, NFR-04 trên máy yếu (kể cả Tự chơi), NFR-15.
- Máy chủ thật: chứng chỉ HTTPS thật (NFR-08).
