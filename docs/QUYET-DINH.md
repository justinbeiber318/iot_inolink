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
| P6 | Xuất file không kèm mẫu mà vẫn báo "Đã lưu" (BR-S01), Kết thúc là mất mẫu | Tách hai trạng thái: đã xuất mô hình, đã xuất cả mẫu. Thư viện trả cả hai để giao diện cảnh báo. Khi Kết thúc: chưa xuất mô hình thì hộp thoại BR-S02; đã xuất mô hình mà chưa xuất mẫu thì không chặn thoát (BA 10.6) nhưng nhắc như BR-S04 (`canhBaoKhiKetThuc()` trả `chua-luu` hoặc `chua-xuat-mau`). Đánh dấu đã xuất kèm số bản sửa giữ lúc bắt đầu xuất: bài đổi trong lúc xuất thì vẫn là chưa lưu (BR-S01). |
| P7 | Học sinh sau thấy bài của bạn trước trong vùng "khách" (BR-S05) | Còn bài cũ thì thư viện chỉ báo "có bài chưa kết thúc", không trả nội dung cho tới khi chọn Tiếp tục hoặc Bắt đầu mới. Bắt đầu mới là xóa hết. Vùng khách quá 4 giờ kể từ lần ghi hay Tiếp tục gần nhất thì tự xóa khi mở lại; vùng tài khoản giữ tới khi Kết thúc (BR-S05). Áp cả cho vùng tài khoản bước "chỉ báo có bài, phải chọn Tiếp tục". |
| P8 | "Kết quả giống hệt" giữa hai máy (10.5) | Thuật toán TypeScript: giống hệt. Nghe: cùng lớp đứng đầu, % lệch tối đa 1 điểm. Chia nhóm ảnh: cùng nhóm. |
| P9 | Số mẫu tối thiểu khi chia nhóm: luồng 2a khác BR-G02 | Theo BR-G02: ít nhất 3 × K |
| P10 | BR-X05 chưa có con số | 50 MB khi nén, 200 MB sau giải nén, 2.000 mục trong zip (tính cả thư mục và manifest.json). MB ở mọi chỗ là 1.048.576 byte, thư viện và backend dùng cùng cách tính. |
| P11 | Đoạn âm thanh thừa khi cắt (BR-N04) | Từ 0,5 giây thì chèn im lặng cho đủ 1 giây, ngắn hơn thì bỏ |
| P12 | Mở file không kèm mẫu | Cho dùng thử. Muốn huấn luyện lại phải thêm đủ mẫu mới. Tự chơi thì huấn luyện tiếp được. |
| P13 | API lưu bài khi chưa có tài khoản | Mỗi bài có mã ngẫu nhiên khó đoán. Không có API liệt kê. Server thật giữ mã và gửi kèm một khóa API chung. |
| P14 | CSDL của backend | Người dùng chốt 22/12/2026: **PostgreSQL** ngay từ việc 3.1 (thay SQLite). File `.hlm` vẫn để trên đĩa, nằm sau một interface để sau đổi sang MinIO. |
| P15 | Sentry | Chưa gắn. Thư viện có hàm nhận lỗi để web thật tự nối, không kèm dữ liệu học sinh. |
| P16 | Các số "(đề xuất)" trong BA | Dùng đúng số BA, gom vào một file cấu hình |
| P17 | Dạy máy đọc dùng mô hình nền nào | Không dùng. Tách tiếng và cặp hai tiếng, từ điển lập từ câu mẫu, bộ phân loại nhỏ. Lý do: chưa có mô hình câu đa ngôn ngữ chạy được trên TF.js mà không thêm framework khác; tiếng Việt cần giữ dấu. Muốn thêm mô hình nền sau này chỉ sửa `dac-trung.ts` và điền `baseModel`. |
| P18 | Bản MobileNet nào | MobileNet v2, hệ số 1.0, ảnh 224, lấy lớp trước phân loại (1.280 số). Nhìn và Chia nhóm dùng chung một bản, rút đặc trưng bằng cùng một hàm. Mã `baseModel`: `mobilenet-v2-1.0-224`. Chia nhóm ghi null khi chia bảng số, mã MobileNet khi chia ảnh. |
| P19 | Thứ tự làm khi thêm Nhìn, Đọc | Tự chơi → Dự đoán → Đọc → Nhìn → Chia nhóm → Nghe. Đọc là chức năng TF.js đầu tiên mà chưa cần mô hình nền, nên kiểm được bộ phân loại chung trước; Nhìn mang MobileNet vào để Chia nhóm dùng lại; Nghe khó nhất làm sau cùng. |
| P20 | Đọc bảng Excel/CSV cho cả Dự đoán và Đọc | Đặt `doc-bang.ts` ở `chung/` ngay từ đầu, vì module không được import module khác. Đọc gọi `docBang(…, 'UC-V2')` để lỗi mang mã của Đọc. |
| P21 | BA chưa có bước review và mô hình mối đe dọa | Review mỗi việc bằng `/review-code` (P31). `docs/threat-model.md` là bản nháp, chủ dự án cần đọc các chỗ `(assumed)`. |
| P22 | Bộ công cụ (khảo sát 22/12/2026) | npm workspaces, không cần cài pnpm. TF.js 4.22.0 cho `tfjs`, `tfjs-backend-webgpu`, `tfjs-backend-wasm`, vẫn là bản mới nhất. **TypeScript 6.0.x**, không dùng 7.x vì `typescript-eslint` 8.77 chỉ hỗ trợ dưới 6.1. `module` và `moduleResolution` là `NodeNext` ở `thu-vien` để tsc bắt import thiếu đuôi `.js`; `web-test` dùng `Bundler` vì Vite gói code. Node 22.13 trở lên (ESLint 10 cần). ESLint 10 với typescript-eslint, Vitest 5, Vite 8 cho trang test, Playwright cho 4.2. Test TF.js trong Node chạy trên backend WASM, không dùng `tfjs-node` vì phải biên dịch native trên Windows. Backend: venv và pip, khóa phiên bản trong `requirements.txt`. Thư viện chạy thật của `thu-vien` khóa đúng bản vì đọc file không đáng tin: fflate 0.8.4 (P23), Zod 4.6.7 (BA 3.3, quy tắc 1.5), SheetJS 0.20.3 (P28). Chỉ cho test: fake-indexeddb 6.2.9, khóa đúng bản (P30). |
| P23 | Đọc zip: BA chọn JSZip, quy tắc 6 cần đếm byte thật khi giải nén | Người dùng đồng ý 22/12/2026. Dùng fflate (giải nén theo luồng, đếm được byte thật, không phụ thuộc gì). JSZip giải nén cả file vào bộ nhớ rồi mới biết kích thước. |
| P24 | Lấy mô hình nền ở đâu | Không dùng gói `@tensorflow-models/mobilenet` vì mặc định tải từ trang ngoài. Tải bản TF.js của MobileNet v2 và YAMNet một lần, để ở `public-models/` qua Git LFS, nạp bằng `tf.loadGraphModel` từ địa chỉ của mình (cách nạp cụ thể ở P33). GitHub cho 1 GB LFS miễn phí, hai mô hình khoảng 25 MB. |
| P25 | Lớp ML cần mã lỗi, con số mặc định và kiểu `TienTrien`, mà các thứ này nằm ở `chung/` (quy tắc 3 cho phần chung nằm trên lớp ML) | Lớp ML được import đúng ba file lá `chung/loi.ts`, `chung/cau-hinh.ts`, `chung/khuon-module.ts`. Ba file này chỉ import lẫn nhau, không import `ml/` hay file khác. ESLint chặn mọi đường khác từ `ml/` lên trên. |
| P26 | Mã lỗi cho chỗ BA đòi báo lỗi mà không gán mã BR (đường bị chặn, file không đọc được) | Mã lỗi là mã BA gần nhất: `BR-…`, `NFR-…`, hoặc `UC-…` của use case đó (ví dụ `UC-C3` không có đường tới đích). Thêm hai mã tự đặt: `DA-DUNG` khi học sinh bấm Dừng, `NOI-BO` khi lỗi lạ không do dữ liệu. |
| P27 | BA không cho giới hạn bên trong file .hlm ngoài BR-X05 | Thư viện và backend (việc 3.1) kiểm cùng các luật này. **Tờ khai** manifest.json tối đa 64 KB, đọc bằng Zod `strictObject` (trường lạ bị từ chối): `formatVersion` số nguyên; `feature` một trong 6 chức năng; `baseModel` 1–64 ký tự hoặc null và phải nằm trong danh sách của chức năng đó (`CAU_HINH.moHinhNen`); `classes` tối đa 100 tên, mỗi tên 1–100 ký tự; `appVersion` khớp `^[0-9A-Za-z.+-]{1,32}$`; `createdAt` ngày có thật dạng YYYY-MM-DD theo giờ máy; `hasSamples` khớp việc có tệp trong `samples/`. **Tên tệp** bên trong tới 255 ký tự, tối đa 8 đoạn tính cả `model/` và tên tệp, chỉ ở `manifest.json`, `model/`, `samples/`; cấm đoạn rỗng, `.`, `..`, `__proto__`, `constructor`, `prototype`, cấm `\`, `:`, ký tự điều khiển; hai tệp trùng tên bị từ chối. `model/` có ít nhất một tệp. **Mục lục** ở cuối zip (central directory) phải có, số mục khớp số tệp và thư mục đã giải nén, mỗi tệp khớp tên, kích thước và CRC-32; file hỏng hay bị cắt cụt bị từ chối. **Giải nén** theo mảnh 16 KB, mỗi lần ra tối đa khoảng 16 MB trước khi đếm. Xuất cũng kiểm các luật này. Định dạng sau này không thêm thư mục gốc mới và không nới các giới hạn này; nếu phải nới thì ứng dụng cũ sẽ báo file không hợp lệ thay vì cần cập nhật. |
| P28 | Đọc Excel: bản SheetJS trên npm (0.18.5) cũ, còn lỗ hổng CVE-2023-30533 và CVE-2024-22363 | Người dùng đồng ý 22/12/2026: SheetJS 0.20.3 cài từ `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`, khóa đúng bản bằng mã băm trong package-lock. Chỉ nạp (`import()` động) khi học sinh mở file, để trang không chậm lúc đầu. Không tính công thức, không đọc macro, chỉ lấy giá trị đã lưu. |
| P29 | BA không cho giới hạn bảng và cách hiểu ô | **Đọc file** (`chung/doc-bang.ts`, Dự đoán gọi với mã lỗi `UC-D1`, Đọc gọi với `UC-V2`): file tối đa 5 MB; .xlsx phải bắt đầu bằng `PK`, .xls phải là file OLE thật (`D0 CF 11 E0`), nên .xls thực chất là HTML hay CSV đổi đuôi bị báo hỏng. .xlsx giải nén tối đa 50 MB, đếm byte thật theo đúng đường SheetJS đọc zip (mục lục cuối file, từng offset, tới hết luồng nén), kích thước khai báo cũng không quá 50 MB, không nhận ZIP64, tối đa 10.000 mục. Chỉ dùng trang (sheet) đầu tiên, kể cả khi trang đó bị ẩn. Bảng phải nằm trong 5.100 dòng đầu của trang (5.000 dòng số liệu cộng 100 dòng dự phòng phía trên); vùng trang khai trong file (`<dimension>`) được tin, nên file có định dạng kéo dài tới dòng 10.000 bị báo "quá nhiều dòng" và học sinh xóa dòng thừa; file ghi vùng thiếu thì có thể bị cắt (Excel, LibreOffice ghi đúng). Tối đa 50 cột tính theo vùng trang, tên cột 100 ký tự, ô chữ 500 ký tự (đếm theo UTF-16). CSV phải là UTF-8 (có hay không có BOM); dấu phân cách lấy từ dòng tiêu đề (tab, rồi chấm phẩy, rồi phẩy), đọc nguyên chữ rồi mới đổi số. **Chuẩn hóa ô**: chữ NFC, cắt khoảng trắng hai đầu, ô chỉ có khoảng trắng là trống; ngày thành `YYYY-MM-DD` theo giờ máy, có giờ thì thêm ` HH:mm`, ô chỉ có giờ thành `HH:mm`; đúng/sai thành `TRUE`/`FALSE`; ô lỗi công thức giữ chữ như `#DIV/0!`; số vô hạn là trống. Dòng có chữ đầu tiên là tiêu đề; dòng trống bị bỏ nhưng giữ số dòng và số cột trong file để báo ô như "B7" (bảng bắt đầu ở cột nào cũng đúng). Cột không tên và trống hẳn thì bỏ; cột có số liệu mà không tên, hai cột trùng tên (phân biệt hoa thường), file rỗng, chỉ có tiêu đề thì báo. **Kiểm bảng Dự đoán** (`modules/du-doan/kiem-tra-bang.ts`): ô chữ `25,5` hay `25.5` là số; `1.013` hay `1,013` (1–3 chữ số đầu khác 0, dấu, đúng 3 chữ số) không biết là có dấu ngăn hàng nghìn hay không nên báo ô lỗi; `0.125` là số. Cột là cột số khi ít nhất một nửa ô có chữ là số; ô chữ còn lại là ô lỗi `BR-D01`. Cột chữ làm đầu vào được khi có từ 1 đến 20 giá trị; cột cần đoán có từ 2 đến 20 giá trị, lớp là chữ nguyên văn. Cùng một giá trị viết khác (hoa thường, khoảng trắng, 25.5 và "25,5") thì báo để học sinh viết thống nhất. Kiểu cột tính lại sau khi bỏ dòng. Ô trống báo mã `UC-D3` (luồng 3a), chỉ ở cột đã chọn; cột trống hẳn báo một lỗi cho cả cột. Báo tối đa 100 lỗi, kèm một dòng "Còn N ô lỗi khác" (mã `UC-D3`, không có vị trí). |
| P30 | Lưu bài trên máy học sinh (BA 3.3 chọn Dexie) | Người dùng chốt 22/12/2026: tự viết lớp IndexedDB mỏng ở `chung/luu-tru/`, không thêm thư viện chạy thật. Chỉ thêm `fake-indexeddb` để chạy test trong Node, không đi kèm bản build. IndexedDB chỉ giữ bài đang làm trong buổi học (NFR-06), khác với PostgreSQL của backend (P14). |
| P31 | Review tốn quá nhiều token (người dùng 22/12/2026) | `/review-code` mặc định tự review một lượt 5 vai; chỉ khi chạm vùng nhạy cảm mới gọi một subagent soi bảo mật và chất lượng. Bỏ skill `security-audit` khỏi repo; cài lại khi làm việc 4.5 (nguồn ở `docs/CAU-TRUC.md`). |
| P32 | Bàn cờ Tự chơi: BA ghi "5×5 đến 10×10" và "tô các vật cản đang chặn" | Mỗi cạnh từ 5 đến 10 ô, độc lập nhau (cho phép bàn chữ nhật). Xe đi 4 hướng. Vật cản đang chặn là vật cản mà bỏ riêng nó thì xe có đường; nếu tường dày, bỏ một cái chưa đủ, thì tô các vật cản bao quanh vùng xe đi được. Đặt xe hay đích mới thì cái cũ tự bỏ. Lỗi không có đường mang mã `UC-C3` (P26). |
| P33 | Q-learning: BA chưa cho số bước tối đa (BR-C04), cách tính điểm từng bước, cách giảm độ tò mò | Mỗi lượt tối đa 2 × số ô bước (bàn 10×10: 200), cả khi chạy thử. Đi sang ô trống −1; tới đích +10 và hết lượt; đâm vật cản hay ra ngoài bàn −50, xe đứng yên, hết lượt. Độ tò mò giảm đều từ 1 về 0,05 ở nửa số lượt rồi giữ: đã đo 20 hạt giống trên 3 bàn, giảm đều suốt cả quãng chỉ đi đúng đường ngắn nhất 3/60 lần, cách này 60/60. Lúc học, hòa điểm thì chọn ngẫu nhiên theo hạt giống; chạy thử hòa điểm thì lấy hướng theo thứ tự lên, xuống, trái, phải. Học sinh sửa luật trong ±1.000, số lượt tới 5.000. |
| P34 | Lớp ML: khi nào coi backend là hỏng, máy thế nào là không đủ điều kiện (NFR-02, NFR-05; BA không nêu số) | Backend phải chạy đúng một phép tính thật (nhân ma trận rồi relu, đọc bằng `await data()`) mới được dùng; khởi tạo và phép tính thử mỗi bước tối đa 10 giây; khởi tạo lỗi, ra số sai, ném lỗi hay quá giờ đều bỏ qua và ghi lý do. Không dùng backend CPU thuần của TF.js. Lỗi giữa chừng mà không phải `LoiHuanLuyenMay` thì coi là backend hỏng: gỡ backend đó khỏi TF.js (bỏ lời khởi tạo còn treo, trả bộ nhớ GPU) tới khi `datLaiLopMl()`, chuyển xuống backend sau và chạy lại việc từ đầu; hỏng hết thì báo `NFR-02`. Bị `datLaiLopMl()` cắt ngang thì báo `DA-DUNG`, không chạy lại. Tùy chọn backend chỉ lấy ở lần khởi động đầu sau khi mở trang hoặc đặt lại. Lỗi do code sai cũng đi đường này, nên chỉ thấy `NFR-02` ở báo lỗi. Máy **không đủ điều kiện** khi không backend nào chạy được (`NFR-05`), hoặc đường dẫn WASM trỏ ra ngoài server (`NFR-11`); còn lại chỉ cảnh báo: chạy WASM (chậm), RAM dưới 4 GB (chỉ Chrome, Edge cho biết; chờ H4), không HTTPS (`NFR-08`, mất camera và micro), không có camera hoặc âm thanh, không có IndexedDB (`NFR-06`), không có Worker (`NFR-04`). File `.wasm` chỉ nhận đường dẫn cùng server với trang (quy tắc 7), sai thì báo `NFR-11`. Phần kiểm tra trình duyệt đặt ở `chung/kiem-tra-may.ts` vì không gọi `tf.` trực tiếp, chỉ dùng TF.js qua `ml/backend.ts`. |
| P35 | Nạp và lưu đệm mô hình nền (NFR-11): BA không nói lưu đệm bằng gì, kiểm file thế nào, lấy bản nào | Bản TF.js trên Kaggle (nơi TF Hub chuyển sang): `google/mobilenet-v2/tfJs/100-224-feature-vector/3` (ảnh 224, điểm ảnh 0–1, ra 1.280 số) và `google/yamnet/tfJs/tfjs/1` (ra 1.024 số mỗi khung 0,96 giây, các khung cách nhau 0,48 giây), Apache 2.0, đặt ở `public-models/<baseModel>/`. Nginx phát ở `/mo-hinh-nen/` (đổi được bằng `caiDatMoHinhNen`). Thư viện ghi sẵn số byte và SHA-256 từng file; tải xong hoặc lấy từ bộ đệm đều kiểm, sai là bỏ (bộ đệm hỏng thì tải lại, server sai thì báo `NFR-11`). Lưu đệm bằng Cache Storage, kho `huan-luyen-may-mo-hinh-nen-v1`, có xin `navigator.storage.persist()` một lần để máy đầy đĩa không tự xóa; không có hoặc lỗi (ẩn danh, đầy) thì vẫn chạy, chỉ không lưu. `datLaiLopMl()` không xóa bộ đệm vì mô hình nền không phải dữ liệu học sinh. Kiểm SHA-256 cần `crypto.subtle`, chỉ có trên HTTPS: thiếu thì báo `NFR-08`. `fetch` mặc định không gửi cookie, không theo chuyển hướng, đọc theo luồng và dừng khi quá số byte; server trả lỗi HTTP (chưa có file) thì câu báo khác câu mất mạng. Thanh tiến độ có thêm một bước cuối cho việc tạo và chạy thử mô hình. Bấm Dừng chỉ thôi chờ, việc tải chạy nốt để lần sau có sẵn. Đổi mô hình thì đặt thư mục mới, không ghi đè. |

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
