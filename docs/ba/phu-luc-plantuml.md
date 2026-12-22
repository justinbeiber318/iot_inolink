## Phụ lục: mã PlantUML của các sơ đồ

Các đoạn mã dưới đây vẽ lại đúng các sơ đồ trong tài liệu theo chuẩn UML, để đưa vào công cụ khác và chỉnh sửa. Dán vào plantuml.com, hoặc trong draw.io chọn Arrange → Insert → Advanced → PlantUML. Lưu file dạng UTF-8 để giữ dấu tiếng Việt.

### A. Kiến trúc tổng quan

```plantuml
@startuml
left to right direction
node "Máy học sinh (trình duyệt / app)" {
[Giao diện] --> [Module chức năng]
[Module chức năng] --> [Phần dùng chung]
[Phần dùng chung] --> [Lớp ML trung gian]
[Lớp ML trung gian] --> [TensorFlow.js]
}
node "Máy chủ công ty" {
[Nginx + HTTPS]
[Sentry]
[FastAPI] --> [PostgreSQL]
[FastAPI] --> [MinIO / S3]
}
[Nginx + HTTPS] --> [Giao diện] : file web, mô hình nền
[Module chức năng] --> [Sentry] : báo lỗi
[Phần dùng chung] <--> [FastAPI] : lưu / mở dự án
@enduml
```

### B. Use case tổng thể

```plantuml
@startuml
left to right direction
actor "Học sinh" as HS

rectangle "Hệ thống Huấn luyện máy" {
package "Dạy máy nghe" {
usecase "UC-N1 Tạo lớp âm thanh" as N1
usecase "UC-N2 Ghi âm / tải mẫu" as N2
usecase "UC-N3 Huấn luyện mô hình âm thanh" as N3
usecase "UC-N4 Nghe thử trực tiếp" as N4
}
package "Dạy máy dự đoán" {
usecase "UC-D1 Nhập bảng / Excel" as D1
usecase "UC-D2 Chọn cột đầu vào, cột cần đoán" as D2
usecase "UC-D3 Huấn luyện mô hình dự đoán" as D3
usecase "UC-D4 Xem cây quyết định" as D4
usecase "UC-D5 Dự đoán ngày mới" as D5
}
package "Dạy máy tự chơi" {
usecase "UC-C1 Dựng bàn cờ" as C1
usecase "UC-C2 Đặt luật thưởng / phạt" as C2
usecase "UC-C3 Huấn luyện xe" as C3
usecase "UC-C4 Xem bản đồ trí nhớ" as C4
usecase "UC-C5 Cho xe chạy thử" as C5
}
package "Dạy máy tự chia nhóm" {
usecase "UC-G1 Tải ảnh / số liệu" as G1
usecase "UC-G2 Chia nhóm" as G2
usecase "UC-G3 Gợi ý số nhóm" as G3
usecase "UC-G4 Đặt tên nhóm" as G4
}
package "Dùng chung" {
usecase "UC-K1 Kiểm tra dữ liệu đầu vào" as K1
usecase "UC-X1 Xuất mô hình ra file" as X1
usecase "UC-X2 Kèm dữ liệu mẫu" as X2
usecase "UC-I1 Nhập mô hình từ file" as I1
usecase "UC-I2 Kiểm tra file hợp lệ" as I2
usecase "UC-S1 Lưu / mở dự án trên tài khoản" as S1
}
}

HS --> N1
HS --> N2
HS --> N3
HS --> N4
HS --> D1
HS --> D2
HS --> D3
HS --> D5
HS --> C1
HS --> C2
HS --> C3
HS --> C5
HS --> G1
HS --> G2
HS --> G4
HS --> X1
HS --> I1
HS --> S1

N3 ..> K1 : <<include>>
D3 ..> K1 : <<include>>
C3 ..> K1 : <<include>>
G2 ..> K1 : <<include>>
I1 ..> I2 : <<include>>

D4 .> D3 : <<extend>>
C4 .> C3 : <<extend>>
G3 .> G2 : <<extend>>
X2 .> X1 : <<extend>>

note "Điều kiện: đã huấn luyện\nhoặc đã nhập mô hình" as DK
DK .. N4
DK .. D5
DK .. C5
DK .. X1
@enduml
```

### C. Workflow Dạy máy nghe

```plantuml
@startuml
|Học sinh|
start
:Tạo dự án Dạy máy nghe;
|Ứng dụng|
:Tạo sẵn lớp “Tiếng ồn nền”;
|Học sinh|
:Thêm lớp, đặt tên lớp;
repeat
:Ghi âm / tải file cho từng lớp;
:Bấm Huấn luyện;
|Ứng dụng|
if (Đủ lớp, đủ mẫu?) then (không)
:Báo lớp thiếu mẫu;
else (có)
:Đưa về 16 kHz mono, rút đặc trưng YAMNet;
:Huấn luyện bộ phân loại, hiện tiến độ;
|Học sinh|
:Bật Nghe thử;
|Ứng dụng|
:Nghe liên tục, hiện % từng lớp;
endif
|Học sinh|
repeat while (Cần thêm mẫu?) is (có) not (không)
:Xuất file / lưu lên tài khoản;
stop
@enduml
```

### D. Workflow Dạy máy dự đoán

```plantuml
@startuml
|Học sinh|
start
repeat
:Gõ bảng hoặc nhập Excel / CSV;
|Ứng dụng|
:Đọc file ngay trên máy, hiện bản xem trước;
|Học sinh|
:Chọn cột đầu vào, cột cần đoán;
:Bấm Huấn luyện;
|Ứng dụng|
if (Dữ liệu hợp lệ?) then (không)
:Tô đỏ ô lỗi;
else (có)
:Giấu ngẫu nhiên 20% số dòng để kiểm tra;
:Xây cây quyết định trên 80% còn lại;
:Hiện độ chính xác, bảng đúng / sai;
endif
|Học sinh|
repeat while (Cần sửa / thêm dữ liệu?) is (có) not (không)
:Nhập số đo hôm nay;
|Ứng dụng|
:Trả kết quả + xác suất, tô nhánh cây;
|Học sinh|
:Xuất file / lưu lên tài khoản;
stop
@enduml
```

### E. Workflow Dạy máy tự chơi

```plantuml
@startuml
|Học sinh|
start
repeat
:Dựng bàn cờ: xe, đích, vật cản;
:Đặt luật thưởng / phạt;
:Chỉnh tham số, bấm Huấn luyện;
|Ứng dụng|
repeat while (Đường tới đích bị chặn?) is (có) not (không)
repeat
repeat
:Xe chọn hướng, nhận điểm thưởng / phạt;
:Cập nhật Q-table;
repeat while (Còn lượt?) is (còn) not (hết)
:Vẽ bản đồ trí nhớ, biểu đồ điểm;
|Học sinh|
:Bấm Chạy thử;
|Ứng dụng|
:Xe đi theo Q-table, không đi bừa;
|Học sinh|
repeat while (Cần học thêm?) is (có) not (không)
:Xuất file / lưu lên tài khoản;
stop
@enduml
```

### F. Workflow Dạy máy tự chia nhóm

```plantuml
@startuml
|Học sinh|
start
repeat
:Tải ảnh hoặc nhập bảng số liệu;
|Ứng dụng|
repeat while (Dữ liệu lỗi?) is (có) not (không)
:Ảnh → MobileNet · Bảng số → chuẩn hóa;
|Học sinh|
repeat
if (Tự chọn số nhóm K?) then (có)
:Nhập số nhóm K;
else (không)
|Ứng dụng|
:Gợi ý K theo điểm silhouette;
endif
|Ứng dụng|
:Chạy K-means, hoạt ảnh tâm dịch chuyển;
:Vẽ chấm 2D (PCA), lưới ảnh theo nhóm;
|Học sinh|
repeat while (Cần chọn lại K?) is (có) not (không)
:Đặt tên cho từng nhóm;
:Xuất file / lưu lên tài khoản;
stop
@enduml
```

### G. Workflow xuất và nhập mô hình

```plantuml
@startuml
|Máy người gửi|
start
:Bấm Xuất mô hình;
:Chọn có kèm dữ liệu mẫu không;
:Tạo tờ khai manifest.json;
:Gom mô hình + thông số tiền xử lý;
if (Kèm dữ liệu mẫu?) then (có)
:Thêm thư mục samples/;
endif
:Nén thành file .hlm, tải về máy;
|Máy người nhận|
:Chọn file .hlm để nhập;
:Giải nén có giới hạn dung lượng;
if (File hợp lệ?) then (không)
:Báo lỗi;
stop
endif
if (Định dạng cũ?) then (có)
:Tự chuyển sang định dạng mới;
endif
:Nạp mô hình, tên lớp, thông số;
if (Có dữ liệu mẫu?) then (có)
:Nạp dữ liệu mẫu;
endif
:Dùng thử ngay / huấn luyện tiếp;
stop
@enduml
```
