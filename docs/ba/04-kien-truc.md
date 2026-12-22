## 4. Kiến trúc tổng quan

Máy học sinh làm toàn bộ việc học máy; máy chủ chỉ phát file và lưu dự án. Trên máy học sinh, chỉ một tầng duy nhất (lớp ML trung gian) được gọi TF.js, nên sau này đổi thư viện hay thêm huấn luyện trên server chỉ phải sửa một chỗ.

![Kiến trúc tổng quan · 5 tầng trên máy học sinh, 5 thành phần phía máy chủ](hinh/kien-truc.png)

Kiến trúc tổng quan · 5 tầng trên máy học sinh, 5 thành phần phía máy chủ

Ba mũi tên ngang là những lần máy học sinh trao đổi với máy chủ; huấn luyện và dự đoán không cần tới máy chủ.

### 4.1 Các tầng trên máy học sinh

| Tầng              | Vai trò                                                                         |
|-------------------|---------------------------------------------------------------------------------|
| Giao diện         | Màn hình của 6 chức năng, viết bằng React + TypeScript                          |
| Module chức năng  | Mỗi chức năng là một module theo cùng một khuôn (mục 4.2)                       |
| Phần dùng chung   | Xuất / nhập file, tự lưu vào IndexedDB, kiểm tra dữ liệu đầu vào, thanh tiến độ |
| Lớp ML trung gian | Nơi duy nhất gọi TF.js: chọn backend, nạp mô hình nền, dọn bộ nhớ tensor        |
| TF.js             | Chạy phép tính theo thứ tự backend WebGPU → WebGL → WASM                        |

Ba chức năng Dự đoán, Tự chơi, Chia nhóm dùng thuật toán cổ điển viết bằng TypeScript thuần, không cần TF.js. Riêng Chia nhóm với dữ liệu ảnh thì gọi lớp ML trung gian để lấy đặc trưng từ MobileNet.

### 4.2 Khuôn module chung

Mọi chức năng phải có đủ các hàm dưới đây. Thêm chức năng thứ 7 chỉ cần viết một module mới theo khuôn này, không phải sửa 6 chức năng cũ.

```ts
interface ModuleChucNang {
id: 'nhin' | 'doc' | 'nghe' | 'du-doan' | 'tu-choi' | 'chia-nhom';
kiemTraDuLieu(duLieu: DuLieu): KetQuaKiemTra; // đủ mẫu, đúng định dạng
huanLuyen(duLieu: DuLieu, khiCoTienTrien: (p: TienTrien) => void): Promise<MoHinh>;
duDoan(moHinh: MoHinh, mauMoi: Mau): KetQuaDuDoan;
dongGoiMoHinh(moHinh: MoHinh): GoiMoHinh; // phần model/ trong file xuất
moGoiMoHinh(goi: GoiMoHinh): MoHinh; // dùng khi nhập file
}
```

### 4.3 Máy chủ

| Thành phần | Vai trò                                                                                          |
|------------|--------------------------------------------------------------------------------------------------|
| Nginx      | Phát file web và file mô hình nền (YAMNet, MobileNet), gắn HTTPS, chuyển yêu cầu API vào FastAPI |
| FastAPI    | Đăng nhập, lưu / mở / chia sẻ dự án                                                              |
| PostgreSQL | Tài khoản, danh sách dự án, quyền chia sẻ                                                        |
| MinIO / S3 | Chứa file dự án .hlm (cùng định dạng với file xuất ở mục 10)                                     |

**API chính:**

| Phương thức | Đường dẫn            | Việc                             |
|-------------|----------------------|----------------------------------|
| POST        | /auth/login          | Đăng nhập, trả về JWT            |
| GET         | /projects            | Danh sách dự án của người dùng   |
| POST        | /projects            | Tải lên file .hlm, tạo dự án mới |
| PUT         | /projects/{id}       | Ghi đè file .hlm khi lưu lại     |
| GET         | /projects/{id}/file  | Tải file .hlm về để mở           |
| POST        | /projects/{id}/share | Chia sẻ dự án cho người khác     |
| DELETE      | /projects/{id}       | Xóa dự án                        |

**Bảng dữ liệu chính:**

| Bảng           | Các trường chính                                                                        |
|----------------|-----------------------------------------------------------------------------------------|
| users          | id, tên, email, vai trò, ngày tạo                                                       |
| projects       | id, chủ sở hữu, chức năng, tên dự án, đường dẫn file, formatVersion, ngày tạo, ngày sửa |
| project_shares | id dự án, người được chia sẻ, quyền (xem / sửa)                                         |
