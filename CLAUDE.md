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
| Review trước khi ghi Xong | skill `/review-code` |
| Ai có thể tấn công, bảo vệ cái gì | `docs/threat-model.md` |
| Cây thư mục, code đặt ở đâu | `docs/CAU-TRUC.md` |
| Đang làm tới đâu | `docs/TIEN-DO.md` |
| Hướng dẫn cho người làm web thật (sửa API thì sửa cả `web-test/vi-du/`) | `docs/HUONG-DAN-THU-VIEN.md` |
| Việc cần làm, chi tiết | `docs/KE-HOACH.md` |
| Điều đã chốt, **thắng BA khi khác nhau** | `docs/QUYET-DINH.md` |
| Đặc tả Nhìn, Đọc (BA không có) | `docs/DAC-TA-NHIN-DOC.md` |
| Đặc tả gốc | `docs/ba/`: 04 kiến trúc, 06 nghe, 07 dự đoán, 08 tự chơi, 09 chia nhóm, 10 xuất/nhập và lưu bài, 11 yêu cầu chất lượng |

## Cấu trúc và lệnh

Cây thư mục và chỗ đặt code mới: `docs/CAU-TRUC.md`. Đọc trước khi tạo file.

Chạy ở gốc repo, sau `npm install`. Cần Node 22.13 trở lên. `npm install` cần vào được cả `registry.npmjs.org` và `cdn.sheetjs.com` (SheetJS cài từ đó, P28).

| Việc | Lệnh | Có từ |
| --- | --- | --- |
| Kiểm tra hết trước khi ghi Xong (kiểu, lint, test, cả `thu-vien` và `web-test`) | `npm run check` | 1.1 |
| Test (cả hai workspace; riêng một cái: `npm test --workspace thu-vien`) | `npm test` | 1.1 |
| Test trang test trên Chrome, Edge, Firefox, WebKit (lần đầu: `npx -w web-test playwright install firefox webkit`; một trình duyệt: `cd web-test && npx playwright test --project=firefox`). Không nằm trong `check`; CI chạy cả hai | `npm run e2e` | 4.2 |
| Kiểm tra kiểu (cả hai workspace) | `npm run typecheck` | 1.1 |
| Lint cả hai workspace (luật kiến trúc ở `thu-vien/eslint.config.js`, luật I4 và P1 ở `web-test/eslint.config.js`) | `npm run lint` | 1.1 |
| Build thư viện ra `thu-vien/dist/` | `npm run build` | 1.1 |
| Trang test, mở http://localhost:5173 (cổng bận thì báo lỗi, không tự đổi). Muốn thử lưu bài lên máy chủ: chạy backend (`cd backend && .venv/Scripts/python -m uvicorn app.main:tao_app_tu_moi_truong --factory --port 8000 --no-access-log`, cần `HLM_API_KEY`, `HLM_DATABASE_URL`, `HLM_THU_MUC_FILE`) rồi `npm run dev` với cùng `HLM_API_KEY` (P56) | `npm run dev` | 1.7, 3.2 |
| Tạo lại dữ liệu so với scikit-learn (cài venv: xem đầu `tools/doi-chieu/cay_quyet_dinh.py`) | `tools/doi-chieu/.venv/Scripts/python -I tools/doi-chieu/cay_quyet_dinh.py` (cây), `... chia_nhom.py` (chia nhóm) | 2B.1, 2E.1 |
| Chạy cả cụm máy chủ (PostgreSQL, backend, Nginx HTTPS; cần Docker): chép `may-chu/.env.example` thành `may-chu/.env` rồi điền, chạy `bash may-chu/tao-chung-chi-thu.sh` để có chứng chỉ thử. Kiểm cụm: `bash may-chu/kiem-tra-cum.sh <cổng https> <cổng http>`. Tắt: `docker compose down` trong `may-chu/` | `cd may-chu && docker compose --env-file .env up -d --build` | 3.3 |
| Test backend (cài: `python -m venv backend/.venv` rồi `backend/.venv/Scripts/python -m pip install -r backend/requirements-dev.txt`). Test PostgreSQL cần biến `HLM_DATABASE_URL_TEST`, không có thì bỏ qua; PostgreSQL test chạy bằng Docker: `docker run -d --name hlm-pg-test -e POSTGRES_USER=hlm -e POSTGRES_PASSWORD=<mật khẩu> -e POSTGRES_DB=hlm_test -p 127.0.0.1:55433:5432 postgres:17` | `cd backend && .venv/Scripts/python -m pytest` | 3.1 |

Máy dev: Windows 11, Node 22.19, npm 10.9 (không có pnpm), Python 3.11 và pip (không có uv), Docker 29, Git LFS 3.7. Shell có cả PowerShell và Git Bash. Công cụ và phiên bản khóa: P22 trong `docs/QUYET-DINH.md`.
