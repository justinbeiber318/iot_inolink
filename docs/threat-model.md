# Threat model: Huấn luyện máy
<!-- threat-model-format: 1 -->

Bản nháp do Claude viết từ BA và `docs/DAC-TA-NHIN-DOC.md` lúc mới có khung thư viện (việc 1.1). Chỗ ghi `(assumed)` là phỏng đoán, chủ dự án cần đọc và sửa. Đường dẫn theo `docs/CAU-TRUC.md`.

## System
Thư viện TypeScript chạy học máy trong trình duyệt của học sinh, và một backend FastAPI chỉ lưu, trả, xóa file `.hlm`.
Web thật import thư viện, server thật gọi backend bằng một khóa API chung. Chưa có tài khoản và phân quyền người dùng.
Học sinh thường dùng chung máy ở phòng tin học. `web-test/`, `tools/` và `docs/` không đưa lên bản thật (assumed: `npm run build` chỉ build `thu-vien`, `web-test` không có lệnh build; CI và deploy ở việc 4.2 phải loại `web-test`).

## Principals
- P1 Người gửi file: bất kỳ ai đưa file `.hlm`, Excel, ảnh, âm thanh, câu chữ cho học sinh. Controls: toàn bộ nội dung file. Trusted for: nothing.
- P2 Học sinh dùng máy sau: dùng cùng trình duyệt sau bạn khác. Controls: mọi thao tác trên trang. Trusted for: chỉ bài của mình.
- P3 Người lạ trên mạng: gọi được tới backend (assumed). Controls: toàn bộ request. Trusted for: nothing.
- P4 Server thật: giữ khóa API. Controls: request và file `.hlm` của học sinh gửi qua nó. Trusted for: lưu, mở, xóa bài theo mã bài. Nội dung file vẫn không đáng tin.

## Assets
- A1 Giọng nói, hình ảnh (cả khung hình webcam), câu chữ, bảng số liệu của học sinh: người khác xem hoặc nghe được.
- A2 Bài đang làm và bài đã lưu: bị mất, bị ghi đè hoặc bị tráo.
- A3 Phiên trình duyệt trên trang thật: kẻ xấu chạy được mã trong trang.
- A4 Backend: bị sập, đầy đĩa, lộ file ngoài thư mục lưu bài.

## Wanted
- W1 File `.hlm` hoặc Excel chạy được mã trong trang, hoặc làm treo trình duyệt. Where: S1, S2. Why: file được chuyền tay giữa học sinh.
- W2 Mẫu, tên lớp hoặc bảng số rời khỏi máy khi chưa chọn kèm dữ liệu mẫu. Where: S3, S4. Why: đã cam kết trong BA.
- W3 Học sinh sau thấy bài của học sinh trước. Where: S3. Why: máy dùng chung.
- W4 Đọc, ghi hoặc xóa bài mà không có khóa API, hoặc chạm được file ngoài thư mục lưu bài. Where: S4.
- W5 Mô hình nền hoặc script bị tải từ nguồn ngoài. Where: S5.

## Not wanted
- N1 Không phân biệt được người dùng nào đang gọi backend khi đã có khóa API đúng. Reason: tài khoản và phân quyền chưa làm ở giai đoạn này. Source: `docs/QUYET-DINH.md` Q4.
- N2 Học sinh tự sửa mô hình hay điểm số của chính mình bằng công cụ trình duyệt. Reason: chạy trên máy của các em, không ảnh hưởng ai khác (assumed). Source: `docs/QUYET-DINH.md` Q1.

## Validation
- V1 Lỗi phải nêu ai gây ra (P1 đến P4), đầu vào cụ thể, và đường đi trong code tới hậu quả.
- V2 Lỗi làm treo hay sập chỉ tính khi một file trong giới hạn 50 MB hoặc một request gây ra được.
- V3 Lỗi lộ dữ liệu phải chỉ ra dữ liệu nào và đi ra ở đâu.

## Surfaces
### S1 Nhập file .hlm
- paths: `thu-vien/src/chung/hlm/**`, `thu-vien/src/modules/**/index.ts`
- reached by: P1
- input: zip, manifest, tham số mô hình, tên lớp, mẫu đính kèm
- invariants:
  - I1 Dừng giải nén khi số byte thật vượt giới hạn, không dựa vào kích thước ghi trong zip. Enforced: `thu-vien/src/chung/hlm/doc.ts` (`giaiNen`).
  - I2 Mọi JSON đi qua Zod trước khi dùng, kích thước mảng được kiểm tra trước khi cấp bộ nhớ. Enforced: `thu-vien/src/chung/hlm/manifest.ts`, `doc.ts` (`docManifest`). Nội dung `model/` do module của từng chức năng kiểm khi `moGoiMoHinh` (Tự chơi: `thu-vien/src/modules/tu-choi/module.ts`, P34); nội dung `samples/` do module hoặc người gọi kiểm khi dùng (assumed).
  - I3 Dự án đang mở chỉ bị thay khi file mới đã hợp lệ hoàn toàn. Enforced: `thu-vien/src/chung/hlm/doc.ts` không đụng dự án đang mở; người gọi chỉ thay khi `docFileHlm` trả kết quả **và** `moGoiMoHinh` của module chạy xong không lỗi (assumed cho người gọi, kiểm ở 1.5 và các việc xuất/nhập của module).
  - I12 Tệp đã giải nén khớp mục lục ở cuối zip về số lượng, tên, kích thước và CRC-32; file hỏng hay bị cắt cụt không được nhận âm thầm. Enforced: `thu-vien/src/chung/hlm/muc-luc.ts`.
  - I11 Tên tệp bên trong .hlm chỉ ở `manifest.json`, `model/`, `samples/`; không có đoạn rỗng, `.`, `..`, `__proto__`, `constructor`, `prototype`; không có `\`, `:`, ký tự điều khiển; hai tệp trùng tên bị từ chối. Enforced: `thu-vien/src/chung/hlm/ten-tep.ts` (`phanLoaiTenTep`), `doc.ts` (`giaiNen`, kiểm trùng tên).
- sinks: cấp bộ nhớ, tạo tensor, trả tên lớp cho giao diện vẽ

### S2 Đọc bảng, ảnh, âm thanh, câu chữ
- paths: `thu-vien/src/chung/doc-bang.ts`, `thu-vien/src/modules/du-doan/**`, `thu-vien/src/modules/doc/**`, `thu-vien/src/modules/nhin/**`, `thu-vien/src/modules/chia-nhom/**`, `thu-vien/src/modules/nghe/**`, `web-test/**`
- reached by: P1, P2
- input: file Excel/CSV, ảnh, khung hình webcam, âm thanh, câu mẫu, tên cột, tên lớp
- invariants:
  - I4 Tên cột, tên lớp, tên nhóm luôn được hiển thị dạng text. Enforced: `web-test/eslint.config.js` (cấm innerHTML, outerHTML, insertAdjacentHTML, document.write/writeln, setHTMLUnsafe, createContextualFragment; chỉ áp cho `src/**/*.ts`), có test ở `web-test/tests/quy-tac-eslint.test.ts`. Giao diện thật phải giữ luật này (assumed).
  - I13 File bảng tối đa 5 MB; .xlsx là zip nên đếm byte giải nén thật theo đúng đường SheetJS đọc (mục lục cuối file, từng offset, tới hết luồng nén, cộng dồn mọi mục), dừng ở 50 MB trước khi đưa cho SheetJS; kích thước khai báo không quá 50 MB, không nhận ZIP64; số dòng tính theo dòng tuyệt đối trong trang, dùng `!fullref` (.xlsx/.xls, dựa vào `<dimension>` của file) hoặc việc đọc chạm dòng cuối cho phép (CSV), nên không âm thầm bỏ dòng; file .xlsx ghi `<dimension>` thiếu thì có thể bị cắt (assumed hiếm, Excel và LibreOffice ghi đúng); tối đa 50 cột, ô 500 ký tự; không tính công thức, không đọc macro. Enforced: `thu-vien/src/chung/doc-bang.ts`.
  - I14 Bảng chỉ trả mảng, không dùng tên cột làm khóa object. Enforced: `thu-vien/src/chung/doc-bang.ts` (`Bang`), `thu-vien/src/modules/du-doan/kiem-tra-bang.ts` (dùng `Set`, `Map`, `indexOf`).
- sinks: DOM, thư viện đọc Excel

### S3 Dữ liệu trên máy
- paths: `thu-vien/src/chung/luu-tru/**`
- reached by: P2
- input: thao tác mở lại, bắt đầu mới, kết thúc
- invariants:
  - I5 `ketThuc()` xóa mọi mẫu, mô hình và bản nháp đã ghi qua `KhoBai` (xóa cả cơ sở dữ liệu IndexedDB của vùng), thu hồi object URL đã ghi nhớ; kết nối ở tab khác cùng vùng tự đóng nên việc xóa không bị kẹt; lần ghi đang chạy dở lúc Kết thúc không làm bài sống lại (số thế hệ). Dữ liệu trong bộ nhớ (mô hình đang mở, tensor) do module hoặc giao diện dọn khi Kết thúc (assumed). Enforced: `thu-vien/src/chung/luu-tru/index.ts` (`ketThuc`). Giao diện thật phải gọi `ghiNhoObjectUrl` cho mọi object URL nó tạo (assumed).
  - I6 Còn bài cũ thì chỉ báo là có (chức năng, lúc dùng gần nhất), không trả nội dung trước khi chọn Tiếp tục hoặc Bắt đầu mới; vùng khách quá 4 giờ kể từ lần ghi hay Tiếp tục gần nhất thì tự xóa khi mở lại, vùng tài khoản giữ tới khi Kết thúc; mỗi vùng một cơ sở dữ liệu riêng; mỗi lần Bắt đầu mới có mã bài, tab khác không đọc ghi trộn vào bài mới. Enforced: `thu-vien/src/chung/luu-tru/index.ts` (`moKho`, `tinhTrang`, `#canMo`). Học sinh dùng công cụ của trình duyệt vẫn đọc được IndexedDB trực tiếp (assumed chấp nhận, như N2).
- sinks: IndexedDB, object URL

### S4 API lưu bài
- paths: `backend/**`
- reached by: P3, P4
- input: khóa API, mã bài, file `.hlm`
- invariants:
  - I7 Mọi đường dẫn `/v1` kiểm tra khóa API trước khi đọc nội dung request, so bằng `hmac.compare_digest`. Enforced: `backend/app/api/du_an.py` (`kiem_khoa`, dependency của router); test `backend/tests/test_api.py`.
  - I15 Mọi câu lệnh PostgreSQL dùng tham số, không ghép chuỗi từ request. Enforced: `backend/app/luu_tru/postgres.py`; test `backend/tests/test_postgres.py`.
  - I8 Tên file trên đĩa do server sinh, không lấy từ request; kho file chỉ nhận tên đúng mẫu server sinh. Enforced: `backend/app/luu_tru/file_dia.py`.
  - I9 Dung lượng tải lên bị chặn trong lúc nhận, không phải sau khi đã nhận hết. Enforced: `backend/app/api/du_an.py` (`doc_than`); file .hlm kiểm lại trong bộ nhớ theo P10, P27 ở `backend/app/kiem_tra_hlm.py`.
  - I16 Nginx gắn khóa API cho `/api/luu-bai/` (P56, P57), nên mã bài một mình mở được bài: access log không ghi đường dẫn, error log phần lưu bài chỉ ghi mức crit; giới hạn 50 MB, mỗi địa chỉ 30 lần ghi mỗi phút (dồn 40) và 40 kết nối; backend từ chối ghi khi đĩa sắp đầy (507); backend và PostgreSQL không mở cổng ra ngoài. Enforced: `may-chu/nginx/templates/default.conf.template`, `may-chu/docker-compose.yml`; kiểm bằng `may-chu/kiem-tra-cum.sh`.
- sinks: ghi, đọc, xóa file trên đĩa, câu lệnh PostgreSQL

### S5 Mô hình nền và thư viện ngoài
- paths: `thu-vien/src/ml/**`, `**/package.json`, `**/package-lock.json`, `**/pnpm-lock.yaml`, `**/pyproject.toml`, `**/requirements*.txt`, `**/Dockerfile`, `**/docker-compose*.yml`, `**/compose*.yaml`
- reached by: P1
- input: file mô hình, phiên bản thư viện
- invariants:
  - I10 Mô hình nền chỉ tải từ địa chỉ cùng origin với trang, không theo chuyển hướng (với `taiTep` mặc định), và mỗi file phải đúng số byte và SHA-256 ghi sẵn trong thư viện trước khi dùng hay lưu đệm. Enforced: `thu-vien/src/ml/mo-hinh-nen.ts` (`CAC_MO_HINH_NEN` đóng băng sâu, `duongDanGoc`, `taiQuaMang`, `dungTep`), test ở `thu-vien/tests/ml/mo-hinh-nen.test.ts`.
  - I11 File `.wasm` của TF.js chỉ lấy cùng origin với trang: đường dẫn truyền vào được phân giải bằng `URL` rồi so origin trước khi gọi `setWasmPaths`; không truyền thì TF.js lấy cạnh file script, không có CDN mặc định (đã đọc `tfjs-backend-wasm` 4.22.0). Enforced: `thu-vien/src/ml/backend.ts` (`laDuongDanCungMay`), test ở `thu-vien/tests/ml/backend.test.ts`.
- sinks: nạp mô hình, chạy script

## Global invariants
- G1 Không log ảnh, âm thanh, bảng số, tên lớp hay nội dung file. Enforced: `thu-vien/eslint.config.js` (cấm `console` trong `src/`), `thu-vien/src/chung/loi.ts` (câu báo và vị trí không nằm trong `message` hay JSON, `baoCaoLoi` bỏ mọi chữ).
