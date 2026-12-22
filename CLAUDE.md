# Huấn luyện máy: tổng quan dự án

> **Đầu mỗi phiên:** đọc `docs/TIEN-DO.md` để biết đang làm tới đâu.

## Dự án là gì

Học sinh **tự tay dạy máy học, không cần biết lập trình**: đưa ví dụ vào, bấm Huấn luyện, rồi thử xem máy học được gì. Dự án làm lại Dạy máy nhìn (ảnh) và Dạy máy đọc (chữ) bằng TF.js (Q6), thêm 4 chức năng mới và phần xuất/nhập mô hình.

| Chức năng | Học sinh làm gì | Máy học bằng |
| --- | --- | --- |
| Đọc (`doc`), làm lại | Gõ vài câu cho mỗi loại, máy xếp câu mới vào loại nào | Từ điển tiếng + bộ phân loại nhỏ |
| Nhìn (`nhin`), làm lại | Chụp webcam hoặc tải ảnh, máy nhận ra vật gì | MobileNet + bộ phân loại nhỏ |
| Tự chơi (`tu-choi`) | Dựng bàn cờ, đặt điểm thưởng/phạt, xem xe tự tìm đường | Q-learning |
| Dự đoán (`du-doan`) | Nhập bảng số liệu, máy đoán ví dụ hôm nay có mưa không | Cây quyết định |
| Chia nhóm (`chia-nhom`) | Đưa nhiều ảnh hoặc số liệu, máy tự xếp nhóm | K-means, thêm MobileNet nếu là ảnh |
| Nghe (`nghe`) | Ghi âm vài loại tiếng, máy nhận ra tiếng nào | YAMNet + bộ phân loại nhỏ |
| Xuất/nhập | Lưu bài ra file `.hlm` để mang về hoặc gửi bạn | File zip |

## Mình làm ba thứ

1. **Thư viện học máy** (TypeScript, TensorFlow.js): chạy trong trình duyệt, dùng GPU của máy học sinh. Đây là phần chính.
2. **Backend lưu bài** (Python, FastAPI): nhận, trả và xóa file `.hlm`. Không tính toán học máy.
3. **Trang test tạm**: HTML đơn giản để thử thư viện. Không cần đẹp.

```
Web thật (nhóm khác làm) ──import──▶ Thư viện học máy ──▶ TensorFlow.js ──▶ GPU máy học sinh
Server thật ──gọi API──▶ Backend Python ──▶ file .hlm
```

## Chưa làm

Giao diện thật, tài khoản, phân quyền, chia sẻ, đóng gói app, huấn luyện trên server.

## Thứ tự làm

Khảo sát → nền móng → Tự chơi → Dự đoán → Đọc → Nhìn → Chia nhóm → Nghe → backend → bàn giao (P19).

## Cần gì đọc nấy

| Cần | File |
| --- | --- |
| Quy tắc bắt buộc | `.claude/rules/quy-tac.md` (tự nạp) |
| Cách làm một việc | skill `/trien-khai` |
| Review trước khi ghi Xong | skill `/review-code`, phần bảo mật dùng skill `security-audit` của Cloudflare |
| Ai có thể tấn công, bảo vệ cái gì | `docs/threat-model.md` |
| Cây thư mục, code đặt ở đâu | `docs/CAU-TRUC.md` |
| Đang làm tới đâu | `docs/TIEN-DO.md` |
| Việc cần làm, chi tiết | `docs/KE-HOACH.md` |
| Điều đã chốt, **thắng BA khi khác nhau** | `docs/QUYET-DINH.md` |
| Đặc tả Nhìn, Đọc (BA không có) | `docs/DAC-TA-NHIN-DOC.md` |
| Đặc tả gốc | `docs/ba/`: 04 kiến trúc, 06 nghe, 07 dự đoán, 08 tự chơi, 09 chia nhóm, 10 xuất/nhập và lưu bài, 11 yêu cầu chất lượng |

## Cấu trúc và lệnh

Cây thư mục và chỗ đặt code mới: `docs/CAU-TRUC.md`. Đọc trước khi tạo file.

Khảo sát 22/12/2026: repo chỉ có tài liệu, **chưa có lệnh nào chạy được**. Việc 1.1 tạo các lệnh dưới đây; làm xong 1.1 thì sửa bảng này thành lệnh thật.

| Việc | Lệnh dự kiến, chạy ở gốc repo |
| --- | --- |
| Trang test | `npm run dev` |
| Build thư viện | `npm run build` |
| Test | `npm test` |
| Kiểm tra kiểu | `npm run typecheck` |
| Lint | `npm run lint` |
| Test backend | `cd backend && python -m pytest` |

Máy dev: Windows 11, Node 22.19, npm 10.9 (không có pnpm), Python 3.11 và pip (không có uv), Docker 29, Git LFS 3.7. Shell có cả PowerShell và Git Bash. Công cụ và phiên bản khóa: P22 trong `docs/QUYET-DINH.md`.
