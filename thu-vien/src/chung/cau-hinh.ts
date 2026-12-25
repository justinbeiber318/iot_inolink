/**
 * Mọi con số mặc định của thư viện (P16). Số ghi "đề xuất" trong BA lấy đúng như BA;
 * số đã đổi ghi mã quyết định bên cạnh. Đổi số thì sửa ở đây và ghi vào docs/QUYET-DINH.md.
 * File này không import gì, để lớp ML dùng được.
 */

const MB = 1024 * 1024;

type ChiDoc<T> = { readonly [K in keyof T]: ChiDoc<T[K]> };

function dongBang<T extends object>(giaTri: T): ChiDoc<T> {
  for (const con of Object.values(giaTri)) {
    if (typeof con === 'object' && con !== null) dongBang(con as object);
  }
  return Object.freeze(giaTri);
}

export const CAU_HINH = dongBang({
  tuChoi: {
    canhBan: { nhoNhat: 5, lonNhat: 10 }, // BR-C01
    diem: { toiDich: 10, moiBuoc: -1, dam: -50 }, // BR-C03, P3 (BA ghi −10), P5: ra ngoài bàn tính như đâm
    soLuot: { canhBanNhoToiDa: 6, banNho: 200, banLon: 500 }, // P4
    alpha: 0.5, // P4
    gamma: 0.95, // P4
    epsilon: { dau: 1, cuoi: 0.05, chayThu: 0, giamHetSauTiLe: 0.5 }, // P4, BR-C05, P33: về 0,05 ở nửa số lượt rồi giữ
    buocToiDaMoiO: 2, // BR-C04, P33: mỗi lượt tối đa 2 × số ô bước
    soLuotToiDa: 5000, // P33
    diemTuyetDoiToiDa: 1000, // P33: luật học sinh sửa (UC-C2) nằm trong ±1000
    moHinhToiDa: 256 * 1024, // P34: tệp model/tu-choi.json tối đa 256 KB
    giaTriQToiDa: 1e12, // P34: chặn số khổng lồ làm sổ thành NaN; mô hình học hợp lệ luôn nằm dưới mức này
  },
  duDoan: {
    soDongToiThieu: 20, // BR-D03
    doSauMacDinh: 3, // BR-D04
    doSauToiDa: 4, // BR-D04
    tiLeKiemTra: 0.2, // BR-D05
    soGiaTriChuToiDa: 20, // BR-D01 "một số giá trị cố định", P29
    soLopToiDa: 20, // P29: cột cần đoán tối đa 20 giá trị khác nhau
    soLoiBaoToiDa: 100, // P29: báo tối đa 100 ô lỗi một lần
    moHinhToiDa: 256 * 1024, // P42: tệp du-doan.json trong .hlm; cây sâu 4 chỉ vài KB
  },
  /** Đọc bảng .xlsx, .xls, .csv cho Dự đoán và Đọc (P20, P29). */
  bang: {
    dungLuongFileToiDa: 5 * MB,
    dungLuongGiaiNenToiDa: 50 * MB, // .xlsx là zip: chặn zip bomb trước khi đưa cho SheetJS
    soDongToiDa: 5000, // không tính dòng tiêu đề
    soCotToiDa: 50,
    doDaiTenCotToiDa: 100,
    doDaiOToiDa: 500,
    dongDuPhong: 100, // dòng trống và tiêu đề phía trên bảng được chừa thêm khi đọc
    soMucXlsxToiDa: 10_000, // số mục trong mục lục của file .xlsx
  },
  chiaNhom: {
    kNhoNhat: 2, // BR-G01
    kLonNhat: 8, // BR-G01
    soMauMoiNhom: 3, // BR-G02, P9: ít nhất 3 × K mẫu
    goiYK: { tu: 2, den: 6 }, // UC-G3
    soVongToiDa: 300, // P43: như max_iter mặc định của scikit-learn
    soLoiBaoToiDa: 100, // P44: như Dự đoán (P29)
    silhouetteMauToiDa: 1000, // P45: nhiều mẫu hơn thì chấm silhouette trên 1000 mẫu chọn theo hạt giống
    doDaiTenNhomToiDa: 40, // P45: tên nhóm (UC-G4)
    moHinhToiDa: 1024 * 1024, // P46, P55: tệp chia-nhom.json; ảnh 1.280 chiều, K 8 khoảng 300 KB
    anhToiDa: 500, // P55: như Nhìn (P54), mỗi ảnh 224×224 giữ khoảng 150 KB
  },
  nghe: {
    tenLopNen: 'Tiếng ồn nền', // BR-N01
    soLopToiThieu: 2, // BR-N02
    soMauToiThieu: 8, // BR-N03
    doDaiMauGiay: 1, // BR-N04
    tanSoLayMau: 16_000, // BR-N05
    doanThuaToiThieuGiay: 0.5, // P11
    nguongTinCay: 0.8, // BR-N06
    tepAmToiDa: 12 * 1024 * 1024, // P61: WAV 60 giây hai kênh 48 kHz 16 bit khoảng 11,5 MB
    tepAmNenToiDa: 1024 * 1024, // P61: MP3, M4A, OGG… giải mã cả file một lần, nên giữ nhỏ
    thoiLuongTepToiDaGiay: 60, // P61
    tanSoGocToiThieu: 8_000, // P61
    tanSoGocToiDa: 96_000, // P61
    soKenhToiDa: 8, // P61
    choMicroToiDaMs: 3_000, // P61: quá 1 giây cộng chừng này mà micro chưa gửi đủ tiếng thì báo lỗi
    tongMauToiDa: 500, // P62: mỗi mẫu 16.000 số thực khoảng 64 KB, 500 mẫu khoảng 32 MB
    goiToiDa: 1024 * 1024, // P66: nghe.json và model.json trong .hlm, thật ra chỉ vài KB
    buocNgheThuMs: 500, // P65: nghe thử liên tục 2 lần mỗi giây, mỗi lần 1 giây tiếng gần nhất
    loRutDacTrung: 1, // P64: YAMNet nhận từng mẫu (WASM khoảng 25 ms một mẫu), nhả luồng sau mỗi mẫu
  },
  nhin: {
    soLopToiThieu: 2, // BR-H01
    soMauToiThieu: 8, // BR-H02
    canhAnh: 224, // BR-H03, P18
    dungLuongAnhToiDa: 10 * MB, // BR-H04
    dinhDangAnh: ['image/jpeg', 'image/png', 'image/webp'], // BR-H04
    nguongTinCay: 0.8, // BR-H05
    khungHinhMoiGiayToiDa: 10, // BR-H07
    canhAnhToiDa: 16_384, // P52: đọc trong đầu file trước khi giải mã, chặn ảnh khai kích thước khổng lồ
    soDiemAnhToiDa: 50_000_000, // P52: ảnh điện thoại 48 MP vẫn qua; giải mã ra tối đa khoảng 200 MB
    canhVeToiDa: 896, // P52: trình duyệt vẽ phần cắt tối đa 896×896 (4 × 224), phần còn lại thu nhỏ bằng TypeScript
    loRutDacTrung: 4, // P53: MobileNet chạy 4 ảnh một lô (WASM khoảng 130 ms), nhả luồng giữa các lô
    tongAnhToiDa: 500, // P54: mỗi ảnh 224×224 giữ khoảng 150 KB, 500 ảnh khoảng 75 MB cho máy yếu
    soLuotLoiLienToiDa: 50, // P54: nhìn thử liên tục lấy khung lỗi 50 lần liền (khoảng 5 giây) thì dừng và báo
    goiToiDa: 1024 * 1024, // P59: nhin.json và model.json trong .hlm, thật ra chỉ vài KB
  },
  doc: {
    soLopToiThieu: 2, // BR-V01
    soCauToiThieu: 5, // BR-V02
    doDaiCau: { nhoNhat: 1, lonNhat: 300 }, // BR-V03
    tuDienToiDa: 5000, // BR-V05
    tongCauToiDa: 5000, // P48: tổng số câu mẫu, giữ bộ nhớ huấn luyện vừa máy yếu; bằng số dòng tối đa của bảng (P29)
    soTuDuaVao: 3, // V.1 bước 4
    goiToiDa: 1024 * 1024, // P51: doc.json và model.json trong .hlm; từ điển 5.000 mục chỉ vài trăm KB
  },
  /** Bộ phân loại nhỏ dùng chung cho Đọc, Nhìn, Nghe (quy tắc 5, `ml/bo-phan-loai.ts`). */
  boPhanLoai: {
    soNoRon: 32, // P49: một lớp ẩn dense relu
    tiLeBoQua: 0.2, // P49: dropout sau lớp ẩn
    tocDoHoc: 0.01, // P49: Adam
    soEpoch: 50, // P49
    kichThuocLo: 16, // P49: số mẫu mỗi lô
    soDauVaoToiDa: 5000, // P49: bằng từ điển Đọc (BR-V05); MobileNet 1280, YAMNet 1024
    soMauToiDa: 20_000, // P49: chặn dữ liệu quá lớn làm tràn bộ nhớ máy yếu
    loDuDoan: 256, // P49: dự đoán nhiều câu, ảnh một lần thì chia lô 256
  },
  fileHlm: {
    phienBanDinhDang: 1, // BA 10.1
    phienBanUngDung: '0.1.0', // BA 10.1 appVersion, trùng version trong thu-vien/package.json
    dungLuongNenToiDa: 50 * MB, // BR-X05, P10
    dungLuongGiaiNenToiDa: 200 * MB, // BR-X05, P10
    soTepToiDa: 2000, // BR-X05, P10
    dungLuongManifestToiDa: 64 * 1024, // P27
    soLopToiDa: 100, // P27
    doDaiTenLopToiDa: 100, // P27
    doDaiTenTepToiDa: 255, // P27
    doSauTenTepToiDa: 8, // P27
    manhGiaiNen: 16 * 1024, // P27: đẩy vào bộ giải nén từng mảnh, mỗi lần ra tối đa khoảng 16 MB
  },
  /** BR-X01: mô hình nền mỗi chức năng được dùng; null là không dùng. Mã theo BA 10.1, P18. */
  moHinhNen: {
    nghe: ['yamnet-v1'],
    nhin: ['mobilenet-v2-1.0-224'],
    'chia-nhom': [null, 'mobilenet-v2-1.0-224'], // bảng số không dùng, ảnh dùng MobileNet
    doc: [null], // P17
    'du-doan': [null],
    'tu-choi': [null],
  },
  luuTru: {
    vungKhachHetHanGio: 4, // BR-S05, P7
  },
  may: {
    thoiGianThuBackendMs: 10_000, // NFR-02, P35: quá thì coi backend đó hỏng
    ramCanhBaoGB: 4, // NFR-05, P35: dưới mức này thì cảnh báo, không chặn. Chờ H4
  },
  chayNen: {
    thoiGianMoiPhanMs: 12, // NFR-04, P39: mỗi phần việc đồng bộ tối đa 12 ms rồi nhả luồng (một khung hình 16 ms)
    khoangBaoTienTrienMs: 100, // NFR-04, P39: thanh tiến độ cập nhật tối đa 10 lần mỗi giây
  },
  taiMoHinhNen: {
    duongDanGoc: '/mo-hinh-nen/', // NFR-11, P36: Nginx phát public-models/ ở đây, web thật đổi được
    tenBoDem: 'huan-luyen-may-mo-hinh-nen-v1', // NFR-11, P36: tên kho Cache Storage trên máy học sinh
  },
});

export type CauHinh = typeof CAU_HINH;
