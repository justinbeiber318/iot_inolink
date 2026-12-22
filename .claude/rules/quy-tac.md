# Quy tắc

Mã BR, NFR, UC tra trong `docs/ba/`; riêng BR-H, BR-V, UC-H, UC-V tra trong `docs/DAC-TA-NHIN-DOC.md`. Mã Q, P, H tra trong `docs/QUYET-DINH.md`, file này thắng BA khi khác nhau.

## 1. Không được phá

1. **Học máy chạy trên máy học sinh.** Không huấn luyện hay dự đoán ở backend Python.
2. **Chỉ lớp ML được import TensorFlow.js.** Chặn bằng ESLint `no-restricted-imports`.
3. **Thư viện không phụ thuộc giao diện.** Không import React, thư viện vẽ hay CSS. Thư viện trả dữ liệu để vẽ, không tự vẽ.
4. **Dữ liệu học sinh ở lại trên máy.** Ảnh, tiếng, bảng số, tên lớp không vào log hay báo lỗi. Mẫu chỉ rời máy khi học sinh chọn "Kèm dữ liệu mẫu", và lựa chọn này luôn tắt sẵn.
5. **File nhập vào là không đáng tin.** Giới hạn dung lượng, kiểm tra bằng Zod, không chạy code trong file.
6. **Dạy máy nhìn và Dạy máy đọc làm lại theo `docs/DAC-TA-NHIN-DOC.md`** (Q6). Không chép code cũ vào nếu chưa hỏi.
7. **Không tải mô hình hay script từ trang ngoài khi chạy.** Không nâng phiên bản TF.js, không thêm thư viện lớn khi chưa hỏi.
8. **Không sửa `docs/ba/`.** Thay đổi thì ghi vào `docs/QUYET-DINH.md`.

## 2. Khi không rõ

- Tra `docs/QUYET-DINH.md`. Vướng mục CHẶN thì dừng phần đó và hỏi.
- Gặp điểm mới: chọn phương án hợp lý, ghi thêm một dòng P, và nói cho người dùng biết. Khó đảo ngược thì hỏi trước.

## 3. Kiến trúc

- Phụ thuộc chỉ đi xuống: trang test → module → phần chung → lớp ML → TF.js. Module không import module khác. Ngoại lệ duy nhất: lớp ML được dùng ba file lá của phần chung (P25).
- Mọi module theo khuôn ở mục 3 của `docs/QUYET-DINH.md`.
- Cây quyết định, Q-learning, K-means, PCA, tách từ và từ điển của Đọc là hàm TypeScript thuần, không đụng DOM hay TF.js.
- Ngẫu nhiên lấy từ bộ sinh số có seed, không gọi thẳng `Math.random()`.
- Lỗi trả về gồm mã, câu tiếng Việt dễ hiểu và vị trí: `BR-N03`, "Lớp Vỗ tay còn thiếu 3 mẫu".
- Việc nặng chạy trong Web Worker hoặc chia nhỏ để không đơ trang. Luôn báo tiến độ và dừng được. Dừng thì giữ mô hình lần trước.

## 4. TensorFlow.js

- Thử backend theo thứ tự WebGPU → WebGL → WASM. Chạy một phép tính thật rồi mới coi là dùng được. Lỗi giữa chừng thì chuyển backend và huấn luyện lại từ đầu.
- `tf.tidy()` cho đoạn đồng bộ, `dispose()` trong `finally` cho đoạn có `await`. Tensor không ra khỏi lớp ML.
- Đọc kết quả bằng `await t.data()`, không dùng `dataSync()`.
- Có test chứng minh `tf.memory().numTensors` không tăng sau nhiều lần chạy.
- Huấn luyện và chạy thử dùng **cùng một hàm** tiền xử lý.
- Rút đặc trưng mỗi mẫu một lần rồi lưu lại, không chạy YAMNet hay MobileNet ở mỗi epoch.
- Dense, relu, dropout, softmax với SGD hoặc Adam đã thử huấn luyện được trên WASM (tfjs 4.22.0, Node). Dùng thứ khác thì thử trên WASM trước.

## 5. Thuật toán

- **Cây quyết định:** Gini, sâu 3, tối đa 4. Cột chữ mã hóa one-hot. Seed chia 80/20 lưu cùng dự án.
- **Q-learning:** số mặc định theo P3, P4, P5. Chạy thử dùng epsilon 0 và vẫn giới hạn số bước. Trả về đường đi từng lượt để giao diện vẽ hoạt ảnh.
- **Bộ phân loại nhỏ:** một hàm trong `ml/bo-phan-loai.ts` dùng chung cho Đọc, Nhìn, Nghe. Chỉ khác số đầu vào và số lớp.
- **Đọc:** chuẩn hóa NFC, chữ thường, giữ dấu tiếng Việt, tách tiếng và cặp hai tiếng. Từ điển lưu cùng mô hình.
- **K-means:** nhận tâm ban đầu từ ngoài, xử lý nhóm rỗng, cột hằng số không chia cho 0, trả vị trí tâm từng vòng. Mẫu mới dùng thông số chuẩn hóa và PCA đã lưu. PCA chỉ để vẽ.

## 6. File .hlm và dữ liệu trên máy

- Một định dạng cho xuất, nhập và lưu lên backend.
- Nhập theo thứ tự: dung lượng nén → giải nén có đếm byte thật → tên file bên trong → manifest → phiên bản → chức năng → mô hình nền → nội dung `model/`. Đạt hết mới thay dự án đang mở.
- `model/` luôn kèm thông số tiền xử lý. Q-table luôn kèm bàn cờ và luật.
- Đổi cấu trúc thì tăng `formatVersion` và viết hàm chuyển từ bản cũ.
- Hàm `ketThuc()` xóa sạch mẫu, mô hình, bản nháp đã lưu trên máy và object URL đã ghi nhớ. Có test: sau khi gọi thì mở lại không còn gì. Dữ liệu trong bộ nhớ (mô hình đang mở, tensor) do module dọn bằng `giaiPhong`.

## 7. Backend Python

- FastAPI, Pydantic, PostgreSQL (P14), file trên đĩa. Chỉ lưu, trả, ghi đè, xóa file `.hlm`.
- Kiểm tra lại dung lượng và cấu trúc zip ở server. Không giải nén ra đĩa, không dùng pickle.
- Tên file do server sinh. Xóa bài là xóa cả file.
- Không log nội dung file. Khóa API và chuỗi kết nối PostgreSQL nằm trong biến môi trường; `.env.example` không chứa mật khẩu thật.
- Tách lớp lưu trữ sau một interface, để sau này đổi chỗ để file `.hlm` sang MinIO.

## 8. Trang test

HTML và TypeScript đơn giản, đủ để bấm thử mọi hàm của thư viện. Không đầu tư giao diện, không đặt logic nghiệp vụ ở đây.

## 9. Thế nào là xong

- Trước khi kết thúc phiên, hoặc khi dừng giữa chừng, cập nhật `docs/TIEN-DO.md`: bảng việc, mục "Đang ở đâu", một dòng nhật ký.
- Test có mã quy tắc trong tên, ví dụ `BR-N02: chặn huấn luyện khi chỉ có 1 lớp`.
- Đã chạy `/review-code` và kết luận không phải Chưa đạt.
- Test, kiểm tra kiểu và lint đều đã chạy qua. Không xóa hay nới test để qua.
- Phần chưa kiểm được (GPU thật, micro, Safari, máy yếu) thì nói thẳng là chưa kiểm.
