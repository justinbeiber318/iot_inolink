# Cấu trúc thư mục

Phần tài liệu (có `docs/RA-SOAT-NFR.md`, việc 4.4), `.claude/`, khung `thu-vien/` (việc 1.1), `chung/hlm/` (việc 1.4), `chung/doc-bang.ts`, `modules/du-doan/kiem-tra-bang.ts` và `index.ts` (việc 2B.2), `modules/du-doan/cay-quyet-dinh.ts`, `modules/du-doan/danh-gia.ts` (việc 2B.3), `ve-cay.ts` và `du-doan-moi.ts` (việc 2B.4), `module.ts` (việc 2B.5), `modules/chia-nhom/` chuẩn hóa, K-means, PCA, silhouette (việc 2E.1), `chia-nhom/du-lieu.ts` và `chung/doc-so.ts` (việc 2E.2, phần bảng số), `chia-nhom/chia.ts`, `nhom.ts` (việc 2E.3), `chia-nhom/module.ts` (việc 2E.4), `tests/du-lieu/doi-chieu-cay.json` và `tools/doi-chieu/` (việc 2B.1), `chung/luu-tru/` (việc 1.5), `web-test/` (việc 1.7), `ml/bo-phan-loai.ts` (việc 2C.3), `chung/anh.ts` và `chung/nhan-anh.ts` (việc 2D.1), `ml/dac-trung.ts` (việc 2D.2), `modules/nhin/du-lieu.ts`, `nhin-thu.ts` (việc 2D.3), `module.ts`, `luu-tam.ts` (việc 2D.4), `modules/nghe/tep-am.ts`, `cat-mau.ts`, `thu-am.ts` (việc 2F.1), `du-lieu.ts` (việc 2F.2), `ml/dac-trung-am.ts`, `modules/nghe/nghe-thu.ts` (việc 2F.3), `modules/nghe/module.ts`, `luu-tam.ts` (việc 2F.5) đã có thật. Phần còn lại là dự kiến, làm tới việc nào thì tạo file của việc đó. Gốc repo là npm workspaces (P22): `package.json` gốc khai `thu-vien` và `web-test`.

```
<gốc repo>/
├── CLAUDE.md                        tổng quan dự án, Claude tự đọc
├── .claude/
│   ├── rules/quy-tac.md             quy tắc bắt buộc, Claude tự đọc
│   └── skills/
│       ├── trien-khai/              quy trình làm việc, gọi bằng /trien-khai
│       └── review-code/             review trước khi ghi Xong, gọi bằng /review-code
├── docs/
│   ├── CAU-TRUC.md                  file này
│   ├── TIEN-DO.md                   làm tới đâu, nhật ký từng phiên
│   ├── KE-HOACH.md                  việc cần làm, chi tiết
│   ├── PHAN-CONG.xlsx               chia 43 việc cho 2 người, ước tính ngày công
│   ├── threat-model.md              mô hình mối đe dọa, review-code đọc khi soi bảo mật
│   ├── THU-MAY-THAT.md              cách đo máy thật và kết quả (4.3, P63)
│   ├── HUONG-DAN-THU-VIEN.md        cho người làm web thật: cài, server phát gì, gọi hàm nào, API backend (4.1, P67)
│   ├── QUYET-DINH.md                điều đã chốt, thắng BA khi khác nhau
│   ├── DAC-TA-NHIN-DOC.md           đặc tả Nhìn và Đọc làm lại (Q6)
│   └── ba/                          BA gốc tách theo mục, không sửa
│
├── package.json                     npm workspaces: dev (web-test), build (chỉ thu-vien), typecheck/lint/test/check (cả hai), e2e (Playwright)
├── .github/workflows/ci.yml         CI (P60): check + build, Playwright 4 trình duyệt, pytest backend với PostgreSQL 17
├── thu-vien/                        PHẦN CHÍNH: học máy, chạy trong trình duyệt
│   ├── package.json
│   ├── eslint.config.js             luật kiến trúc, có danh sách CAC_MODULE
│   ├── tsconfig.json                kiểm kiểu src và tests
│   ├── tsconfig.build.json          build src ra dist/ (không commit)
│   ├── vitest.config.ts
│   ├── src/
│   │   ├── index.ts                 cửa duy nhất để web thật import
│   │   ├── ml/                      NƠI DUY NHẤT import TensorFlow.js
│   │   │   ├── backend.ts           chọn WebGPU, WebGL, WASM, tự chuyển khi lỗi, đếm và dọn tensor
│   │   │   ├── mo-hinh-nen.ts       nạp, kiểm SHA-256 và lưu đệm YAMNet, MobileNet (P36)
│   │   │   ├── dac-trung-am.ts      mẫu 1 giây 16 kHz thành 1.024 số bằng YAMNet (trung bình các khung), mỗi mẫu một lần, tiền xử lý `tienXuLyAm` (P64)
│   │   │   ├── dac-trung.ts         ảnh thành 1.280 số bằng MobileNet, mỗi ảnh một lần, dùng chung Nhìn và Chia nhóm (P53); `rutCoNho` là vòng nhớ, Dừng, chuyển backend dùng chung với âm
│   │   │   └── bo-phan-loai.ts      bộ phân loại nhỏ dùng chung Đọc, Nhìn, Nghe: học, dự đoán, lưu, nạp, giải phóng (P49, P51)
│   │   ├── modules/                 mỗi chức năng một thư mục, cùng một khuôn
│   │   │   ├── tu-choi/             ban-co.ts, q-learning.ts, tri-nho.ts (bản đồ trí nhớ, bàn đã đổi), module.ts (khuôn, xuất nhập), index.ts
│   │   │   ├── du-doan/             kiem-tra-bang.ts (chọn cột, ô lỗi), cay-quyet-dinh.ts, danh-gia.ts (độ chính xác, bảng nhầm lẫn, độ quan trọng), ve-cay.ts (cây để vẽ), du-doan-moi.ts (kiểm dòng mới, dự đoán), module.ts (khuôn, xuất nhập), index.ts
│   │   │   ├── chia-nhom/           du-lieu.ts (bảng số), chuan-hoa.ts, k-means.ts, pca.ts, silhouette.ts,
│   │   │   │                        chia.ts (chia từng phần, gợi ý K, cả ảnh qua MobileNet), nhom.ts (tên nhóm, mẫu mới, ảnh mới), module.ts (khuôn, xuất nhập bảng và ảnh), index.ts
│   │   │   ├── nghe/                du-lieu.ts (lớp và mẫu, lớp nền, P62), tep-am.ts (nhận dạng file, đọc WAV), cat-mau.ts (về 16 kHz một kênh, cắt mẫu 1 giây, sóng âm), thu-am.ts (file và micro, nghe liên tục `moNgheLienTuc`, P61, P65), nghe-thu.ts (huấn luyện bằng YAMNet và bộ phân loại chung, nghe thử một mẫu và liên tục, P64, P65), module.ts (khuôn module, xuất/nhập kèm tiền xử lý, P66), luu-tam.ts (tự lưu mẫu, P66), index.ts
│   │   │   ├── nhin/                du-lieu.ts (lớp, ảnh, kiểm tra), nhin-thu.ts (huấn luyện, nhìn thử, vòng webcam), module.ts (khuôn, xuất nhập kèm tiền xử lý), luu-tam.ts (tự lưu ảnh vào kho trên máy), index.ts
│   │   │   └── doc/                 tach-tu.ts, tu-dien.ts, du-lieu.ts (lớp, câu, kiểm tra, nhập file), doc-thu.ts (huấn luyện, đọc thử, từ dựa vào), module.ts (khuôn, xuất nhập), index.ts
│   │   └── chung/
│   │       ├── khuon-module.ts      interface ModuleChucNang
│   │       ├── cau-hinh.ts          mọi con số mặc định
│   │       ├── loi.ts               mã lỗi và câu báo lỗi tiếng Việt
│   │       ├── chay-nen.ts          chia nhỏ việc, nhả luồng, điều tiết tiến độ, phiên huấn luyện dừng được (NFR-04, P39)
│   │       ├── kiem-tra-may.ts      kiểm tra cấu hình máy khi mở trang (NFR-05, P35)
│   │       ├── ngau-nhien.ts        bộ sinh số có hạt giống (mulberry32)
│   │       ├── luu-bai.ts           khách gọi API lưu bài qua server thật, không giữ khóa (P56)
│   │       ├── doc-so.ts            đọc ô thành số, số mơ hồ (P29), dùng chung Dự đoán và Chia nhóm
│   │       ├── doc-bang.ts          đọc .xlsx, .xls, .csv cho Dự đoán và Đọc (P20, P28, P29)
│   │       ├── anh.ts               ảnh: đọc định dạng, kích thước trong đầu file, cắt vuông, thu về 224×224 (thuần TS, P52)
│   │       ├── nhan-anh.ts          nhận ảnh tải lên và khung webcam bằng trình duyệt, dùng chung Nhìn và Chia nhóm (P52)
│   │       ├── hlm/                 ghi.ts (xuất), doc.ts (nhập, chống zip bomb), manifest.ts (Zod),
│   │       │                        ten-tep.ts, phien-ban.ts (chuyển bản cũ), muc-luc.ts (mục lục, CRC-32),
│   │       │                        bao-loi.ts, index.ts
│   │       └── luu-tru/             csdl.ts (lớp IndexedDB mỏng, P30), index.ts (moKho, KhoBai, ketThuc)
│   └── tests/                       đặt tên theo src, tên test có mã BR
│       ├── quy-tac-eslint.test.ts   kiểm luật trong eslint.config.js
│       └── du-lieu/                 file mẫu và kết quả từ scikit-learn
│
├── backend/                         Python, chỉ lưu và mở file .hlm (P47); .venv không commit
│   ├── app/
│   │   ├── main.py                  khởi động FastAPI, xử lý lỗi thống nhất
│   │   ├── api/                     du_an.py: các đường dẫn /v1/projects, loi.py
│   │   ├── kiem_tra_hlm.py          kiểm file .hlm trong bộ nhớ, cùng luật P10, P27 với thư viện
│   │   ├── luu_tru/                 __init__.py (interface KhoFile, KhoDuAn), file_dia.py, postgres.py (P14)
│   │   └── cau_hinh.py              đọc biến môi trường, giới hạn chung với thư viện
│   ├── tests/                       du_lieu/ (file .hlm do thư viện tạo), test_*.py
│   ├── requirements.txt, requirements-dev.txt, constraints.txt (khóa đủ gói), pyproject.toml, Dockerfile, .dockerignore
│   └── .env.example
│
├── web-test/                        trang test tạm, không chứa logic nghiệp vụ, không đưa lên bản thật, không có lệnh build
│   ├── package.json, tsconfig.json  tsconfig trỏ paths về thu-vien/src/index.ts
│   ├── index.html                   menu trái, 5 trang: kho bài, bảng và Dự đoán, file .hlm, module giả (kèm thử không đơ trang), Tự chơi
│   ├── src/kieu.css                 kiểu cho dễ nhìn (người dùng yêu cầu), không cầu kỳ
│   ├── src/tu-choi.ts               bàn cờ dạng lưới bấm được, biểu đồ điểm, chạy thử có hoạt ảnh
│   ├── src/doc.ts                   Đọc: thêm lớp và câu, nhập câu từ Excel/CSV, kiểm tra dữ liệu, huấn luyện, đọc thử, xuất nhập .hlm
│   ├── src/nghe.ts                  Nghe: bật micro, lớp và mẫu (lớp nền), ghi 1 giây hay 8 mẫu liền, tải file vào lớp, hình sóng, nghe lại, kiểm tra dữ liệu, huấn luyện có Dừng, nghe thử liên tục và theo file có ngưỡng, tự lưu mẫu, xuất và nhập .hlm (2F.1 đến 2F.5)
│   ├── src/main.ts                  nối nút với hàm của thư viện
│   ├── vi-du/                       code mẫu của docs/HUONG-DAN-THU-VIEN.md, kiểm kiểu và lint; tests/huong-dan.test.ts so với tài liệu (P67)
│   ├── src/giao-dien.ts             dựng phần tử, chữ qua textContent/createTextNode, thuộc tính qua setAttribute (I4)
│   ├── src/module-gia.ts            module giả chạy trọn vòng, bỏ khi có module thật
│   ├── src/do-may.ts                mục Đo máy (4.3, P63): mỗi chức năng một lần, thời gian và khung đứng lâu nhất
│   ├── eslint.config.js             cấm innerHTML, chỉ import thư viện qua cửa chung (P1)
│   ├── vite.config.ts               dùng thẳng thu-vien/src qua alias, cổng 5173, phát public-models/ ở /mo-hinh-nen/ (P53),
│   │                                file .wasm của TF.js ở /tfjs-wasm/ (P60), proxy /api/luu-bai tới backend gắn khóa API
│   │                                phía Node (P56), cấu hình Vitest
│   ├── tests/quy-tac-eslint.test.ts kiểm luật I4, P1
│   ├── playwright.config.ts         4 trình duyệt (chrome, edge, firefox, webkit), Vite riêng ở cổng 5199 (P60)
│   └── e2e/                         test bấm trang trên trình duyệt thật; chung.ts tự chặn console.error, request ra ngoài
├── public-models/                   YAMNet, MobileNet do server mình phát (README: nguồn, giấy phép, mã băm)
├── may-chu/                         cụm máy chủ (P57): docker-compose.yml, nginx/templates/default.conf.template,
│                                    .env.example, tao-chung-chi-thu.sh, kiem-tra-cum.sh, web-mau/; .env và chung-chi/ không commit
│   ├── mobilenet-v2-1.0-224/        model.json + 3 file .bin (Git LFS)
│   └── yamnet-v1/                   model.json + 4 file .bin (Git LFS)
└── tools/doi-chieu/                 script Python so với scikit-learn (cay_quyet_dinh.py, chia_nhom.py), requirements.txt, .venv không commit
```

## Code mới đặt ở đâu

| Đang viết | Đặt ở |
| --- | --- |
| Có gọi `tf.` | `thu-vien/src/ml/` |
| Thuật toán của một chức năng | `thu-vien/src/modules/<chức năng>/` |
| Từ hai chức năng trở lên cùng cần | `thu-vien/src/chung/` |
| Con số có thể đổi | `thu-vien/src/chung/cau-hinh.ts` |
| Nút bấm, vẽ hình để thử | `web-test/` |
| Lưu bài lên server | `backend/` |

## Skill security-audit (đã bỏ để đỡ tốn token)

Bỏ ngày 22/12/2026 (P31). Khi làm việc 4.5 thì cài lại: chép nguyên thư mục `skills/security-audit` từ https://github.com/cloudflare/security-audit-skill (bản đã đối chiếu: ff8913c, MIT) vào `.claude/skills/`, dùng xong có thể bỏ lại.

## Quy ước

- File và thư mục TypeScript: chữ thường, không dấu, nối bằng `-`. Python: nối bằng `_`.
- Mỗi module chỉ mở ra ngoài qua `index.ts` của nó.
- Tên file cấu hình công cụ (`eslint.config.js`, `tsconfig.build.json`, `vitest.config.ts`, `vite.config.ts`) và đuôi `.test.ts` theo công cụ.
- Import trong `thu-vien/src/` ghi đuôi `.js` để bản build chạy được như ES module.
- Thêm chức năng mới thì thêm tên vào cả `CAC_MODULE` trong `thu-vien/eslint.config.js` và `CAC_CHUC_NANG` trong `src/chung/khuon-module.ts`, nếu không luật "module không import module khác" sẽ không áp cho nó.
- Chỉ tạo file khi làm tới việc cần nó, không dựng sẵn hàng loạt file rỗng.
- File mô hình lớn không commit thẳng vào git. Dùng Git LFS hoặc script tải.
