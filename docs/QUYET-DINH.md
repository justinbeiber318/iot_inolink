# Quyết định

File này **thắng BA** ở những chỗ khác nhau. Chỗ không nhắc tới thì theo `docs/ba/`.

## 1. Đã chốt (22/12/2026)

| Mã | Quyết định |
| --- | --- |
| Q1 | Học máy chạy hết trên máy học sinh bằng TensorFlow.js, dùng GPU của máy đó. Server không huấn luyện, không dự đoán. |
| Q2 | Backend chuyển từ JS sang Python (FastAPI), chỉ lo lưu và mở bài. |
| Q3 | Giao diện chỉ là trang tạm để test. Giao diện thật do web chính làm. |
| Q4 | Chưa làm tài khoản, phân quyền, chia sẻ. |
| Q5 | Web cho máy tính trước. Đóng gói app để sau. |
| Q6 | Làm lại Dạy máy nhìn và Dạy máy đọc bằng TF.js trong thư viện, theo khuôn chung, đặc tả ở `docs/DAC-TA-NHIN-DOC.md`. Không bọc code cũ. Thay cho BA mục 1.1 "không sửa logic" và mục 12.1 "bọc Dạy máy nhìn". |
| Q7 | Mã nguồn đặt tại https://github.com/justinbeiber318/iot_inolink, nhánh chính `main`. |
| Q8 | Chưa có hệ thống nào đang chạy: không có web, backend JS hay dữ liệu cũ. Làm mới toàn bộ, không cần tương thích ngược. Thay cho BA mục 3 "phần trang web hiện tại đã có sẵn thì giữ nguyên". (22/12/2026) |

## 2. Phương án đang dùng

Do Claude đề xuất để có cái mà làm. Người dùng đổi lúc nào cũng được, sửa ngay tại đây.

| Mã | Chỗ BA thiếu hoặc mâu thuẫn | Phương án |
| --- | --- | --- |
| P1 | Giao diện là tạm, web thật dùng lại bằng cách nào | Phần học máy là thư viện TypeScript không phụ thuộc React hay framework nào. Web thật import thư viện, server thật gọi API Python để lưu bài. |
| P2 | Khuôn module (4.2) chạy đồng bộ và không có lệnh dừng | Dùng khuôn ở mục 3 bên dưới |
| P3 | Phạt đâm −10 (BR-C03) làm xe chọn đâm khi đường dài từ 23 bước | Mặc định −50, học sinh vẫn sửa được. Mô phỏng 14 bàn 10×10 có đường dài: −10 được 0/14, −50 được 14/14. |
| P4 | "Vài chục lượt" không đủ, BA thiếu gamma | 200 lượt cho bàn tới 6×6, 500 cho bàn lớn hơn. alpha 0,5, gamma 0,95, epsilon giảm từ 1 về 0,05. |
| P5 | Ra ngoài bàn có hết lượt không | Có, tính như đâm vật cản |
| P6 | Xuất file không kèm mẫu mà vẫn báo "Đã lưu" (BR-S01), Kết thúc là mất mẫu | Tách hai trạng thái: đã xuất mô hình, đã xuất cả mẫu. Thư viện trả cả hai để giao diện cảnh báo. |
| P7 | Học sinh sau thấy bài của bạn trước trong vùng "khách" (BR-S05) | Còn bài cũ thì thư viện chỉ báo "có bài chưa kết thúc", không trả nội dung cho tới khi chọn Tiếp tục hoặc Bắt đầu mới. Bắt đầu mới là xóa hết. Quá 4 giờ thì tự xóa khi mở lại. |
| P8 | "Kết quả giống hệt" giữa hai máy (10.5) | Thuật toán TypeScript: giống hệt. Nghe: cùng lớp đứng đầu, % lệch tối đa 1 điểm. Chia nhóm ảnh: cùng nhóm. |
| P9 | Số mẫu tối thiểu khi chia nhóm: luồng 2a khác BR-G02 | Theo BR-G02: ít nhất 3 × K |
| P10 | BR-X05 chưa có con số | 50 MB khi nén, 200 MB sau giải nén, 2.000 mục trong zip (tính cả thư mục và manifest.json). MB ở mọi chỗ là 1.048.576 byte, thư viện và backend dùng cùng cách tính. |
| P11 | Đoạn âm thanh thừa khi cắt (BR-N04) | Từ 0,5 giây thì chèn im lặng cho đủ 1 giây, ngắn hơn thì bỏ |
| P12 | Mở file không kèm mẫu | Cho dùng thử. Muốn huấn luyện lại phải thêm đủ mẫu mới. Tự chơi thì huấn luyện tiếp được. |
| P13 | API lưu bài khi chưa có tài khoản | Mỗi bài có mã ngẫu nhiên khó đoán. Không có API liệt kê. Server thật giữ mã và gửi kèm một khóa API chung. |
| P14 | CSDL khi chưa có tài khoản | SQLite và thư mục trên đĩa. Chuyển sang PostgreSQL, MinIO khi làm tài khoản. |
| P15 | Sentry | Chưa gắn. Thư viện có hàm nhận lỗi để web thật tự nối, không kèm dữ liệu học sinh. |
| P16 | Các số "(đề xuất)" trong BA | Dùng đúng số BA, gom vào một file cấu hình |
| P17 | Dạy máy đọc dùng mô hình nền nào | Không dùng. Tách tiếng và cặp hai tiếng, từ điển lập từ câu mẫu, bộ phân loại nhỏ. Lý do: chưa có mô hình câu đa ngôn ngữ chạy được trên TF.js mà không thêm framework khác; tiếng Việt cần giữ dấu. Muốn thêm mô hình nền sau này chỉ sửa `dac-trung.ts` và điền `baseModel`. |
| P18 | Bản MobileNet nào | MobileNet v2, hệ số 1.0, ảnh 224, lấy lớp trước phân loại (1.280 số). Nhìn và Chia nhóm dùng chung một bản, rút đặc trưng bằng cùng một hàm. Mã `baseModel`: `mobilenet-v2-1.0-224`. Chia nhóm ghi null khi chia bảng số, mã MobileNet khi chia ảnh. |
| P19 | Thứ tự làm khi thêm Nhìn, Đọc | Tự chơi → Dự đoán → Đọc → Nhìn → Chia nhóm → Nghe. Đọc là chức năng TF.js đầu tiên mà chưa cần mô hình nền, nên kiểm được bộ phân loại chung trước; Nhìn mang MobileNet vào để Chia nhóm dùng lại; Nghe khó nhất làm sau cùng. |
| P20 | Đọc bảng Excel/CSV cho cả Dự đoán và Đọc | Đặt `doc-bang.ts` ở `chung/` ngay từ đầu, vì module không được import module khác. |
| P21 | BA chưa có bước review và mô hình mối đe dọa | Review mỗi việc bằng `/review-code`. `docs/threat-model.md` là bản nháp, chủ dự án cần đọc các chỗ `(assumed)`. |
| P22 | Bộ công cụ (khảo sát 22/12/2026) | npm workspaces, không cần cài pnpm. TF.js 4.22.0 cho `tfjs`, `tfjs-backend-webgpu`, `tfjs-backend-wasm`, vẫn là bản mới nhất. **TypeScript 6.0.x**, không dùng 7.x vì `typescript-eslint` 8.77 chỉ hỗ trợ dưới 6.1. `module` và `moduleResolution` là `NodeNext` để tsc bắt import thiếu đuôi `.js`. Node 22.13 trở lên (ESLint 10 cần). ESLint 10 với typescript-eslint, Vitest 5, Vite 8 cho trang test, Playwright cho 4.2. Test TF.js trong Node chạy trên backend WASM, không dùng `tfjs-node` vì phải biên dịch native trên Windows. Backend: venv và pip, khóa phiên bản trong `requirements.txt`. Thư viện chạy thật của `thu-vien` khóa đúng bản vì đọc file không đáng tin: fflate 0.8.4 (P23), Zod 4.6.7 (BA 3.3, quy tắc 1.5). |
| P23 | Đọc zip: BA chọn JSZip, quy tắc 6 cần đếm byte thật khi giải nén | Người dùng đồng ý 22/12/2026. Dùng fflate (giải nén theo luồng, đếm được byte thật, không phụ thuộc gì). JSZip giải nén cả file vào bộ nhớ rồi mới biết kích thước. |
| P24 | Lấy mô hình nền ở đâu | Không dùng gói `@tensorflow-models/mobilenet` vì mặc định tải từ trang ngoài. Tải bản TF.js của MobileNet v2 và YAMNet một lần, để ở `public-models/` qua Git LFS, nạp bằng `tf.loadGraphModel` từ địa chỉ của mình. GitHub cho 1 GB LFS miễn phí, hai mô hình khoảng 30 MB. |
| P25 | Lớp ML cần mã lỗi, con số mặc định và kiểu `TienTrien`, mà các thứ này nằm ở `chung/` (quy tắc 3 cho phần chung nằm trên lớp ML) | Lớp ML được import đúng ba file lá `chung/loi.ts`, `chung/cau-hinh.ts`, `chung/khuon-module.ts`. Ba file này chỉ import lẫn nhau, không import `ml/` hay file khác. ESLint chặn mọi đường khác từ `ml/` lên trên. |
| P26 | Mã lỗi cho chỗ BA đòi báo lỗi mà không gán mã BR (đường bị chặn, file không đọc được) | Mã lỗi là mã BA gần nhất: `BR-…`, `NFR-…`, hoặc `UC-…` của use case đó (ví dụ `UC-C3` không có đường tới đích). Thêm hai mã tự đặt: `DA-DUNG` khi học sinh bấm Dừng, `NOI-BO` khi lỗi lạ không do dữ liệu. |
| P27 | BA không cho giới hạn bên trong file .hlm ngoài BR-X05 | Thư viện và backend (việc 3.1) kiểm cùng các luật này. **Tờ khai** manifest.json tối đa 64 KB, đọc bằng Zod `strictObject` (trường lạ bị từ chối): `formatVersion` số nguyên; `feature` một trong 6 chức năng; `baseModel` 1–64 ký tự hoặc null và phải nằm trong danh sách của chức năng đó (`CAU_HINH.moHinhNen`); `classes` tối đa 100 tên, mỗi tên 1–100 ký tự; `appVersion` khớp `^[0-9A-Za-z.+-]{1,32}$`; `createdAt` ngày có thật dạng YYYY-MM-DD theo giờ máy; `hasSamples` khớp việc có tệp trong `samples/`. **Tên tệp** bên trong tới 255 ký tự, tối đa 8 đoạn tính cả `model/` và tên tệp, chỉ ở `manifest.json`, `model/`, `samples/`; cấm đoạn rỗng, `.`, `..`, `__proto__`, `constructor`, `prototype`, cấm `\`, `:`, ký tự điều khiển; hai tệp trùng tên bị từ chối. `model/` có ít nhất một tệp. **Mục lục** ở cuối zip (central directory) phải có, số mục khớp số tệp và thư mục đã giải nén, mỗi tệp khớp tên, kích thước và CRC-32; file hỏng hay bị cắt cụt bị từ chối. **Giải nén** theo mảnh 16 KB, mỗi lần ra tối đa khoảng 16 MB trước khi đếm. Xuất cũng kiểm các luật này. Định dạng sau này không thêm thư mục gốc mới và không nới các giới hạn này; nếu phải nới thì ứng dụng cũ sẽ báo file không hợp lệ thay vì cần cập nhật. |

## 3. Khuôn module

```ts
interface ModuleChucNang<DuLieu, MoHinh, Mau, KetQua> {
  id: 'nhin' | 'doc' | 'nghe' | 'du-doan' | 'tu-choi' | 'chia-nhom';
  kiemTraDuLieu(duLieu: DuLieu): KetQuaKiemTra; // danh sách lỗi có mã và vị trí
  huanLuyen(
    duLieu: DuLieu,
    khiCoTienTrien: (p: TienTrien) => void,
    tinHieuDung: AbortSignal,
  ): Promise<MoHinh>;
  duDoan(moHinh: MoHinh, mauMoi: Mau): Promise<KetQua>;
  dongGoiMoHinh(moHinh: MoHinh): Promise<GoiMoHinh>;
  moGoiMoHinh(goi: GoiMoHinh): Promise<MoHinh>;
  giaiPhong(moHinh: MoHinh): void; // dọn tensor
}
```

## 4. Còn phải hỏi

- ~~**H1.** Code Dạy máy đọc và Dạy máy nhìn nằm ở đâu?~~ Đã trả lời 22/12/2026: không dùng code cũ, làm lại theo Q6.
- ~~**H2.** Backend JS hiện có những API nào đang được dùng? Cần danh sách để chuyển sang Python không sót.~~
  Đã trả lời 22/12/2026: không có backend JS (Q8). Bỏ việc chuyển API cũ.
- **H3.** Web thật dùng framework gì, có import được gói npm không?
- **H4.** Máy yếu nhất cần chạy được là máy nào?
