---
name: trien-khai
description: Quy trình triển khai dự án Huấn luyện máy. Dùng khi khảo sát repo, làm một việc trong docs/KE-HOACH.md, xem hoặc lưu tiến độ, đối chiếu thuật toán với scikit-learn, hoặc nghiệm thu một chức năng.
argument-hint: "[khao-sat | mã việc như 1.3 | tien-do | doi-chieu | nghiem-thu <chức năng>]"
---

Yêu cầu: $ARGUMENTS

Luôn đọc `docs/TIEN-DO.md` trước. Chọn phần theo yêu cầu. Để trống thì: CLAUDE.md còn ghi "CHƯA KHẢO SÁT" thì làm phần A; có việc Đang làm thì làm tiếp việc đó theo phần B; không thì lấy việc Chưa đầu tiên không bị vướng.

## A. Khảo sát (`khao-sat`)

Không sửa code ứng dụng.

1. Tìm trong repo, ghi kèm đường dẫn làm bằng chứng:
   - Lệnh dev, build, test, lint. Chạy thử build và test để biết tình trạng ban đầu.
   - Dạy máy nhìn, Dạy máy đọc được làm lại (Q6). Nếu repo có code cũ thì chỉ ghi lại để tham khảo, không bọc.
   - Backend JS: danh sách API, nơi lưu dữ liệu, ai đang gọi.
2. Điền lệnh thật vào mục "Cấu trúc và lệnh" của `CLAUDE.md`, bỏ dòng "CHƯA KHẢO SÁT". Sửa `docs/CAU-TRUC.md` theo repo thật.
3. Ghi câu trả lời tìm được vào mục 4 của `docs/QUYET-DINH.md`.
4. Cập nhật `docs/TIEN-DO.md`. Báo hiện trạng, chỗ lệch với quyết định, câu còn phải hỏi. Dừng, chờ người dùng đồng ý.

Không thấy code cũ thì hỏi nó ở đâu. Các việc không cần code cũ vẫn làm được.

## B. Làm một việc (mã việc)

1. Đọc việc đó trong `docs/KE-HOACH.md`, mục BA và quyết định liên quan. Vướng mục CHẶN thì ghi Vướng, dừng và hỏi. Không vướng thì ghi Đang làm vào `docs/TIEN-DO.md`.
2. Tìm code dùng lại được. Nêu ngắn: thêm file nào, sửa file nào, phủ quy tắc nào.
3. Viết test cho từng quy tắc và luồng ngoại lệ. Chạy để thấy đỏ đúng lý do.
4. Viết code cho test xanh. Không lấn sang việc khác.
5. Chạy toàn bộ test, kiểm tra kiểu, lint. Thêm nút thử vào trang test nếu cần bấm tay.
6. Chạy skill `review-code` cho phần vừa làm. Có lỗi nghiêm trọng thì sửa rồi review lại. Việc chưa Xong khi kết luận còn là Chưa đạt.
7. Lưu tiến độ theo phần E.
8. Báo lại: kết quả review, đã làm gì, phương án P nào đang dùng, còn gì chưa kiểm.

## C. Đối chiếu thuật toán (`doi-chieu`)

Script Python trong `tools/doi-chieu/` chạy scikit-learn với dữ liệu có seed và ghi kết quả ra JSON. Commit JSON để Vitest so mà không cần Python.

| Thuật toán | Thiết lập scikit-learn | So cái gì |
| --- | --- | --- |
| Cây quyết định | `criterion='gini'`, `max_depth` 3 và 4 | Nhãn và xác suất từng dòng. Chỉ so cấu trúc cây khi không có hai cách chia tốt ngang nhau |
| K-means | `n_init=1`, `init` là tâm chung, `algorithm='lloyd'`, `tol=0` | Nhãn, tâm nhóm (sai số 1e-4) |
| Chuẩn hóa | `StandardScaler` (chia cho n) | Trung bình, độ lệch chuẩn |
| PCA | `n_components=2`, `svd_solver='full'` | Tọa độ, cho phép ngược dấu cả trục |
| Silhouette | `silhouette_score` | Điểm số (sai số 1e-6) |

Dữ liệu cần có ca: tách rõ, chồng lấn, dòng trùng, cột hằng số, cột chữ. Nhóm rỗng thì test riêng bên TypeScript. Bị lệch thì tìm nguyên nhân, không nới sai số.

## D. Nghiệm thu (`nghiem-thu <chức năng>`)

Mục tiêu là tìm chỗ chưa đạt. Chỉ kiểm tra và báo cáo, không sửa code.

1. Lấy từ file BA của chức năng (Nhìn, Đọc: `docs/DAC-TA-NHIN-DOC.md`): mọi tiêu chí ☐, mọi mã BR, mọi luồng ngoại lệ. Áp các thay đổi trong `docs/QUYET-DINH.md`. Mục chỉ thuộc giao diện thật thì ghi "Ngoài phạm vi", nhưng kiểm tra thư viện đã trả đủ dữ liệu để vẽ.
2. Chạy thật để chứng minh từng mục. Đọc code thấy có vẻ đúng không tính là đạt.
3. Kiểm tra thêm: không file nào ngoài lớp ML import `@tensorflow`; thư viện không import React hay thư viện vẽ; không có request ra domain lạ; xuất rồi nhập cho kết quả theo P8; số tensor không tăng.
4. Trả bảng: Mã, Trạng thái (Đạt / Chưa đạt / Chưa kiểm được / Ngoài phạm vi), Bằng chứng hoặc cách kiểm tay.
5. Còn mục Chưa đạt thì kết luận là chưa xong.

## E. Tiến độ (`tien-do`)

Được gọi riêng thì: so `docs/TIEN-DO.md` với git và kết quả test thật, sửa chỗ ghi sai, rồi báo ngắn gọn đã xong gì, đang làm gì, vướng gì, việc tiếp theo là gì.

Lưu tiến độ, làm cuối mỗi việc và mỗi khi dừng giữa chừng:

1. Đổi trạng thái việc, ghi ngày và phần chưa kiểm được.
2. Đếm lại bảng Tổng quan từ bảng việc, không cộng nhẩm.
3. Viết lại mục "Đang ở đâu" cho phiên sau.
4. Thêm một dòng nhật ký, kèm số test qua và trượt.
