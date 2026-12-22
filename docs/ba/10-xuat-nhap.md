## 10. Xuất / nhập mô hình

Học sinh huấn luyện xong có thể xuất mô hình ra một file .hlm, gửi cho người khác nhập vào dùng ngay, không phải thu mẫu và huấn luyện lại. Cùng định dạng này được dùng cho cả 3 việc: xuất file, nhập file và lưu lên tài khoản, áp dụng cho cả 6 chức năng.

### 10.1 Cấu trúc file

File .hlm thực chất là file zip:

```
vo-tay.hlm
├── manifest.json ← tờ khai mô tả file
├── model/ ← phần mô hình học sinh đã huấn luyện
└── samples/ ← dữ liệu mẫu, chỉ có khi chọn kèm
```

Ví dụ tờ khai manifest.json:

```json
{
"formatVersion": 1,
"feature": "nghe",
"baseModel": "yamnet-v1",
"classes": ["Tiếng ồn nền", "Vỗ tay", "Huýt sáo"],
"appVersion": "1.0.0",
"createdAt": "2026-12-21",
"hasSamples": false
}
```

| Trường        | Ý nghĩa                                                                     |
|---------------|-----------------------------------------------------------------------------|
| formatVersion | Phiên bản định dạng file, để file cũ vẫn mở được sau khi định dạng thay đổi |
| feature       | File thuộc chức năng nào: nhin, doc, nghe, du-doan, tu-choi, chia-nhom      |
| baseModel     | Mô hình huấn luyện sẵn dùng làm nền; bỏ trống với chức năng không dùng      |
| classes       | Tên các lớp hoặc tên các nhóm                                               |
| appVersion    | Phiên bản ứng dụng đã tạo ra file                                           |
| createdAt     | Ngày tạo                                                                    |
| hasSamples    | File có kèm dữ liệu mẫu hay không                                           |

### 10.2 Nội dung thư mục model/ theo chức năng

| Chức năng            | Trong model/                                                                       | Kích thước khoảng        |
|----------------------|------------------------------------------------------------------------------------|--------------------------|
| Dạy máy nghe         | Trọng số bộ phân loại nhỏ, lưu bằng hàm có sẵn của TF.js: model.json + weights.bin | Vài chục đến vài trăm KB |
| Dạy máy dự đoán      | Cây quyết định dạng JSON, tên và kiểu các cột đầu vào                              | Vài KB                   |
| Dạy máy tự chơi      | Q-table, bàn cờ, luật thưởng phạt                                                  | Vài KB                   |
| Dạy máy tự chia nhóm | Vị trí các tâm nhóm, tên nhóm, K, thông số chuẩn hóa và PCA                        | Vài KB đến vài chục KB   |
| Dạy máy nhìn         | Trọng số phần huấn luyện thêm (giữ cách làm hiện tại)                              | Theo mô hình hiện tại    |
| Dạy máy đọc          | Theo cách làm hiện tại                                                             | Cần xác nhận             |

### 10.3 Workflow xuất và nhập

![Workflow xuất và nhập mô hình · 2 máy, 4 điểm quyết định](hinh/workflow-xuat-nhap.png)

Workflow xuất và nhập mô hình · 2 máy, 4 điểm quyết định

Đường nét đứt màu xanh là file .hlm được chuyển từ người gửi sang người nhận (qua tin nhắn, USB hay chia sẻ trên tài khoản). File không hợp lệ dừng ngay ở bước Báo lỗi, không nạp gì vào ứng dụng.

### 10.4 Quy tắc nghiệp vụ

| Mã     | Quy tắc                                                                                                                       |
|--------|-------------------------------------------------------------------------------------------------------------------------------|
| BR-X01 | Không đưa mô hình nền (YAMNet, MobileNet) vào file; ứng dụng đã có sẵn. Trường baseModel dùng để kiểm tra khớp                |
| BR-X02 | Luôn lưu kèm thông số tiền xử lý (chuẩn hóa, PCA, kiểu cột). Thiếu thông số này, người nhập sẽ nhận kết quả sai mà không biết |
| BR-X03 | Mặc định không kèm dữ liệu mẫu, để file nhỏ và không lộ giọng nói, hình ảnh của học sinh                                      |
| BR-X04 | File có formatVersion cũ hơn được tự chuyển sang định dạng mới khi nhập; file mới hơn ứng dụng thì báo cần cập nhật ứng dụng  |
| BR-X05 | Giới hạn dung lượng cả trước và sau khi giải nén, chống zip bomb (file nén vài KB nhưng giải nén ra hàng GB làm treo máy)     |
| BR-X06 | Chỉ đọc chữ và số theo cấu trúc đã khai báo bằng Zod; không bao giờ chạy code nằm trong file                                  |
| BR-X07 | File thuộc chức năng khác thì báo rõ, ví dụ “Đây là mô hình của Dạy máy nghe, hãy mở trong Dạy máy nghe”                      |

### 10.5 Tiêu chí nghiệm thu

- ☐ Xuất ở máy A, nhập ở máy B (khác trình duyệt), kết quả dự đoán giống hệt máy A, cho cả 4 chức năng.

- ☐ File có kèm mẫu nhập vào thì huấn luyện tiếp được.

- ☐ File sai cấu trúc, sai chức năng, quá dung lượng đều bị chặn với thông báo dễ hiểu.

- ☐ File lưu lên tài khoản và file xuất ra máy là cùng một định dạng.

### 10.6 Lưu bài và kết thúc buổi học

Máy ở phòng tin học dùng chung cho nhiều học sinh, nên bài làm chỉ được giữ trên máy trong một buổi học. Học sinh làm xong thì xuất file; xuất xong mới thoát. Nếu chưa lưu mà bấm thoát, ứng dụng cảnh báo. Khi thoát, ứng dụng xóa dữ liệu của học sinh đó trên máy để học sinh sau không thấy được ghi âm, hình ảnh của học sinh trước.

| Mã     | Quy tắc                                                                                                                                                                                                                                                                               |
|--------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BR-S01 | Dự án có trạng thái “Đã lưu” hoặc “Chưa lưu”. Xuất file hoặc lưu lên tài khoản thì chuyển sang “Đã lưu”; có bất kỳ thay đổi nào sau đó (thêm/xóa mẫu, huấn luyện, đổi tên lớp hay tên nhóm) thì quay về “Chưa lưu”                                                                    |
| BR-S02 | Bấm “Kết thúc” khi đang “Chưa lưu”: hiện hộp thoại “Bạn chưa lưu bài. Lưu trước khi thoát?” với 3 nút Xuất file / Thoát không lưu / Quay lại. Tắt tab khi đang “Chưa lưu”: dùng cảnh báo mặc định của trình duyệt (không ghi được câu riêng, có thể không hiện trên điện thoại, iPad) |
| BR-S03 | Sau khi “Kết thúc” (đã xuất file hoặc chọn Thoát không lưu), xóa toàn bộ dữ liệu của học sinh đó trên máy, rồi nhắc học sinh chép file vừa xuất sang USB hoặc gửi cho mình, sau đó xóa file khỏi thư mục Tải xuống                                                                    |
| BR-S04 | Hộp thoại xuất file nhắc: “Muốn học tiếp buổi sau, hãy chọn Kèm dữ liệu mẫu”, vì file mặc định không kèm mẫu (BR-X03) chỉ dùng để chạy thử                                                                                                                                            |
| BR-S05 | Dữ liệu trên máy tách riêng theo từng tài khoản. Học sinh chưa đăng nhập dùng chung một vùng “khách”, bị xóa khi bấm Kết thúc hoặc sau 4 giờ không dùng (đề xuất)                                                                                                                     |

**Rủi ro chấp nhận:** mất điện hoặc máy bị tắt ngang giữa buổi thì bài chưa xuất sẽ mất; máy cài phần mềm đóng băng cũng xóa dữ liệu khi khởi động lại. Để giảm rủi ro, sau mỗi lần huấn luyện xong ứng dụng hiện gợi ý “Xuất file để giữ bài”.

**Tiêu chí nghiệm thu:**

- ☐ Thêm 1 mẫu sau khi đã xuất file, bấm Kết thúc thì có cảnh báo.

- ☐ Xuất file xong, bấm Kết thúc thì thoát luôn, không cảnh báo.

- ☐ Chọn Quay lại thì bài giữ nguyên; chọn Thoát không lưu thì dữ liệu trên máy bị xóa.

- ☐ Tắt tab khi đang “Chưa lưu” trên Chrome máy tính thì trình duyệt hiện cảnh báo.

- ☐ Học sinh A bấm Kết thúc, học sinh B mở trang trên cùng máy thì không thấy mẫu, mô hình nào của A.
