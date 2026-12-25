# Hướng dẫn dùng thư viện Huấn luyện máy

Dành cho nhóm làm web thật. Tài liệu này nói cách cài thư viện, server phải phát những gì, gọi hàm nào theo thứ tự nào, và API lưu bài của backend. Giao diện là việc của web thật: thư viện chỉ trả dữ liệu để vẽ, không tự vẽ.

Mọi khối code dưới đây là file thật trong `web-test/vi-du/`, được kiểm kiểu, lint và so từng ký tự với tài liệu này mỗi lần chạy `npm run check`. Code chạy được đầy đủ thì xem trang test `web-test/src/`.

## 1. Thư viện chạy ở đâu

```
Trình duyệt của học sinh
  Web thật ──import──▶ @huan-luyen-may/thu-vien ──▶ TensorFlow.js ──▶ GPU (WebGPU, WebGL) hoặc CPU (WASM)
     │                        │ tự lưu bài: IndexedDB của trình duyệt
     │                        │ tải mô hình nền, file .wasm: cùng server với trang
     ▼
Server của web thật (Nginx) ──gắn khóa API──▶ Backend Python ──▶ file .hlm trên đĩa, PostgreSQL
```

- Học máy chạy hết trên máy học sinh. Backend chỉ lưu, trả, ghi đè, xóa file `.hlm`.
- Ảnh, tiếng, bảng số, tên lớp không rời máy, trừ khi học sinh chọn "Kèm dữ liệu mẫu" lúc xuất file (mặc định tắt).
- Thư viện không tải gì từ trang ngoài. Mô hình nền và file `.wasm` phải nằm trên server của web thật.

## 2. Cài đặt

Thư viện chưa đưa lên npm. Đóng gói từ repo này (cần Node 22.13 trở lên, chạy `npm install` ở gốc repo trước):

```
npm run build
npm pack -w thu-vien
```

Lệnh tạo file `huan-luyen-may-thu-vien-0.1.0.tgz`. Ở dự án web thật:

```
npm install ./huan-luyen-may-thu-vien-0.1.0.tgz
```

- Gói là ES module có sẵn kiểu TypeScript (`dist/index.d.ts`). Import từ một chỗ duy nhất: `@huan-luyen-may/thu-vien`.
- Cần một công cụ đóng gói hiểu ES module, ví dụ Vite hay webpack 5. Thư viện không dùng React hay framework nào, nên dùng được với mọi framework.
- Thư viện kéo theo TensorFlow.js nên bản build lớn (thử với Vite 7: khoảng 1,4 MB JS, nén gzip còn 356 KB). Nên nạp trang học máy bằng `import()` động để trang chủ không phải tải phần này.
- `npm install` kéo theo TensorFlow.js 4.22.0, fflate, Zod và SheetJS. SheetJS cài từ `cdn.sheetjs.com`, nên máy cài phải vào được trang đó.
- Trang phải chạy trên HTTPS (hoặc `localhost`): không có HTTPS thì trình duyệt không cho dùng micro, camera, và thư viện không kiểm được mã băm mô hình nền.

## 3. Server phải phát ba thứ

Bản mẫu Nginx làm đủ ba việc này: `may-chu/nginx/templates/default.conf.template`.

| Đường dẫn | Phát gì | Lấy ở đâu |
| --- | --- | --- |
| `/tfjs-wasm/` | 3 file `tfjs-backend-wasm.wasm`, `tfjs-backend-wasm-simd.wasm`, `tfjs-backend-wasm-threaded-simd.wasm`, kiểu `application/wasm` | `node_modules/@tensorflow/tfjs-backend-wasm/dist/`. Chép vào bản build. Máy không có GPU chạy bằng các file này |
| `/mo-hinh-nen/` | Thư mục `mobilenet-v2-1.0-224/` (Nhìn, Chia nhóm ảnh) và `yamnet-v1/` (Nghe) | `public-models/` của repo. Chỉ phát file `.json` và `.bin`, không liệt kê thư mục |
| `/api/luu-bai/` | Chuyển tiếp tới backend, **gắn khóa API ở server** | Xem mục 10. Trình duyệt không bao giờ giữ khóa API |

Đổi đường dẫn thì báo cho thư viện bằng `caiDatMoHinhNen({ duongDanGoc })`, `kiemTraCauHinhMay({ duongDanWasm })` và `taoKhachLuuBai({ duongDanGoc })`. Mọi đường dẫn phải cùng gốc với trang, khác gốc thì thư viện từ chối.

## 4. Khởi động

```ts
// vi-du/khoi-dong.ts: gọi một lần khi mở trang.
import { caiDatMoHinhNen, kiemTraCauHinhMay, napMoHinhNen } from '@huan-luyen-may/thu-vien';

export async function khoiDong(): Promise<boolean> {
  // Chỉ cần khi không phát mô hình nền ở /mo-hinh-nen/ (mặc định).
  caiDatMoHinhNen({ duongDanGoc: '/mo-hinh-nen/' });

  // Thử WebGPU → WebGL → WASM bằng một phép tính thật. Không bao giờ ném lỗi.
  const may = await kiemTraCauHinhMay({ duongDanWasm: '/tfjs-wasm/' });
  if (!may.duDieuKien) {
    for (const l of may.loi) console.warn(l.ma, l.thongBao);
    return false;
  }
  // may.khaNang.camera / micro / tuLuu: ẩn nút không dùng được. may.canhBao: nhắc học sinh.
  return true;
}

/** Gọi khi học sinh mở Nhìn hay Chia nhóm ảnh (MobileNet), hoặc Nghe (YAMNet): tải sớm, có thanh tiến độ. */
export async function taiTruocMoHinhNen(chucNang: 'nhin' | 'nghe', dung: AbortSignal): Promise<void> {
  const ma = chucNang === 'nhin' ? 'mobilenet-v2-1.0-224' : 'yamnet-v1';
  const ket = await napMoHinhNen(ma, {
    tinHieuDung: dung,
    khiCoTienTrien: (p) => console.log(`${p.buoc}/${p.tongBuoc} ${p.moTa}`),
  });
  console.log(ket.tuBoDem ? 'Lấy từ bộ đệm trên máy' : `Đã tải ${ket.soByte} byte`);
}
```

- `kiemTraCauHinhMay` cho biết máy dùng GPU hay không (`khaNang.gpu`), có camera, micro, tự lưu được không. Máy không có GPU vẫn chạy, chỉ chậm hơn.
- Mô hình nền khoảng 9 MB (MobileNet) và 16 MB (YAMNet), tải một lần rồi lưu đệm trên máy. Gọi `napMoHinhNen` sớm để học sinh thấy thanh tiến độ, không phải chờ lúc huấn luyện.

## 5. Quy ước chung

**Lỗi.** Thư viện chỉ ném `LoiHuanLuyenMay`, gồm `ma` (ví dụ `BR-N03`, tra trong `docs/ba/` và `docs/QUYET-DINH.md`), `thongBao` (câu tiếng Việt để hiện cho học sinh) và `viTri` (lớp, cột, dòng, mẫu nào). Hai mã đặc biệt: `DA-DUNG` là học sinh bấm Dừng, `NOI-BO` là lỗi lạ.

```ts
// vi-du/loi.ts: mọi lỗi của thư viện có mã và câu tiếng Việt cho học sinh.
import { baoCaoLoi, LoiHuanLuyenMay } from '@huan-luyen-may/thu-vien';

export function hienLoi(loi: unknown, o: HTMLElement): void {
  if (loi instanceof LoiHuanLuyenMay) {
    if (loi.ma === 'DA-DUNG') return; // học sinh bấm Dừng: không phải lỗi
    o.textContent = loi.thongBao; // ví dụ "Lớp Vỗ tay còn thiếu 3 mẫu"; viTri cho biết lớp, dòng, mẫu nào
  } else {
    o.textContent = 'Có lỗi lạ, hãy thử lại.';
  }
  // Gửi về hệ thống theo dõi lỗi: chỉ gửi baoCaoLoi(...), không bao giờ gửi loi.message.
  console.error(baoCaoLoi(loi));
}
```

**Kiểm tra trước, báo một lượt.** `kiemTraDuLieu` của mỗi module không ném lỗi mà trả mọi lỗi cùng lúc, để giao diện hiện hết một lần. `huanLuyen` vẫn tự kiểm lại.

**Dừng được, không đơ trang.** Việc nặng nhận `AbortSignal` (thường tên là `tinHieuDung`) và hàm báo tiến độ. Bấm Dừng thì lời hứa bị từ chối bằng `DA-DUNG` và mô hình cũ giữ nguyên. Thư viện tự chia nhỏ việc trên luồng chính để trang ít đứng, không cần Web Worker. Trên máy dev vẫn đo được lúc đứng quá 200 ms ở Đọc, Nhìn (P63); kết quả máy yếu chờ việc 4.3.

**Dữ liệu không bị sửa tại chỗ.** Các hàm như `themLop`, `themAnh`, `xoaMauAm` trả bản mới. Giữ bản mới nhất trong state của web thật.

**Giải phóng mô hình.** Mô hình Đọc, Nhìn, Nghe giữ tensor trong bộ nhớ GPU. Không dùng nữa (học lại, nhập file khác, Kết thúc) thì gọi `giaiPhong` của module, hoặc dùng `taoPhienHuanLuyen` để nó tự lo (mục 6). Dừng nhìn thử, nghe thử liên tục trước khi giải phóng.

**Chữ của học sinh chỉ hiện bằng `textContent`.** Tên lớp, tên cột, tên file có thể đến từ file lạ. Không đưa vào `innerHTML`.

**Ngẫu nhiên có hạt giống.** Mỗi bài có một `hatGiong` (`taoHatGiong()`), lưu cùng bài, để học lại ra cùng kết quả.

## 6. Một vòng học

Mỗi chức năng có một module cùng khuôn: `kiemTraDuLieu`, `huanLuyen`, `duDoan`, `dongGoiMoHinh`, `moGoiMoHinh`, `giaiPhong`. `taoPhienHuanLuyen` bọc module để lo phần khó: bấm Học hai lần, bấm Dừng, giải phóng mô hình cũ, Kết thúc giữa chừng.

```ts
// vi-du/huan-luyen.ts: một vòng học cho mọi chức năng, dùng phiên huấn luyện.
import { moduleDoc, taoHatGiong, taoPhienHuanLuyen, type DuLieuDoc } from '@huan-luyen-may/thu-vien';

const phien = taoPhienHuanLuyen(moduleDoc, {
  khiDoiTrangThai: (t) => console.log('Trạng thái:', t), // 'nghi' | 'dang-chay' | 'dang-dung'
});
const hatGiong = taoHatGiong(); // lưu cùng bài để học lại ra cùng kết quả

export async function hoc(duLieu: DuLieuDoc): Promise<void> {
  const kiem = moduleDoc.kiemTraDuLieu({ duLieu, hatGiong });
  if (!kiem.hopLe) {
    for (const l of kiem.loi) console.log(l.ma, l.thongBao); // hiện cùng lúc mọi lỗi
    return;
  }
  // Học xong thì mô hình mới thay mô hình cũ; bấm Dừng hay lỗi thì giữ mô hình cũ.
  await phien.huanLuyen({ duLieu, hatGiong }, (p) => console.log(`${p.buoc}/${p.tongBuoc}`, p.moTa, p.soLieu));
}

export const bamDung = (): void => phien.dung();

export async function thu(cau: string): Promise<void> {
  const moHinh = phien.moHinh();
  if (moHinh === undefined) return;
  const kq = await moduleDoc.duDoan(moHinh, cau);
  console.log(kq);
}

/** Kết thúc bài: dừng việc đang chạy, giải phóng mô hình (tensor) ngay. */
export const ketThucHoc = (): Promise<void> => phien.dong();
```

| Chức năng | Module | Dữ liệu học | Mẫu đưa vào `duDoan` | Kết quả |
| --- | --- | --- | --- | --- |
| Tự chơi | `moduleTuChoi` | `DuLieuTuChoi` (bàn cờ, luật thưởng phạt, tham số) | `BanCo` | `KetQuaTuChoi`: đường đi từng ô, cảnh báo bàn đã đổi |
| Dự đoán | `moduleDuDoan` | `DuLieuDuDoan` (bảng, cột vào, cột đoán) | một dòng giá trị | `KetQuaDuDoanMoi`: lớp, xác suất, nhánh đã đi |
| Đọc | `moduleDoc` | `DuLieuModuleDoc` (lớp và câu) | `string` | `KetQuaDocThu`: % từng lớp |
| Nhìn | `moduleNhin` | `DuLieuModuleNhin` (lớp và ảnh 224×224) | `AnhVuong` | `KetQuaNhinThu`: % từng lớp, có vượt ngưỡng không |
| Nghe | `moduleNghe` | `DuLieuModuleNghe` (lớp và mẫu 1 giây) | `DoanAm` | `KetQuaNgheThu`: % từng lớp, có vượt ngưỡng không |
| Chia nhóm | `moduleChiaNhom` | `DuLieuModuleChiaNhom` (bảng số hoặc ảnh, số nhóm) | một dòng số hoặc một ảnh | `KetQuaXepMau`: nhóm gần nhất |

Ngoài khuôn chung, mỗi chức năng có thêm hàm riêng để dựng dữ liệu và lấy dữ liệu vẽ (mục 7). Danh sách đủ ở `thu-vien/src/index.ts`; mỗi hàm có chú thích tiếng Việt trong file `.d.ts`.

## 7. Từng chức năng

### Tự chơi

```ts
// vi-du/tu-choi.ts: dựng bàn cờ, học, xem xe chạy thử từng bước.
import { datO, luatMacDinh, moduleTuChoi, taoBanCo, taoHatGiong, thamSoMacDinh, type MoHinhTuChoi } from '@huan-luyen-may/thu-vien';

export async function hocTuChoi(dung: AbortSignal): Promise<MoHinhTuChoi | undefined> {
  let ban = taoBanCo(6, 6); // o[hang][cot]: 'trong' | 'vat-can' | 'xe' | 'dich'
  ban = datO(ban, { hang: 0, cot: 0 }, 'xe');
  ban = datO(ban, { hang: 5, cot: 5 }, 'dich');
  ban = datO(ban, { hang: 2, cot: 2 }, 'vat-can');
  const duLieu = { ban, luat: luatMacDinh(), thamSo: thamSoMacDinh(ban, taoHatGiong()) };

  const kiem = moduleTuChoi.kiemTraDuLieu(duLieu);
  if (!kiem.hopLe) return undefined; // ví dụ thiếu xe, thiếu đích, không có đường tới đích

  const moHinh = await moduleTuChoi.huanLuyen(duLieu, (p) => console.log(p.moTa), dung);
  // Chạy thử (epsilon 0): trả cả đường đi để giao diện vẽ hoạt ảnh từng ô.
  const { luot, canhBao } = await moduleTuChoi.duDoan(moHinh, ban);
  for (const o of luot.duong) console.log(o.hang, o.cot);
  console.log(luot.ketThuc, luot.tongDiem, canhBao?.thongBao); // canhBao: bàn đã đổi so với lúc học
  return moHinh;
}
```

Dữ liệu vẽ thêm: `banDoTriNho(ban, bangQ)` cho điểm từng ô và hướng xe sẽ đi, `soSanhBan` cho các ô đã đổi so với lúc học.

### Dự đoán

```ts
// vi-du/du-doan.ts: bảng số liệu → cây quyết định → đoán ngày mới.
import { cayDeVe, docBang, moduleDuDoan, phanTichCot, taoHatGiong } from '@huan-luyen-may/thu-vien';

export async function hocDuDoan(tep: File, dung: AbortSignal): Promise<void> {
  // .xlsx, .xls, .csv. Lỗi có mã kèm dòng, cột.
  const bang = await docBang(new Uint8Array(await tep.arrayBuffer()), tep.name);
  console.log(phanTichCot(bang)); // kiểu từng cột, để giao diện cho chọn cột

  const duLieu = { bang, chon: { cotVao: ['Nhiệt độ', 'Mây'], cotDoan: 'Mưa' }, hatGiong: taoHatGiong() };
  const kiem = moduleDuDoan.kiemTraDuLieu(duLieu);
  if (!kiem.hopLe) return;

  const moHinh = await moduleDuDoan.huanLuyen(duLieu, () => undefined, dung);
  console.log(cayDeVe(moHinh.cay)); // các nút để vẽ cây
  console.log(moHinh.danhGia.doChinhXac, moHinh.danhGia.maTranNham); // trên 20% dòng để kiểm tra

  // Một dòng mới theo thứ tự cotVao.
  const { ketQua, duDoan } = await moduleDuDoan.duDoan(moHinh, [31, 'Nhiều']);
  if (duDoan !== null) console.log(duDoan.lop, duDoan.xacSuat, duDoan.duongDi);
  else console.log(ketQua.loi);
}
```

Dữ liệu vẽ thêm: `doQuanTrongCot(cay)` cho mức quan trọng từng cột.

### Đọc

```ts
// vi-du/doc.ts: lớp và câu → học → đọc câu mới.
import { docThu, giaiPhongMoHinhDoc, huanLuyenDoc, taoHatGiong, themCau, themLop, type DuLieuDoc } from '@huan-luyen-may/thu-vien';

export async function hocDoc(dung: AbortSignal): Promise<void> {
  // Dữ liệu không bao giờ bị sửa tại chỗ: mỗi hàm trả bản mới, ném lỗi có mã khi sai (tên trùng…).
  let d: DuLieuDoc = [];
  d = themLop(d, 'Khen');
  d = themLop(d, 'Chê');
  d = themCau(d, 0, 'Món này ngon quá');
  d = themCau(d, 1, 'Dở tệ, không ăn lại');
  // … mỗi lớp cần đủ số câu tối thiểu.

  const moHinh = await huanLuyenDoc(d, { hatGiong: taoHatGiong(), tinHieuDung: dung });
  try {
    const kq = await docThu(moHinh, 'Ngon lắm');
    console.log(kq);
  } finally {
    giaiPhongMoHinhDoc(moHinh); // khi không dùng nữa
  }
}
```

Nhập câu từ bảng Excel: `goiYCotCauLop(bang)` rồi `nhapTuBang(duLieu, bang, chon)`.

### Nhìn

```ts
// vi-du/nhin.ts: ảnh tải lên hay webcam → học → nhìn thử liên tục.
import {
  batDauNhinThu,
  huanLuyenNhin,
  nhanKhungHinh,
  nhanNhieuTepAnh,
  taoHatGiong,
  themAnh,
  themLopAnh,
  type DuLieuNhin,
  type NhinThuLienTuc,
} from '@huan-luyen-may/thu-vien';

export async function hocNhin(tepMeo: File[], tepCho: File[], dung: AbortSignal): Promise<DuLieuNhin> {
  let d: DuLieuNhin = themLopAnh(themLopAnh([], 'Mèo'), 'Chó');
  // Ảnh được thu về 224×224 ngay lúc nhận. File hỏng thì nằm trong loi, các file khác vẫn nhận.
  const meo = await nhanNhieuTepAnh(tepMeo, { tinHieuDung: dung });
  const cho = await nhanNhieuTepAnh(tepCho, { tinHieuDung: dung });
  d = themAnh(d, 0, meo.anh.map((a) => a.anh));
  d = themAnh(d, 1, cho.anh.map((a) => a.anh));
  return d;
}

export async function nhinThuWebcam(d: DuLieuNhin, video: HTMLVideoElement, dung: AbortSignal): Promise<NhinThuLienTuc> {
  // MobileNet chạy mỗi ảnh một lần; học lại chỉ chạy ảnh mới.
  const moHinh = await huanLuyenNhin(d, { hatGiong: taoHatGiong(), tinHieuDung: dung });
  return batDauNhinThu(moHinh, {
    layKhung: () => nhanKhungHinh(video),
    nguongTinCay: 0.8,
    khiCoKetQua: (kq) => console.log(kq.tenLopDungDau, kq.phanTram, kq.vuotNguong),
    khiLoi: (loi) => console.warn(loi.ma, loi.thongBao),
  }); // gọi .dung() trước khi giải phóng mô hình
}
```

Chụp từ webcam: web thật tự mở camera (`getUserMedia`) rồi gọi `nhanKhungHinh(video)`; từ chối quyền thì `loiCamera(loi)` cho câu báo. Nhìn thử một ảnh: `nhinThu(moHinh, anh, nguong)`.

### Nghe

```ts
// vi-du/nghe.ts: ghi mẫu 1 giây từ micro → học → nghe thử liên tục.
import {
  batDauNgheThu,
  ghiMauAm,
  huanLuyenNghe,
  loiMicro,
  taoDuLieuNghe,
  taoHatGiong,
  themLopAm,
  themMauAm,
  type DuLieuNghe,
  type NgheThuLienTuc,
} from '@huan-luyen-may/thu-vien';

/** Web thật tự xin quyền micro; thư viện không mở micro. */
export async function batMicro(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (loi) {
    throw loiMicro(loi); // câu chỉ cách cấp lại quyền và nhắc tải file thay micro
  }
}

export async function ghiVaoLop(d: DuLieuNghe, luong: MediaStream, tenLop: string, dung: AbortSignal): Promise<DuLieuNghe> {
  if (!d.some((l) => l.ten === tenLop)) d = themLopAm(d, tenLop);
  const mau = await ghiMauAm(luong, { tinHieuDung: dung, khiTienTrien: (t) => console.log(t) }); // 16 kHz, 1 giây
  return themMauAm(d, d.findIndex((l) => l.ten === tenLop), [mau]);
}

export async function ngheThu(d: DuLieuNghe, luong: MediaStream, dung: AbortSignal): Promise<NgheThuLienTuc> {
  const moHinh = await huanLuyenNghe(d, { hatGiong: taoHatGiong(), tinHieuDung: dung });
  return batDauNgheThu(moHinh, luong, {
    nguongTinCay: 0.8,
    khiCoKetQua: (kq) => console.log(kq.vuotNguong ? kq.tenLopDungDau : 'Máy chưa chắc chắn', kq.phanTram),
    khiLoi: (loi) => console.warn(loi.ma, loi.thongBao), // ví dụ micro không gửi tiếng (UC-N2)
  });
}

export const baiMoi = (): DuLieuNghe => taoDuLieuNghe(); // luôn có lớp "Tiếng ồn nền"
```

Tải file âm thanh thay micro: `nhanNhieuTepAm(danhSachFile)` cắt mỗi file thành các mẫu 1 giây (WAV, MP3, M4A, OGG, FLAC, WebM). Vẽ sóng âm: `songAm(mau.diem, soCot)`.

### Chia nhóm

```ts
// vi-du/chia-nhom.ts: bảng số → K-means → tâm từng vòng để vẽ hoạt ảnh, xếp mẫu mới.
import { docBang, moduleChiaNhom, taoHatGiong } from '@huan-luyen-may/thu-vien';

export async function chiaNhomBang(tep: File, dung: AbortSignal): Promise<void> {
  const bang = await docBang(new Uint8Array(await tep.arrayBuffer()), tep.name);
  const chon = { cot: ['Chiều cao', 'Cân nặng'] };

  const duLieu = { bang, chon, k: 3, hatGiong: taoHatGiong() };
  const kiem = moduleChiaNhom.kiemTraDuLieu(duLieu);
  if (!kiem.hopLe) return;

  const ket = await moduleChiaNhom.huanLuyen(duLieu, () => undefined, dung);
  console.log(ket.nhan, ket.cacVong, ket.toaDo); // nhóm từng dòng, tâm từng vòng, tọa độ 2D (PCA) để vẽ
  const { xep } = await moduleChiaNhom.duDoan(ket, [160, 50]);
  console.log(xep);
}
```

Chia nhóm ảnh: truyền `{ loai: 'anh', anh, k, hatGiong }` với ảnh nhận bằng `nhanNhieuTepAnh`. Gợi ý số nhóm: `goiYK` (bảng) và `goiYKAnh` (ảnh).

## 8. Xuất, nhập file .hlm

Một định dạng cho xuất về máy, nhập vào và lưu lên máy chủ. File là zip gồm `manifest.json`, `model/` (trọng số và thông số tiền xử lý) và `samples/` (chỉ khi học sinh chọn "Kèm dữ liệu mẫu").

```ts
// vi-du/xuat-nhap.ts: xuất và nhập file .hlm, giống nhau cho mọi chức năng.
import { docFileHlm, moduleNhin, taoFileHlm, type MoHinhNhin } from '@huan-luyen-may/thu-vien';

export async function xuat(moHinh: MoHinhNhin): Promise<Blob> {
  const goi = await moduleNhin.dongGoiMoHinh(moHinh); // kèm thông số tiền xử lý, không kèm ảnh
  const file = await taoFileHlm({ chucNang: 'nhin', goi });
  return new Blob([file as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' });
}

/** File chọn từ máy hay tải về từ máy chủ đều không đáng tin: luôn mở bằng docFileHlm. */
export async function nhap(tep: File): Promise<MoHinhNhin> {
  const duLieu = new Uint8Array(await tep.arrayBuffer());
  // Có chucNang thì file của chức năng khác bị từ chối (BR-X07).
  const ket = await docFileHlm(duLieu, { chucNang: 'nhin' });
  return moduleNhin.moGoiMoHinh(ket.goi); // lỗi có mã: BR-X01, BR-X02, BR-X06…
}
```

- Nhập kiểm theo thứ tự: dung lượng nén (tối đa 50 MB), giải nén có đếm byte thật, tên file bên trong, manifest, phiên bản, chức năng, mô hình nền, nội dung `model/`. Đạt hết mới trả mô hình; web thật chỉ thay mô hình đang mở khi đã có mô hình mới.
- Kèm mẫu: truyền `mau` và `kemDuLieuMau: true` cho `taoFileHlm`. Luôn để học sinh tự chọn, mặc định tắt.

## 9. Tự lưu trên máy, Tiếp tục, Kết thúc

`moKho` mở kho bài trong IndexedDB. Tải lại trang giữa chừng không mất bài: Nhìn và Nghe có sẵn bộ tự lưu (`taoBoTuLuuNhin`, `taoBoTuLuuNghe`); các chức năng khác ghi bằng `kho.ghi(khoa, giaTri)` và đọc bằng `kho.doc(khoa)`.

```ts
// vi-du/kho-bai.ts: tự lưu bài trên máy, hỏi Tiếp tục hay Bắt đầu mới, Kết thúc.
import { moKho, taoBoTuLuuNhin, type BoTuLuuNhin, type DuLieuNhin, type KhoBai } from '@huan-luyen-may/thu-vien';

export interface BaiNhin {
  readonly kho: KhoBai;
  /** Tạo một lần cho mỗi bài rồi dùng lại: bộ nhớ ảnh nào đã ghi để lần sau chỉ ghi ảnh mới. */
  readonly boLuu: BoTuLuuNhin;
  readonly duLieu: DuLieuNhin;
}

export async function moBaiNhin(hoiTiepTuc: (suDungLuc: Date) => boolean): Promise<BaiNhin> {
  // Vùng mặc định là máy dùng chung (bài cũ tự xóa sau 4 giờ). Có tài khoản thì truyền vùng riêng.
  const kho = await moKho();
  const tt = kho.tinhTrang();
  const boLuu = taoBoTuLuuNhin(kho);
  if (tt.loai === 'co-bai-cu' && tt.chucNang === 'nhin' && hoiTiepTuc(tt.suDungLuc)) {
    await kho.tiepTuc();
    const { duLieu, soAnhHong } = await boLuu.khoiPhuc();
    if (soAnhHong > 0) console.warn(`${soAnhHong} ảnh không lấy lại được`);
    return { kho, boLuu, duLieu };
  }
  await kho.batDauMoi('nhin'); // xóa bài cũ (nếu có)
  return { kho, boLuu, duLieu: [] };
}

/** Gọi sau mỗi lần học sinh thêm, xóa ảnh hay lớp. Gọi dồn dập thì chỉ ghi bản mới nhất. */
export function tuLuu(bai: BaiNhin, duLieu: DuLieuNhin): void {
  bai.boLuu.luu(duLieu).catch((loi: unknown) => console.warn('Chưa lưu được', loi)); // NFR-06: máy hết chỗ
}

/** Nút Kết thúc. */
export async function ketThuc(kho: KhoBai, hoiThoatKhongLuu: () => boolean): Promise<void> {
  const canhBao = await kho.kiemTraTruocKhiKetThuc(); // 'khong' | 'chua-luu' | 'chua-xuat-mau'
  if (canhBao === 'chua-luu' && !hoiThoatKhongLuu()) return;
  await kho.ketThuc(); // xóa mẫu, bản nháp, object URL đã ghi nhớ
}
```

- Một máy một bài đang mở. Bắt đầu bài mới thì bài cũ bị xóa.
- Vùng mặc định là máy dùng chung trong phòng tin: bài cũ tự xóa sau 4 giờ. Có tài khoản thì mở vùng riêng của học sinh, ví dụ `moKho('tk-' + maHocSinh)`.
- `kho.ketThuc()` xóa sạch mẫu, bản nháp và object URL đã ghi nhớ (`kho.ghiNhoObjectUrl(url)` sau khi tạo link tải file). Mô hình trong bộ nhớ thì web thật giải phóng (mục 5).
- Trình duyệt không cho lưu (chế độ ẩn danh) thì `moKho` ném `NFR-06`. Bài vẫn làm được, chỉ không tự lưu.

## 10. Lưu bài lên máy chủ

### Gọi từ trình duyệt

```ts
// vi-du/luu-may-chu.ts: lưu bài lên máy chủ qua đường dẫn cùng gốc (Nginx gắn khóa API).
import { docFileHlm, taoKhachLuuBai } from '@huan-luyen-may/thu-vien';

const khach = taoKhachLuuBai({ duongDanGoc: '/api/luu-bai/v1' });

export async function luuLenMayChu(file: Uint8Array, maCu?: string): Promise<string> {
  const bai = maCu === undefined ? await khach.luuMoi(file) : await khach.ghiDe(maCu, file);
  return bai.ma; // web thật lưu mã này cùng tài khoản học sinh
}

export async function moTuMayChu(ma: string): Promise<void> {
  const file = await khach.mo(ma);
  const ket = await docFileHlm(file, { chucNang: 'nhin' }); // vẫn phải kiểm như file lạ
  console.log(ket.manifest.feature, ket.manifest.classes);
}

export const xoaTrenMayChu = (ma: string): Promise<void> => khach.xoa(ma);
```

File tải về từ máy chủ vẫn phải mở bằng `docFileHlm`, như file chọn từ máy.

### API của backend (cho người làm server)

Backend không có đường dẫn liệt kê bài: ai có mã bài và khóa API mới mở được. Web thật tự lưu mã bài cùng tài khoản học sinh.

| Cách gọi | Đường dẫn | Thân yêu cầu | Trả về |
| --- | --- | --- | --- |
| `POST` | `/v1/projects` | file `.hlm` | `201` `{ "id", "feature", "formatVersion" }` |
| `PUT` | `/v1/projects/{id}` | file `.hlm` mới, cùng chức năng | `200` `{ "id", "feature", "formatVersion" }` |
| `GET` | `/v1/projects/{id}/file` | | `200` file `.hlm` |
| `DELETE` | `/v1/projects/{id}` | | `204`, xóa cả file trên đĩa |

- Mọi yêu cầu cần tiêu đề `X-API-Key`. Server thật gắn khóa này khi chuyển tiếp (`proxy_set_header X-API-Key`), không để lộ ra trình duyệt.
- `id` là 32 ký tự `A-Z a-z 0-9 _ -` do server sinh.
- Backend kiểm lại dung lượng (tối đa 50 MB) và cấu trúc zip, không giải nén ra đĩa.
- Lỗi trả JSON `{ "ma", "thongBao" }`:

| Mã HTTP | `ma` | Khi nào |
| --- | --- | --- |
| 401 | `UC-S1` | Thiếu hoặc sai khóa API |
| 404 | `UC-S1` | Không có bài này |
| 409 | `UC-S1` | Ghi đè bằng file của chức năng khác |
| 413 | `BR-X05` | File quá 50 MB |
| 422 | mã `BR-X…` | File không phải `.hlm` hợp lệ |
| 507 | `UC-S1` | Máy chủ hết chỗ lưu |
| 500 | `NOI-BO` | Lỗi khác |

- Chạy backend: biến môi trường `HLM_API_KEY` (ít nhất 32 ký tự), `HLM_DATABASE_URL` (PostgreSQL), `HLM_THU_MUC_FILE`. Cả cụm PostgreSQL, backend, Nginx HTTPS chạy bằng Docker: `may-chu/docker-compose.yml`, cách chạy ở `CLAUDE.md`.

## 11. Giới hạn

Các con số nằm trong `CAU_HINH` (export từ thư viện), web thật đọc từ đó để hiện cho học sinh, không chép tay.

| Giới hạn | Giá trị |
| --- | --- |
| File `.hlm` | 50 MB nén, 100 lớp |
| Bảng số liệu (Dự đoán, Chia nhóm) | 5 MB, 5.000 dòng |
| Nhìn | 500 ảnh |
| Nghe | 500 mẫu, file WAV tối đa 12 MB, file nén tối đa 1 MB, 60 giây |

## 12. Chưa kiểm

- Thư viện đã chạy thử trên Chrome, Edge, Firefox, WebKit của máy dev (Playwright). Chưa đo trên máy phòng tin cũ, Chromebook, iPad, Android (việc 4.3).
- Micro, camera, GPU thật chỉ mới bấm tay trên máy dev. Chưa kiểm Safari thật.
