# Thử máy thật (4.3, NFR-15, NFR-04, H4)

Máy yếu nhất phải chạy được: **máy phòng tin cũ, 4 GB RAM** (H4, Huy trả lời 25/12/2026). Ngưỡng tạm (P61): mỗi chức
năng huấn luyện xong trong 60 giây, trang đứng (khoảng cách giữa hai khung hình) không quá 200 ms.

## Cách đo trên một máy

1. Trên máy dev: `npm run dev -- --host` (trang test mở cho máy khác trong mạng LAN; tắt khi đo xong).
2. Trên máy cần thử, mở Chrome hoặc trình duyệt của máy đó: `http://<địa chỉ máy dev>:5173/`. Chờ dòng đầu trang báo
   "Máy chạy được, dùng …".
3. Bấm mục **Đo máy (4.3)** → **Đo hết**. Chờ tới "Đo xong" (máy yếu có thể mất vài phút).
4. Chép nguyên đoạn kết quả vào mục "Kết quả" bên dưới, thêm một dòng: tên máy, CPU, RAM, card đồ họa, hệ điều hành.
5. Máy có GPU: đo thêm một lần với `/?backend=wasm` để xem khi không có GPU.

Không đo được trên iPad, điện thoại qua `http://` nếu cần camera hay micro (trình duyệt chỉ cho trên HTTPS); mục Đo máy
không dùng camera nên vẫn đo được. Dữ liệu đo do trang tự sinh, không phải dữ liệu học sinh.

Giả lập máy yếu trên máy dev (không thay được máy thật): `cd web-test && HLM_DO_MAY_YEU=6 npx playwright test do-may
--project=chrome` (Chrome giảm tốc CPU 6 lần, chỉ dùng WASM).

## Kết quả

### Máy dev, 25/12/2026 (Windows 11, 16 luồng, 16 GB, AMD Radeon tích hợp), Playwright headless

| Trình duyệt, backend | Dự đoán | Chia nhóm | Tự chơi | Đọc | Nhìn |
| --- | --- | --- | --- | --- | --- |
| Chrome 161, WebGPU | 0,0 s · 7 ms | 0,0 s · 6 ms | 0,0 s · 7 ms | 2,3 s · 62 ms | 2,6 s · 28 ms |
| Edge 161, WebGPU | 0,0 s · 7 ms | 0,0 s · 7 ms | 0,0 s · 7 ms | 2,3 s · 34 ms | 3,1 s · 28 ms |
| Firefox 162, WebGL (GPU thật) | 0,0 s · 14 ms | 0,0 s · 20 ms | 0,0 s · 6 ms | 4,2 s · **1309 ms** | 11,8 s · **3305 ms** |
| WebKit 27.2 (Playwright), WebGL | 0,0 s · 30 ms | 0,0 s · 17 ms | 0,0 s · 23 ms | 8,2 s · **1097 ms** | 12,3 s · **3158 ms** |
| Chrome giả lập máy yếu (CPU ÷6, WASM) | 0,1 s · 49 ms | 0,1 s · 35 ms | 0,1 s · 61 ms | 4,6 s · **249 ms** | 11,9 s · **1354 ms** |

Ô ghi "thời gian · khung đứng lâu nhất". Chữ đậm là quá ngưỡng 200 ms. Thời gian đều dưới 60 giây.

### Điều thấy được

- Dự đoán, Chia nhóm, Tự chơi: đạt cả trên máy yếu giả lập (dữ liệu cỡ lớp học xong dưới 0,2 s).
- **Đọc, Nhìn trên WebGL (Firefox, WebKit):** trang đứng 1–3,3 s ở đoạn "chuẩn bị" (lần đầu chạy, trước tiến độ đầu
  tiên). Firefox dùng GPU thật (ANGLE, card AMD), nên đây là thật: TF.js biên dịch shader WebGL trên luồng chính.
- **Nhìn trên WASM (máy không GPU):** trang đứng khoảng 1,35 s ở mỗi lô rút đặc trưng (4 ảnh một lô, P53); một lượt
  MobileNet trên WASM không chia nhỏ được.
- **Đọc trên WASM:** đứng khoảng 250 ms ở đoạn chuẩn bị, sát ngưỡng.

Hướng sửa (chưa làm, cần chốt): biên dịch shader trước bằng `ENGINE_COMPILE_ONLY` và `KHR_parallel_shader_compile`
khi nạp MobileNet và bộ phân loại; lô 1 ảnh khi chạy WASM; hoặc xem lại P39 (Web Worker cho Nhìn khi không có GPU).

### Máy thật

Chưa đo: máy phòng tin cũ 4 GB (H4), Chromebook, iPad, điện thoại Android. Đo theo mục "Cách đo" rồi thêm vào đây.
