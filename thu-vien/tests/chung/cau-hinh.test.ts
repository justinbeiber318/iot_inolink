import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../src/chung/cau-hinh.js';

const MB = 1024 * 1024;

describe('P16: mọi con số mặc định nằm trong một file, đúng BA và QUYET-DINH', () => {
  it('BR-C01: bàn cờ từ 5×5 đến 10×10', () => {
    expect(CAU_HINH.tuChoi.canhBan).toEqual({ nhoNhat: 5, lonNhat: 10 });
  });

  it('BR-C03, P3: tới đích +10, mỗi bước −1, đâm vật cản −50 (không phải −10)', () => {
    expect(CAU_HINH.tuChoi.diem).toEqual({ toiDich: 10, moiBuoc: -1, dam: -50 });
  });

  it('P4, BR-C05: 200 lượt cho bàn tới 6×6, 500 lượt cho bàn lớn hơn; alpha, gamma, epsilon, chạy thử epsilon 0', () => {
    expect(CAU_HINH.tuChoi.soLuot).toEqual({ canhBanNhoToiDa: 6, banNho: 200, banLon: 500 });
    expect(CAU_HINH.tuChoi.alpha).toBe(0.5);
    expect(CAU_HINH.tuChoi.gamma).toBe(0.95);
    expect(CAU_HINH.tuChoi.epsilon).toEqual({ dau: 1, cuoi: 0.05, chayThu: 0, giamHetSauTiLe: 0.5 });
  });

  it('BR-D03, BR-D04, BR-D05: ít nhất 20 dòng, cây sâu 3, tối đa 4, giấu 20%', () => {
    expect(CAU_HINH.duDoan).toMatchObject({ soDongToiThieu: 20, doSauMacDinh: 3, doSauToiDa: 4, tiLeKiemTra: 0.2 });
  });

  it('BR-D01, P29: cột chữ tối đa 20 giá trị, cột cần đoán tối đa 20 lớp, báo tối đa 100 ô lỗi', () => {
    expect(CAU_HINH.duDoan).toMatchObject({ soGiaTriChuToiDa: 20, soLopToiDa: 20, soLoiBaoToiDa: 100 });
  });

  it('P29: giới hạn bảng số liệu', () => {
    expect(CAU_HINH.bang).toEqual({
      dungLuongFileToiDa: 5 * MB,
      dungLuongGiaiNenToiDa: 50 * MB,
      soDongToiDa: 5000,
      soCotToiDa: 50,
      doDaiTenCotToiDa: 100,
      doDaiOToiDa: 500,
      dongDuPhong: 100,
      soMucXlsxToiDa: 10_000,
    });
  });

  it('BR-G01, BR-G02, UC-G3: K từ 2 đến 8, ít nhất 3×K mẫu, gợi ý K từ 2 đến 6', () => {
    expect(CAU_HINH.chiaNhom).toEqual({ kNhoNhat: 2, kLonNhat: 8, soMauMoiNhom: 3, goiYK: { tu: 2, den: 6 }, soVongToiDa: 300, soLoiBaoToiDa: 100, silhouetteMauToiDa: 1000, doDaiTenNhomToiDa: 40, moHinhToiDa: 1024 * 1024, anhToiDa: 500 });
  });

  it('BR-N01 đến BR-N06, P11: Nghe', () => {
    expect(CAU_HINH.nghe).toEqual({
      tenLopNen: 'Tiếng ồn nền',
      soLopToiThieu: 2,
      soMauToiThieu: 8,
      doDaiMauGiay: 1,
      tanSoLayMau: 16_000,
      doanThuaToiThieuGiay: 0.5,
      nguongTinCay: 0.8,
      tepAmToiDa: 12 * 1024 * 1024,
      tepAmNenToiDa: 1024 * 1024,
      thoiLuongTepToiDaGiay: 60,
      tanSoGocToiThieu: 8_000,
      tanSoGocToiDa: 96_000,
      soKenhToiDa: 8,
      choMicroToiDaMs: 3_000,
      tongMauToiDa: 500,
      goiToiDa: 1024 * 1024,
      buocNgheThuMs: 500,
      loRutDacTrung: 1,
    });
  });

  it('BR-H01 đến BR-H07, P18, P52, P53, P54: Nhìn', () => {
    expect(CAU_HINH.nhin).toEqual({
      soLopToiThieu: 2,
      soMauToiThieu: 8,
      canhAnh: 224,
      dungLuongAnhToiDa: 10 * MB,
      dinhDangAnh: ['image/jpeg', 'image/png', 'image/webp'],
      nguongTinCay: 0.8,
      khungHinhMoiGiayToiDa: 10,
      canhAnhToiDa: 16_384,
      soDiemAnhToiDa: 50_000_000,
      canhVeToiDa: 896,
      loRutDacTrung: 4,
      tongAnhToiDa: 500,
      soLuotLoiLienToiDa: 50,
      goiToiDa: 1024 * 1024,
    });
  });

  it('BR-V01 đến BR-V05, đặc tả V.1, P48, P51: Đọc', () => {
    expect(CAU_HINH.doc).toEqual({
      soLopToiThieu: 2,
      soCauToiThieu: 5,
      doDaiCau: { nhoNhat: 1, lonNhat: 300 },
      tuDienToiDa: 5000,
      tongCauToiDa: 5000,
      soTuDuaVao: 3,
      goiToiDa: 1024 * 1024,
    });
  });

  it('P10, BA 10.1: file .hlm phiên bản 1, tối đa 50 MB nén, 200 MB giải nén, 2.000 file bên trong', () => {
    expect(CAU_HINH.fileHlm).toMatchObject({
      phienBanDinhDang: 1,
      dungLuongNenToiDa: 50 * MB,
      dungLuongGiaiNenToiDa: 200 * MB,
      soTepToiDa: 2000,
    });
  });

  it('P27: giới hạn tờ khai và tên tệp bên trong file .hlm', () => {
    expect(CAU_HINH.fileHlm).toMatchObject({
      dungLuongManifestToiDa: 64 * 1024,
      soLopToiDa: 100,
      doDaiTenLopToiDa: 100,
      doDaiTenTepToiDa: 255,
      doSauTenTepToiDa: 8,
      manhGiaiNen: 16 * 1024,
    });
  });

  it('BA 10.1: appVersion trùng version của thư viện trong package.json', async () => {
    const { readFile } = await import('node:fs/promises');
    const goi = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf-8')) as { version: string };
    expect(CAU_HINH.fileHlm.phienBanUngDung).toBe(goi.version);
  });

  it('BR-X01, P17, P18: mô hình nền mỗi chức năng được dùng', () => {
    expect(CAU_HINH.moHinhNen).toEqual({
      nghe: ['yamnet-v1'],
      nhin: ['mobilenet-v2-1.0-224'],
      'chia-nhom': [null, 'mobilenet-v2-1.0-224'],
      doc: [null],
      'du-doan': [null],
      'tu-choi': [null],
    });
  });

  it('BR-S05, P7: vùng khách tự xóa sau 4 giờ', () => {
    expect(CAU_HINH.luuTru.vungKhachHetHanGio).toBe(4);
  });

  it('NFR-02, NFR-05, P35: thử mỗi backend tối đa 10 giây, cảnh báo khi RAM dưới 4 GB', () => {
    expect(CAU_HINH.may).toEqual({ thoiGianThuBackendMs: 10_000, ramCanhBaoGB: 4 });
  });

  it('NFR-11, P36: mô hình nền phát ở /mo-hinh-nen/, lưu đệm trong một kho Cache Storage có phiên bản', () => {
    expect(CAU_HINH.taiMoHinhNen).toEqual({ duongDanGoc: '/mo-hinh-nen/', tenBoDem: 'huan-luyen-may-mo-hinh-nen-v1' });
  });

  it('UC-V3, P49: bộ phân loại nhỏ dùng chung cho Đọc, Nhìn, Nghe', () => {
    expect(CAU_HINH.boPhanLoai).toEqual({
      soNoRon: 32,
      tiLeBoQua: 0.2,
      tocDoHoc: 0.01,
      soEpoch: 50,
      kichThuocLo: 16,
      soDauVaoToiDa: 5000,
      soMauToiDa: 20_000,
      loDuDoan: 256,
    });
  });

  it('NFR-04, P39: mỗi phần việc tối đa 12 ms, báo tiến độ tối đa 10 lần mỗi giây', () => {
    expect(CAU_HINH.chayNen).toEqual({ thoiGianMoiPhanMs: 12, khoangBaoTienTrienMs: 100 });
  });

  it('không sửa được lúc chạy, kể cả lớp bên trong', () => {
    expect(Object.isFrozen(CAU_HINH)).toBe(true);
    expect(Object.isFrozen(CAU_HINH.tuChoi.diem)).toBe(true);
    expect(Object.isFrozen(CAU_HINH.nhin.dinhDangAnh)).toBe(true);
    expect(() => {
      (CAU_HINH.tuChoi.diem as { dam: number }).dam = -10;
    }).toThrow(TypeError);
  });
});
