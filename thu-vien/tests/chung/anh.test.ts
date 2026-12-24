import { describe, expect, it } from 'vitest';
import {
  docKichThuocAnh,
  kiemTraTepAnh,
  SO_KENH_ANH,
  thuNhoVuong,
  vungCatVuong,
} from '../../src/chung/anh.js';
import { CAU_HINH } from '../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../src/chung/loi.js';
import { anhJpeg, anhPng, anhWebpVp8, anhWebpVp8l, anhWebpVp8x, bangLoi } from './anh-mau.js';

const CANH = CAU_HINH.nhin.canhAnh;

/** Ảnh RGBA vuông cạnh n, mỗi điểm lấy màu từ hàm. */
function taoRgba(n: number, mau: (x: number, y: number) => [number, number, number, number]): Uint8ClampedArray {
  const diem = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      diem.set(mau(x, y), (y * n + x) * 4);
    }
  }
  return diem;
}

function diemRa(anh: Uint8Array, x: number, y: number): number[] {
  const i = (y * CANH + x) * SO_KENH_ANH;
  return [anh[i]!, anh[i + 1]!, anh[i + 2]!];
}

describe('docKichThuocAnh: đọc định dạng và kích thước trong đầu file, không tin đuôi hay MIME (BR-H04, P52)', () => {
  it('BR-H04: PNG', () => {
    expect(docKichThuocAnh(anhPng(640, 480))).toEqual({ dinhDang: 'png', rong: 640, cao: 480 });
  });

  it('BR-H04: JPEG thường, JPEG nhiều đoạn EXIF trước khung, JPEG progressive', () => {
    expect(docKichThuocAnh(anhJpeg(1280, 720))).toEqual({ dinhDang: 'jpeg', rong: 1280, cao: 720 });
    expect(docKichThuocAnh(anhJpeg(4000, 3000, { exif: 60_000 }))).toEqual({ dinhDang: 'jpeg', rong: 4000, cao: 3000 });
    expect(docKichThuocAnh(anhJpeg(300, 200, { progressive: true }))).toEqual({ dinhDang: 'jpeg', rong: 300, cao: 200 });
  });

  it('BR-H04: JPEG có byte đệm 0xFF giữa các đoạn', () => {
    expect(docKichThuocAnh(anhJpeg(50, 60, { demFF: 3 }))).toEqual({ dinhDang: 'jpeg', rong: 50, cao: 60 });
  });

  it('BR-H04: WebP cả ba kiểu VP8, VP8L, VP8X', () => {
    expect(docKichThuocAnh(anhWebpVp8(800, 600))).toEqual({ dinhDang: 'webp', rong: 800, cao: 600 });
    expect(docKichThuocAnh(anhWebpVp8l(16_384, 1))).toEqual({ dinhDang: 'webp', rong: 16_384, cao: 1 });
    expect(docKichThuocAnh(anhWebpVp8l(123, 4567))).toEqual({ dinhDang: 'webp', rong: 123, cao: 4567 });
    expect(docKichThuocAnh(anhWebpVp8x(20_000, 30_000))).toEqual({ dinhDang: 'webp', rong: 20_000, cao: 30_000 });
  });

  it('BR-H04: định dạng khác (GIF, BMP, chữ) và file rỗng thì không nhận', () => {
    const chu = new TextEncoder().encode('đây không phải ảnh');
    const gif = new TextEncoder().encode('GIF89a\x10\x00\x10\x00');
    const bmp = new Uint8Array([0x42, 0x4d, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    for (const tep of [chu, gif, bmp, new Uint8Array(0)]) expect(docKichThuocAnh(tep)).toBeNull();
  });

  it('BR-H04: file bị cắt cụt giữa phần đầu thì không nhận', () => {
    for (const day of [anhPng(10, 10), anhJpeg(10, 10, { exif: 100 }), anhWebpVp8(10, 10), anhWebpVp8l(10, 10), anhWebpVp8x(10, 10)]) {
      // Mọi định dạng đều cần ít nhất 24 byte đầu mới có đủ kích thước.
      for (const cat of [2, 8, 13, 20, 23]) expect(docKichThuocAnh(day.subarray(0, cat))).toBeNull();
    }
  });

  it('BR-H04: JPEG chưa có khung ảnh đã tới dữ liệu quét hay hết ảnh thì không nhận', () => {
    expect(docKichThuocAnh(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x08, 1, 2, 3, 4, 5, 6]))).toBeNull();
    expect(docKichThuocAnh(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toBeNull();
    // Sau dữ liệu quét hay sau điểm hết ảnh có byte giống khung cũng không đọc.
    const khung = [0xff, 0xc0, 0, 17, 8, 0, 10, 0, 10, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
    expect(docKichThuocAnh(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 4, 0, 0, ...khung]))).toBeNull();
    expect(docKichThuocAnh(new Uint8Array([0xff, 0xd8, 0xff, 0xd9, 0, 2, ...khung]))).toBeNull();
  });

  it('BR-H04: JPEG có độ dài đoạn sai (dưới 2) không làm treo vòng đọc', () => {
    const hong = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00, 0xff, 0xc0, 0, 17, 8, 0, 10, 0, 10]);
    expect(docKichThuocAnh(hong)).toBeNull();
  });

  it('BR-H04: kích thước 0 thì không nhận', () => {
    expect(docKichThuocAnh(anhPng(0, 10))).toBeNull();
    expect(docKichThuocAnh(anhJpeg(10, 0))).toBeNull();
    expect(docKichThuocAnh(anhWebpVp8(0, 0))).toBeNull();
  });

  it('BR-H04: chữ ký WebP sai (thiếu mã bắt đầu khung, sai byte nhận dạng VP8L) thì không nhận', () => {
    const vp8 = anhWebpVp8(10, 10);
    vp8[23] = 0;
    expect(docKichThuocAnh(vp8)).toBeNull();
    const vp8l = anhWebpVp8l(10, 10);
    vp8l[20] = 0;
    expect(docKichThuocAnh(vp8l)).toBeNull();
  });
});

describe('kiemTraTepAnh: ảnh lỗi, sai định dạng, quá dung lượng báo kèm tên file (BR-H04, luồng 2b)', () => {
  it('BR-H04: ảnh đúng trả định dạng và kích thước', () => {
    const bytes = anhPng(640, 480);
    expect(kiemTraTepAnh('meo.png', bytes)).toEqual({ dinhDang: 'png', rong: 640, cao: 480 });
  });

  it('BR-H04: quá 10 MB báo tên file và số MB', () => {
    const loi = bangLoi(() => kiemTraTepAnh('to.jpg', new Uint8Array(10 * 1024 * 1024 + 1)));
    expect(loi.ma).toBe('BR-H04');
    expect(loi.viTri).toEqual({ tep: 'to.jpg' });
    expect(loi.thongBao).toContain('to.jpg');
    expect(loi.thongBao).toContain('10 MB');
  });

  it('BR-H04: đúng 10 MB vẫn nhận', () => {
    const bytes = new Uint8Array(10 * 1024 * 1024);
    bytes.set(anhPng(10, 10));
    expect(kiemTraTepAnh('vua.png', bytes).dinhDang).toBe('png');
  });

  it('BR-H04: file rỗng báo lỗi', () => {
    const loi = bangLoi(() => kiemTraTepAnh('rong.png', new Uint8Array(0)));
    expect(loi.ma).toBe('BR-H04');
    expect(loi.thongBao).toContain('rong.png');
    expect(loi.thongBao).toContain('trống');
  });

  it('BR-H04: file chữ đặt đuôi .jpg báo không phải JPEG, PNG, WebP', () => {
    const loi = bangLoi(() => kiemTraTepAnh('gia.jpg', new TextEncoder().encode('xin chào các bạn, đây là chữ')));
    expect(loi.ma).toBe('BR-H04');
    expect(loi.viTri).toEqual({ tep: 'gia.jpg' });
    expect(loi.thongBao).toMatch(/JPEG, PNG/);
  });

  it('P52: cạnh quá 16.384 điểm ảnh hoặc quá 50 triệu điểm ảnh báo lỗi trước khi giải mã', () => {
    const daiQua = bangLoi(() => kiemTraTepAnh('dai.webp', anhWebpVp8x(16_385, 10)));
    expect(daiQua.ma).toBe('BR-H04');
    expect(daiQua.thongBao).toContain('dai.webp');
    const nhieuQua = bangLoi(() => kiemTraTepAnh('bom.png', anhPng(10_000, 5_001)));
    expect(nhieuQua.ma).toBe('BR-H04');
    expect(nhieuQua.thongBao).toContain('bom.png');
    expect(kiemTraTepAnh('vua.png', anhPng(10_000, 5_000))).toEqual({ dinhDang: 'png', rong: 10_000, cao: 5_000 });
    expect(kiemTraTepAnh('vua.webp', anhWebpVp8x(16_384, 3_000)).rong).toBe(16_384);
  });

  it('BR-H04: tên file trống vẫn báo được', () => {
    const loi = bangLoi(() => kiemTraTepAnh('', new Uint8Array(3)));
    expect(loi.ma).toBe('BR-H04');
    expect(loi.thongBao.length).toBeGreaterThan(0);
  });
});

describe('vungCatVuong: cắt phần vuông ở giữa (BR-H03)', () => {
  it('BR-H03: ảnh ngang, ảnh dọc, ảnh vuông', () => {
    expect(vungCatVuong(640, 480)).toEqual({ x: 80, y: 0, canh: 480 });
    expect(vungCatVuong(480, 640)).toEqual({ x: 0, y: 80, canh: 480 });
    expect(vungCatVuong(300, 300)).toEqual({ x: 0, y: 0, canh: 300 });
  });

  it('BR-H03: lệch lẻ thì làm tròn xuống', () => {
    expect(vungCatVuong(641, 480)).toEqual({ x: 80, y: 0, canh: 480 });
    expect(vungCatVuong(1, 4)).toEqual({ x: 0, y: 1, canh: 1 });
  });

  it('BR-H03: kích thước không phải số nguyên dương báo lỗi nội bộ', () => {
    for (const [r, c] of [[0, 10], [10, -1], [1.5, 2], [Number.NaN, 3]] as const) {
      expect(() => vungCatVuong(r, c)).toThrow(LoiHuanLuyenMay);
    }
  });
});

describe('thuNhoVuong: thu phần cắt về 224×224 RGB, giống nhau trên mọi trình duyệt (BR-H03, P52)', () => {
  it('BR-H03: ra đúng 224 × 224 × 3 số', () => {
    const anh = thuNhoVuong(taoRgba(448, () => [1, 2, 3, 255]), 448);
    expect(anh).toBeInstanceOf(Uint8Array);
    expect(anh.length).toBe(CANH * CANH * 3);
  });

  it('BR-H03: một màu thì giữ nguyên màu đó, dù lớn hơn hay nhỏ hơn 224', () => {
    for (const n of [1, 7, 100, 224, 300, 896]) {
      const anh = thuNhoVuong(taoRgba(n, () => [10, 200, 37, 255]), n);
      expect(diemRa(anh, 0, 0)).toEqual([10, 200, 37]);
      expect(diemRa(anh, 223, 223)).toEqual([10, 200, 37]);
      expect(diemRa(anh, 111, 57)).toEqual([10, 200, 37]);
    }
  });

  it('BR-H03: cạnh 224 thì chép nguyên từng điểm', () => {
    const rgba = taoRgba(224, (x, y) => [x, y, (x + y) % 256, 255]);
    const anh = thuNhoVuong(rgba, 224);
    expect(diemRa(anh, 5, 9)).toEqual([5, 9, 14]);
    expect(diemRa(anh, 223, 100)).toEqual([223, 100, 67]);
  });

  it('BR-H03: thu nhỏ đúng 2 lần lấy trung bình 4 điểm', () => {
    // Ô 2×2 xen kẽ 0 và 255 theo cột: mỗi điểm ra là trung bình 0 và 255.
    const rgba = taoRgba(448, (x) => (x % 2 === 0 ? [0, 0, 0, 255] : [255, 100, 50, 255]));
    const anh = thuNhoVuong(rgba, 448);
    expect(diemRa(anh, 0, 0)).toEqual([128, 50, 25]);
    expect(diemRa(anh, 200, 17)).toEqual([128, 50, 25]);
  });

  it('BR-H03: thu nhỏ tỉ lệ lẻ vẫn giữ được nửa trái tối, nửa phải sáng', () => {
    const rgba = taoRgba(500, (x) => (x < 250 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
    const anh = thuNhoVuong(rgba, 500);
    expect(diemRa(anh, 0, 0)).toEqual([0, 0, 0]);
    expect(diemRa(anh, 110, 5)).toEqual([0, 0, 0]);
    expect(diemRa(anh, 113, 5)).toEqual([255, 255, 255]);
    expect(diemRa(anh, 223, 223)).toEqual([255, 255, 255]);
    // Điểm giữa vắt qua ranh giới: một phần tối, một phần sáng.
    const giua = diemRa(anh, 111, 5)[0]! + diemRa(anh, 112, 5)[0]!;
    expect(giua).toBeGreaterThan(0);
    expect(giua).toBeLessThan(510);
  });

  it('BR-H03: phóng to ảnh nhỏ giữ đúng vị trí trên dưới', () => {
    const rgba = taoRgba(2, (_x, y) => (y === 0 ? [255, 0, 0, 255] : [0, 0, 255, 255]));
    const anh = thuNhoVuong(rgba, 2);
    expect(diemRa(anh, 50, 0)).toEqual([255, 0, 0]);
    expect(diemRa(anh, 50, 111)).toEqual([255, 0, 0]);
    expect(diemRa(anh, 50, 112)).toEqual([0, 0, 255]);
    expect(diemRa(anh, 50, 223)).toEqual([0, 0, 255]);
  });

  it('BR-H03: nền trong suốt thành màu trắng, nửa trong suốt pha với trắng', () => {
    const trongSuot = thuNhoVuong(taoRgba(10, () => [0, 0, 0, 0]), 10);
    expect(diemRa(trongSuot, 3, 3)).toEqual([255, 255, 255]);
    const nua = thuNhoVuong(taoRgba(10, () => [0, 100, 255, 128]), 10);
    // 0·128/255 + 255·127/255 = 127; 100·128/255 + 127 ≈ 177,2; 255.
    expect(diemRa(nua, 3, 3)).toEqual([127, 177, 255]);
  });

  it('BR-H03: số điểm không khớp cạnh báo lỗi nội bộ', () => {
    expect(() => thuNhoVuong(new Uint8ClampedArray(10), 2)).toThrow(LoiHuanLuyenMay);
    expect(() => thuNhoVuong(new Uint8ClampedArray(0), 0)).toThrow(LoiHuanLuyenMay);
  });

  it('BR-H03: cùng đầu vào luôn cho cùng kết quả', () => {
    const rgba = taoRgba(333, (x, y) => [(x * 7) % 256, (y * 13) % 256, (x * y) % 256, 255]);
    expect(thuNhoVuong(rgba, 333)).toEqual(thuNhoVuong(rgba.slice(), 333));
  });
});
