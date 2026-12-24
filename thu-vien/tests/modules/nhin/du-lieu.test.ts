import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import type { AnhVuong } from '../../../src/chung/nhan-anh.js';
import {
  doiTenLopAnh,
  kiemTraDuLieuNhin,
  themAnh,
  themLopAnh,
  xoaAnh,
  xoaHetAnhLop,
  xoaLopAnh,
  type DuLieuNhin,
} from '../../../src/modules/nhin/du-lieu.js';

const CANH = CAU_HINH.nhin.canhAnh;
const anh = (): AnhVuong => ({ canh: CANH, diem: new Uint8Array(CANH * CANH * 3) });
const nhieuAnh = (n: number): AnhVuong[] => Array.from({ length: n }, anh);

function loiCua(viec: () => unknown): LoiHuanLuyenMay {
  try {
    viec();
  } catch (loi) {
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
    return loi as LoiHuanLuyenMay;
  }
  throw new Error('Không ném lỗi');
}

function duLieuDu(): DuLieuNhin {
  let d = themLopAnh(themLopAnh([], 'Táo chín'), 'Táo xanh');
  d = themAnh(d, 0, nhieuAnh(8));
  return themAnh(d, 1, nhieuAnh(8));
}

describe('UC-H1: tạo, đổi tên, xóa lớp ảnh', () => {
  it('UC-H1: thêm lớp rỗng vào cuối, cắt khoảng trắng, chuẩn hóa NFC', () => {
    const d = themLopAnh(themLopAnh([], '  Táo chín '), 'Ta\u0301o xanh');
    expect(d.map((l) => l.ten)).toEqual(['Táo chín', 'Táo xanh']);
    expect(d[0]!.anh).toEqual([]);
  });

  it('UC-H1: tên trống, quá 100 ký tự, trùng (khác hoa thường, khác cách gõ dấu) thì báo lỗi', () => {
    expect(loiCua(() => themLopAnh([], '   ')).ma).toBe('UC-H1');
    expect(loiCua(() => themLopAnh([], 'a'.repeat(101))).ma).toBe('UC-H1');
    const d = themLopAnh([], 'Táo');
    const trung = loiCua(() => themLopAnh(d, 'TA\u0301O'));
    expect(trung.ma).toBe('UC-H1');
    expect(trung.thongBao).toContain('Đã có lớp');
  });

  it('UC-H1, P27: tối đa 100 lớp', () => {
    let d: DuLieuNhin = [];
    for (let i = 0; i < 100; i++) d = themLopAnh(d, `Lớp ${i}`);
    expect(loiCua(() => themLopAnh(d, 'Lớp thêm')).ma).toBe('UC-H1');
  });

  it('UC-H1: đổi tên giữ ảnh, không được trùng lớp khác, đổi thành chính nó thì được', () => {
    const d = duLieuDu();
    const moi = doiTenLopAnh(d, 0, 'Táo đỏ');
    expect(moi[0]!.ten).toBe('Táo đỏ');
    expect(moi[0]!.anh).toBe(d[0]!.anh);
    expect(loiCua(() => doiTenLopAnh(d, 0, 'táo xanh')).ma).toBe('UC-H1');
    expect(doiTenLopAnh(d, 0, 'TÁO CHÍN')[0]!.ten).toBe('TÁO CHÍN');
  });

  it('UC-H1: xóa lớp, lớp không có thì báo lỗi', () => {
    const d = duLieuDu();
    expect(xoaLopAnh(d, 0).map((l) => l.ten)).toEqual(['Táo xanh']);
    expect(loiCua(() => xoaLopAnh(d, 5)).ma).toBe('UC-H1');
  });

  it('dữ liệu cũ không bị sửa, mảng điểm ảnh không bị chép (đặc trưng nhớ theo mảng, P53)', () => {
    const d = themLopAnh([], 'A');
    const mot = anh();
    const moi = themAnh(d, 0, [mot]);
    expect(d[0]!.anh).toEqual([]);
    expect(moi[0]!.anh[0]!.diem).toBe(mot.diem);
  });
});

describe('UC-H2: thêm, xóa ảnh', () => {
  it('UC-H2: thêm nhiều ảnh vào cuối lớp, xóa một ảnh, xóa hết ảnh của lớp', () => {
    let d = themLopAnh([], 'A');
    const [a, b, c] = nhieuAnh(3);
    d = themAnh(themAnh(d, 0, [a!, b!]), 0, [c!]);
    expect(d[0]!.anh).toEqual([a, b, c]);
    expect(xoaAnh(d, 0, 1)[0]!.anh).toEqual([a, c]);
    expect(xoaHetAnhLop(d, 0)[0]!).toEqual({ ten: 'A', anh: [] });
    expect(loiCua(() => xoaAnh(d, 0, 9)).ma).toBe('UC-H2');
    expect(loiCua(() => themAnh(d, 3, [anh()])).ma).toBe('UC-H1');
  });

  it('BR-H03: ảnh không phải 224×224 RGB thì không thêm', () => {
    const d = themLopAnh([], 'A');
    const sai = loiCua(() => themAnh(d, 0, [anh(), { canh: 100, diem: new Uint8Array(100 * 100 * 3) }]));
    expect(sai.ma).toBe('BR-H03');
    expect(sai.thongBao).toContain('thứ 2');
    expect(loiCua(() => themAnh(d, 0, [{ canh: CANH, diem: new Uint8Array(10) }])).ma).toBe('BR-H03');
    expect(loiCua(() => themAnh(d, 0, [{ canh: 100, diem: new Uint8Array(CANH * CANH * 3) }])).ma).toBe('BR-H03');
  });

  it('P54: tổng tối đa 500 ảnh; quá thì không thêm ảnh nào và báo còn thêm được mấy ảnh', () => {
    const chung = anh();
    let d = themLopAnh([], 'A');
    d = themAnh(d, 0, Array.from({ length: 498 }, () => chung));
    const qua = loiCua(() => themAnh(d, 0, [chung, chung, chung]));
    expect(qua.ma).toBe('UC-H2');
    expect(qua.thongBao).toContain('2 ảnh');
    d = themAnh(d, 0, [chung, chung]);
    expect(d[0]!.anh).toHaveLength(500);
    expect(loiCua(() => themAnh(d, 0, [chung])).thongBao).toContain('Đã đủ 500');
  });
});

describe('UC-K1: kiểm tra trước khi huấn luyện (BR-H01, BR-H02, luồng 3a)', () => {
  it('đủ 2 lớp, mỗi lớp 8 ảnh thì không có lỗi', () => {
    expect(kiemTraDuLieuNhin(duLieuDu())).toEqual([]);
  });

  it('BR-H01: ít hơn 2 lớp', () => {
    const loi = kiemTraDuLieuNhin(themAnh(themLopAnh([], 'A'), 0, nhieuAnh(8)));
    expect(loi.map((l) => l.ma)).toEqual(['BR-H01']);
  });

  it('BR-H02, luồng 3a: lớp thiếu ảnh báo tên lớp và số ảnh còn thiếu', () => {
    let d = duLieuDu();
    d = xoaAnh(xoaAnh(xoaAnh(d, 1, 0), 1, 0), 1, 0);
    const loi = kiemTraDuLieuNhin(d);
    expect(loi).toEqual([{ ma: 'BR-H02', thongBao: 'Lớp Táo xanh còn thiếu 3 ảnh.', viTri: { lop: 'Táo xanh' } }]);
  });

  it('BR-H02: lớp tên trống gọi theo số thứ tự', () => {
    const d: DuLieuNhin = [...duLieuDu(), { ten: '', anh: [] }];
    const loi = kiemTraDuLieuNhin(d);
    expect(loi.map((l) => l.ma)).toEqual(['UC-H1', 'BR-H02']);
    expect(loi[1]!.thongBao).toBe('Lớp thứ 3 còn thiếu 8 ảnh.');
  });

  it('UC-H1: hai lớp trùng tên (dữ liệu dựng ngoài hàm thêm lớp)', () => {
    const d: DuLieuNhin = [...duLieuDu(), { ten: 'TÁO CHÍN', anh: nhieuAnh(8) }];
    expect(kiemTraDuLieuNhin(d).map((l) => l.ma)).toEqual(['UC-H1']);
  });

  it('UC-H2, P54: quá tổng số ảnh', () => {
    const chung = anh();
    const d: DuLieuNhin = [
      { ten: 'A', anh: Array.from({ length: 300 }, () => chung) },
      { ten: 'B', anh: Array.from({ length: 201 }, () => chung) },
    ];
    expect(kiemTraDuLieuNhin(d).map((l) => l.ma)).toEqual(['UC-H2']);
  });

  it('BR-H03: ảnh sai cỡ trong dữ liệu báo lớp và số thứ tự ảnh', () => {
    const d = duLieuDu();
    const sai: DuLieuNhin = [d[0]!, { ten: d[1]!.ten, anh: [...d[1]!.anh, { canh: 10, diem: new Uint8Array(300) }] }];
    expect(kiemTraDuLieuNhin(sai)).toEqual([
      { ma: 'BR-H03', thongBao: 'Ảnh thứ 9 của lớp Táo xanh chưa được cắt về 224×224.', viTri: { lop: 'Táo xanh', mau: 9 } },
    ]);
  });
});
