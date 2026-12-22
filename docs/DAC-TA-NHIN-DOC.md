# Đặc tả Dạy máy nhìn và Dạy máy đọc

BA gốc chỉ nói "giữ nguyên" hai chức năng này. Theo Q6, cả hai được làm lại bằng TF.js trong thư viện, nên file này thay chỗ đặc tả còn thiếu. Viết theo cùng mẫu với BA mục 6–9. Thứ bậc: `docs/QUYET-DINH.md` thắng file này, file này thắng BA ở phần Nhìn và Đọc. Các con số ghi "đề xuất" nằm trong `cau-hinh.ts`, chốt lại sau khi thử với học sinh.

Những phần dùng chung với chức năng khác thì theo BA: xuất/nhập và lưu bài (mục 10), kiểm tra dữ liệu UC-K1, yêu cầu chất lượng (mục 11), khuôn module (QUYET-DINH mục 3).

---

## H. Dạy máy nhìn (`nhin`)

Học sinh chụp bằng webcam hoặc tải lên vài ảnh cho mỗi loại (táo chín, táo xanh), bấm Huấn luyện, rồi đưa vật thật ra trước webcam để xem máy nhận ra. Kiểu học: học có giám sát, bài toán phân loại, học chuyển giao.

**Cách máy học:** mỗi ảnh được cắt lấy phần vuông ở giữa, thu về 224×224 điểm ảnh, rồi đưa qua MobileNet để lấy một dãy 1.280 con số đặc trưng. Bộ phân loại nhỏ (cùng loại với Dạy máy nghe) học từ các dãy số đó. MobileNet đã biết hàng nghìn loại vật, nên học sinh chỉ cần vài ảnh mỗi lớp.

### H.1 Use case

| Mã | Use case | Quan hệ |
| --- | --- | --- |
| UC-H1 | Tạo lớp ảnh | |
| UC-H2 | Chụp webcam / tải ảnh | |
| UC-H3 | Huấn luyện mô hình ảnh | «include» UC-K1 |
| UC-H4 | Nhìn thử trực tiếp | Cần đã huấn luyện hoặc đã nhập mô hình |

**Luồng chính:**

1. Học sinh tạo dự án Dạy máy nhìn, thêm các lớp và đặt tên.
2. Với mỗi lớp, học sinh chụp ảnh bằng webcam (bấm giữ để chụp liên tục) hoặc tải ảnh lên. Mỗi ảnh được rút đặc trưng ngay khi thêm vào, một lần duy nhất.
3. Học sinh bấm Huấn luyện. Hệ thống kiểm tra dữ liệu (UC-K1).
4. Hệ thống huấn luyện bộ phân loại, báo tiến độ theo epoch, có nút Dừng.
5. Học sinh bật Nhìn thử (webcam) hoặc tải một ảnh mới. Hệ thống trả % từng lớp và báo kết quả khi vượt ngưỡng tin cậy.
6. Nếu máy nhận chưa tốt, học sinh quay lại bước 2 để thêm ảnh.

**Luồng ngoại lệ:**

- 2a. Học sinh từ chối quyền camera hoặc máy không có camera: báo cách cấp lại quyền, vẫn cho tải ảnh lên.
- 2b. Ảnh lỗi, sai định dạng hoặc quá dung lượng: bỏ qua ảnh đó, báo tên file.
- 3a. Có lớp thiếu ảnh: báo tên lớp và số ảnh còn thiếu, không bắt đầu huấn luyện.
- 4a. Học sinh bấm Dừng: giữ mô hình của lần huấn luyện trước (nếu có).
- 4b. Backend GPU lỗi: tự chuyển sang backend kế tiếp và huấn luyện lại từ đầu.

### H.2 Quy tắc nghiệp vụ

| Mã | Quy tắc |
| --- | --- |
| BR-H01 | Tối thiểu 2 lớp mới được huấn luyện |
| BR-H02 | Mỗi lớp tối thiểu 8 ảnh (đề xuất, giống BR-N03) |
| BR-H03 | Mọi ảnh đều cắt vuông ở giữa và thu về 224×224 bằng **cùng một hàm** cho huấn luyện và nhìn thử |
| BR-H04 | Nhận JPEG, PNG, WebP, mỗi ảnh tối đa 10 MB (đề xuất) |
| BR-H05 | Ngưỡng tin cậy mặc định 80%, học sinh chỉnh được (đề xuất, giống BR-N06) |
| BR-H06 | Ảnh của học sinh không gửi lên server, trừ khi học sinh chọn "Kèm dữ liệu mẫu" |
| BR-H07 | Nhìn thử đọc tối đa 10 khung hình mỗi giây (đề xuất), để máy yếu không đơ |

### H.3 Trong `model/` khi xuất

Trọng số bộ phân loại (`model.json` + `weights.bin`, hàm lưu có sẵn của TF.js), tên lớp, thông số tiền xử lý (kích thước, cách cắt, cách đổi điểm ảnh về số). `baseModel`: `mobilenet-v2-1.0-224`. Không kèm MobileNet (BR-X01).

### H.4 Tiêu chí nghiệm thu

- ☐ Huấn luyện 3 lớp × 8 ảnh chạy xong trên cả 3 backend WebGPU, WebGL, WASM.
- ☐ Nhìn thử liên tục 10 phút không làm tăng số tensor.
- ☐ Từ chối quyền camera vẫn dùng được bằng cách tải ảnh.
- ☐ Xuất rồi nhập ở trình duyệt khác cho cùng lớp đứng đầu, % lệch tối đa 1 điểm (P8).
- ☐ Tải lại trang giữa chừng không mất ảnh đã chụp.

---

## V. Dạy máy đọc (`doc`)

Học sinh gõ vài câu cho mỗi loại (câu khen / câu chê, hoặc tin thể thao / tin thời tiết), bấm Huấn luyện, rồi gõ câu mới để xem máy xếp vào loại nào. Kiểu học: học có giám sát, bài toán phân loại văn bản.

**Cách máy học:** mỗi câu được chuẩn hóa (chữ thường, bỏ dấu câu, **giữ dấu tiếng Việt**), tách thành từng tiếng, thêm các cặp hai tiếng liền nhau vì từ tiếng Việt thường gồm hai tiếng ("học sinh", "thời tiết"). Máy lập từ điển từ chính các câu mẫu. Mỗi câu thành một dãy số, đánh dấu câu có hay không có từng mục trong từ điển. Bộ phân loại nhỏ (cùng loại với Nhìn và Nghe) học từ các dãy số đó. Không dùng mô hình nền (P17).

### V.1 Use case

| Mã | Use case | Quan hệ |
| --- | --- | --- |
| UC-V1 | Tạo lớp câu | |
| UC-V2 | Gõ câu mẫu / nhập Excel, CSV | |
| UC-V3 | Huấn luyện mô hình đọc | «include» UC-K1 |
| UC-V4 | Đọc thử câu mới | Cần đã huấn luyện hoặc đã nhập mô hình |

**Luồng chính:**

1. Học sinh tạo dự án Dạy máy đọc, thêm các lớp và đặt tên.
2. Học sinh gõ câu mẫu cho từng lớp, hoặc nhập file Excel / CSV có một cột câu và một cột lớp. File đọc ngay trên máy.
3. Học sinh bấm Huấn luyện. Hệ thống kiểm tra dữ liệu (UC-K1), lập từ điển và huấn luyện bộ phân loại, báo tiến độ theo epoch, có nút Dừng.
4. Học sinh gõ câu mới. Hệ thống trả % từng lớp và tối đa 3 từ máy đã dựa vào nhiều nhất.
5. Nếu máy đọc chưa đúng, học sinh quay lại bước 2 để thêm câu.

**Luồng ngoại lệ:**

- 2a. File không đọc được, quá dung lượng hoặc thiếu cột: báo lỗi, giữ nguyên dữ liệu cũ.
- 3a. Có lớp thiếu câu: báo tên lớp và số câu còn thiếu.
- 3b. Cùng một câu nằm ở hai lớp khác nhau: báo vị trí hai câu đó, học sinh sửa trước khi huấn luyện.
- 3c. Học sinh bấm Dừng: giữ mô hình lần trước. Backend lỗi: tự chuyển và huấn luyện lại.
- 4a. Câu mới không có từ nào máy đã học: báo "Máy chưa gặp từ nào trong câu này", không đoán bừa.

### V.2 Quy tắc nghiệp vụ

| Mã | Quy tắc |
| --- | --- |
| BR-V01 | Tối thiểu 2 lớp mới được huấn luyện |
| BR-V02 | Mỗi lớp tối thiểu 5 câu (đề xuất) |
| BR-V03 | Mỗi câu dài 1 đến 300 ký tự (đề xuất) |
| BR-V04 | Chuẩn hóa và tách từ bằng **cùng một hàm** cho huấn luyện và đọc thử. Chuẩn hóa Unicode NFC trước, để chữ gõ bằng bộ gõ khác nhau ra cùng kết quả |
| BR-V05 | Từ điển tối đa 5.000 mục (đề xuất), giữ các mục xuất hiện nhiều nhất |
| BR-V06 | Câu mới không chứa mục nào trong từ điển thì không trả lớp nào |
| BR-V07 | Cùng một câu (sau chuẩn hóa) không được nằm ở hai lớp |
| BR-V08 | Câu mẫu và file Excel của học sinh xử lý trên máy, chỉ rời máy khi chọn "Kèm dữ liệu mẫu" |
| BR-V09 | Mô hình lưu kèm từ điển và phiên bản bộ tách từ. Thiếu từ điển thì nhập file bị từ chối (BR-X02) |

"Từ máy dựa vào" (bước 4): lần lượt bỏ từng mục có trong câu, xem % của lớp đứng đầu giảm bao nhiêu, lấy tối đa 3 mục giảm nhiều nhất. Câu ngắn nên tính được ngay.

**Giới hạn đã biết:** gõ không dấu ("hoc sinh") là từ khác với có dấu ("học sinh"). Máy không hiểu từ đồng nghĩa chưa gặp trong câu mẫu. Hai giới hạn này cần được giải thích cho học sinh ở giao diện thật.

### V.3 Trong `model/` khi xuất

Trọng số bộ phân loại (`model.json` + `weights.bin`), tên lớp, từ điển, phiên bản bộ tách từ và cách chuẩn hóa. `baseModel` để trống.

### V.4 Tiêu chí nghiệm thu

- ☐ Huấn luyện 3 lớp × 5 câu chạy xong trên cả 3 backend.
- ☐ Câu gõ bằng Unikey kiểu dựng sẵn và kiểu tổ hợp cho cùng kết quả.
- ☐ Đọc được .xlsx, .xls, .csv có tiêu đề và nội dung tiếng Việt có dấu.
- ☐ Câu toàn từ lạ được báo là chưa gặp, không trả lớp.
- ☐ Xuất rồi nhập ở trình duyệt khác cho cùng lớp đứng đầu, % lệch tối đa 1 điểm (P8).
- ☐ Đọc thử liên tục 500 câu không làm tăng số tensor.
