## 3. Tech stack

Học máy chạy trên trình duyệt bằng TF.js; backend viết bằng Python (FastAPI) chỉ lo tài khoản và lưu dự án. Phần nào trang web hiện tại đã có sẵn (framework giao diện, đăng nhập, cách deploy) thì giữ nguyên.

### 3.1 Giao diện (frontend)

| Công cụ    | Là gì                                                                | Dùng để làm gì                                                                                                       |
|------------|----------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------|
| TypeScript | JavaScript có thêm kiểu dữ liệu (quy định biến là số, chữ…)          | Bắt lỗi ngay lúc viết code; cần thiết khi dự án lớn, nhiều người code                                                |
| React      | Thư viện xây giao diện từ các component (khối giao diện tái sử dụng) | Viết một lần các phần dùng chung: thanh tiến độ, ô ghi âm, nút xuất/nhập. Nếu trang đang dùng framework khác thì giữ |
| Vite       | Công cụ build: gom và nén code thành file web gọn để deploy          | Đóng gói web, chạy môi trường phát triển                                                                             |
| ECharts    | Thư viện vẽ biểu đồ                                                  | Biểu đồ tiến độ huấn luyện, cột % từng lớp, chấm phân nhóm, sơ đồ cây quyết định                                     |
| PixiJS     | Thư viện vẽ 2D dùng GPU, rất mượt                                    | Bàn cờ và hoạt ảnh xe trong Dạy máy tự chơi                                                                          |

### 3.2 Học máy trên trình duyệt

| Công cụ                                | Là gì                                                                                   | Dùng để làm gì                                                             |
|----------------------------------------|-----------------------------------------------------------------------------------------|----------------------------------------------------------------------------|
| @tensorflow/tfjs                       | Gói chính của TF.js, có sẵn backend WebGL và CPU                                        | Huấn luyện và chạy mô hình cho Nhìn, Nghe; rút đặc trưng ảnh cho Chia nhóm |
| tfjs-backend-webgpu, tfjs-backend-wasm | Hai gói backend thêm: GPU kiểu mới và CPU                                               | Tự chuyển theo thứ tự WebGPU → WebGL → WASM                                |
| MobileNet, YAMNet (bản TF.js)          | Mô hình huấn luyện sẵn cho ảnh và âm thanh                                              | Rút đặc trưng. File lưu trên server công ty, không tải từ trang ngoài      |
| Web Audio API + AudioWorklet           | Bộ công cụ xử lý âm thanh của trình duyệt; AudioWorklet chạy riêng nên tiếng không giật | Thu âm, chuyển về 16 kHz mono cho YAMNet                                   |
| getUserMedia                           | Hàm xin quyền dùng camera, micro                                                        | Chỉ hoạt động trên trang HTTPS                                             |
| TypeScript thuần                       | Tự viết, không thư viện                                                                 | Cây quyết định, Q-learning, K-means                                        |
| Web Worker (khi cần)                   | Luồng phụ chạy code tách khỏi giao diện                                                 | Tác vụ nặng không làm đơ trang                                             |

### 3.3 Xử lý file và dữ liệu trên trình duyệt

| Công cụ               | Là gì                                                              | Dùng để làm gì                                                                                        |
|-----------------------|--------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|
| SheetJS               | Thư viện đọc file Excel bằng JavaScript                            | Đọc Excel cho Dạy máy đọc và Dạy máy dự đoán. Cài theo hướng dẫn trang chính thức, bản trên npm đã cũ |
| JSZip                 | Thư viện tạo và đọc file zip                                       | Xuất / nhập mô hình                                                                                   |
| Zod                   | Thư viện kiểm tra cấu trúc dữ liệu theo mẫu khai báo trước         | Chặn file nhập sai cấu trúc                                                                           |
| IndexedDB (qua Dexie) | Cơ sở dữ liệu nhỏ có sẵn trong trình duyệt; Dexie giúp dùng dễ hơn | Tự lưu mẫu và mô hình, tải lại trang không mất bài                                                    |

### 3.4 Backend (Python)

| Công cụ        | Là gì                                                                                               | Dùng để làm gì                                     |
|----------------|-----------------------------------------------------------------------------------------------------|----------------------------------------------------|
| FastAPI        | Thư viện Python viết API, tự sinh trang tài liệu API (Swagger)                                      | Đăng nhập, lưu / mở / chia sẻ dự án                |
| Pydantic       | Thư viện kiểm tra dữ liệu, đi kèm FastAPI                                                           | Chặn dữ liệu sai gửi lên                           |
| PostgreSQL     | Cơ sở dữ liệu                                                                                       | Tài khoản, lớp học, danh sách dự án, quyền chia sẻ |
| SQLAlchemy     | ORM: làm việc với CSDL bằng code Python thay vì câu lệnh SQL                                        | Code backend gọn, ít lỗi                           |
| Alembic        | Công cụ migration: ghi lịch sử thay đổi cấu trúc bảng                                               | Cập nhật CSDL mà không mất dữ liệu cũ              |
| MinIO hoặc S3  | Kho file: MinIO tự cài trên server công ty, S3 là dịch vụ thuê                                      | Chứa file dự án; CSDL chỉ lưu đường dẫn            |
| Đăng nhập      | Dùng hệ thống tài khoản chung của công ty nếu có; nếu chưa, dùng JWT (“vé” chứng minh đã đăng nhập) | Phân quyền xem / sửa dự án                         |
| Redis (để sau) | Bộ nhớ đệm siêu nhanh, làm được hàng đợi                                                            | Khi cần tăng tốc hoặc thêm huấn luyện trên server  |

### 3.5 Python cho phần chuẩn bị mô hình

Học sinh không dùng tới phần này; đội phát triển dùng để chuẩn bị và kiểm chứng.

| Công cụ                | Dùng để làm gì                                              |
|------------------------|-------------------------------------------------------------|
| Jupyter Notebook       | Sổ tay lập trình: chạy code từng đoạn để thử nghiệm         |
| tensorflowjs_converter | Chuyển mô hình nền mới sang định dạng TF.js                 |
| scikit-learn, NumPy    | Kiểm chứng thuật toán viết bằng TypeScript cho kết quả đúng |

### 3.6 Deploy và vận hành

| Công cụ                            | Là gì                                                                  | Dùng để làm gì                                                                |
|------------------------------------|------------------------------------------------------------------------|-------------------------------------------------------------------------------|
| Docker + Docker Compose            | Đóng gói mỗi phần thành container; Compose bật cả hệ thống bằng 1 lệnh | Chạy giống nhau ở máy dev và server                                           |
| Nginx                              | Phần mềm đứng ở cửa ngõ server                                         | Phát file web và mô hình, chuyển yêu cầu API vào FastAPI, gắn HTTPS           |
| HTTPS                              | Kết nối có mã hóa                                                      | Bắt buộc: camera và micro chỉ chạy trên HTTPS                                 |
| CDN (khi mở rộng)                  | Mạng máy chủ phát file từ chỗ gần người dùng                           | Tải nhanh file mô hình nền vài MB                                             |
| CI/CD (GitHub Actions / GitLab CI) | Tự kiểm thử và deploy khi đẩy code                                     | Tránh đưa code lỗi lên bản thật                                               |
| Sentry                             | Dịch vụ tự gửi báo lỗi về đội phát triển                               | Thấy lỗi xảy ra trên máy học sinh, kèm trình duyệt và backend TF.js đang chạy |

### 3.7 Kiểm thử

| Công cụ            | Dùng để làm gì                                                                                                                  |
|--------------------|---------------------------------------------------------------------------------------------------------------------------------|
| Vitest             | Unit test (kiểm thử từng hàm nhỏ) cho code TypeScript                                                                           |
| pytest             | Kiểm thử backend Python                                                                                                         |
| Playwright         | “Robot” tự mở Chrome, Firefox, WebKit (nhân của Safari) bấm thử như người thật                                                  |
| Kiểm thử đối chiếu | Chạy thuật toán bản TypeScript và bản scikit-learn trên cùng dữ liệu rồi so kết quả. K-means phải dùng chung vị trí tâm ban đầu |

### 3.8 Đóng gói app

| Bước           | Là gì                                                                                                                 |
|----------------|-----------------------------------------------------------------------------------------------------------------------|
| PWA (bước đệm) | Cài trang web lên màn hình chính, chạy được khi mất mạng nhờ service worker (đoạn code chạy ngầm quản lý file đã lưu) |
| Capacitor      | Bọc web thành app Android / iOS; khai báo xin quyền camera, micro trong cấu hình app                                  |
| Tauri          | Bọc web thành app Windows / Mac / Linux                                                                               |
