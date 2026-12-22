import { describe, expect, it } from 'vitest';
import { baoCaoLoi, LoiHuanLuyenMay, loiDaDung } from '../../src/chung/loi.js';

const loiThieuMau = () =>
  new LoiHuanLuyenMay({
    ma: 'BR-N03',
    thongBao: 'Lớp Vỗ tay còn thiếu 3 mẫu',
    viTri: { lop: 'Vỗ tay', mau: 5 },
  });

describe('NFR-07, quy tắc 3: lỗi gồm mã, câu tiếng Việt và vị trí', () => {
  it('giữ đủ mã, câu báo cho học sinh và vị trí', () => {
    const loi = loiThieuMau();
    expect(loi).toBeInstanceOf(Error);
    expect(loi.name).toBe('LoiHuanLuyenMay');
    expect(loi.ma).toBe('BR-N03');
    expect(loi.thongBao).toBe('Lớp Vỗ tay còn thiếu 3 mẫu');
    expect(loi.viTri).toEqual({ lop: 'Vỗ tay', mau: 5 });
  });

  it('P26: chỗ BA không gán mã BR thì dùng mã use case', () => {
    const loi = new LoiHuanLuyenMay({ ma: 'UC-C3', thongBao: 'Xe không có đường tới đích' });
    expect(loi.ma).toBe('UC-C3');
    expect(loi.message).toBe('Lỗi UC-C3');
  });

  it('NFR-04, P26: bấm Dừng trả lỗi DA-DUNG và nói mô hình lần trước vẫn còn', () => {
    const loi = loiDaDung();
    expect(loi.ma).toBe('DA-DUNG');
    expect(loi.thongBao).toContain('mô hình lần trước');
  });
});

describe('NFR-09, quy tắc 1.4: dữ liệu học sinh không vào log hay báo lỗi', () => {
  it('message của Error chỉ có mã, không có tên lớp', () => {
    const loi = loiThieuMau();
    expect(loi.message).toBe('Lỗi BR-N03');
    expect(String(loi)).not.toContain('Vỗ tay');
  });

  it('câu báo và vị trí không liệt kê được, nên {...loi} và công cụ log không thấy', () => {
    const loi = loiThieuMau();
    expect(Object.keys(loi)).toEqual(['name', 'ma']);
    expect(JSON.stringify({ ...loi })).not.toContain('Vỗ tay');
  });

  it('JSON.stringify của lỗi không lộ câu báo và vị trí', () => {
    const json = JSON.stringify(loiThieuMau());
    expect(json).not.toContain('Vỗ tay');
    expect(JSON.parse(json)).toEqual({ name: 'LoiHuanLuyenMay', ma: 'BR-N03' });
  });

  it('P15: baoCaoLoi chỉ giữ mã và chỉ số, bỏ mọi chữ', () => {
    const baoCao = baoCaoLoi(loiThieuMau());
    expect(baoCao).toEqual({ ma: 'BR-N03', mau: 5 });
    expect(JSON.stringify(baoCao)).not.toContain('Vỗ tay');
  });

  it('P15: lỗi lạ (ví dụ JSON hỏng) chỉ báo tên loại lỗi, không báo message', () => {
    const baoCao = baoCaoLoi(new SyntaxError('Unexpected token "Vỗ tay" in JSON at position 3'));
    expect(baoCao).toEqual({ ma: 'NOI-BO', tenLoi: 'SyntaxError' });
  });

  it.each([
    ['một chuỗi', 'giọng nói của em'],
    ['undefined', undefined],
    ['đối tượng có name lạ', { name: 'Tên học sinh <b>' }],
    ['Error có name chứa chữ của học sinh', Object.assign(new Error('x'), { name: 'Tên học sinh <b>' })],
  ])('P15: ném %s thì tên loại lỗi là KhongRo', (_moTa, giaTri) => {
    expect(baoCaoLoi(giaTri)).toEqual({ ma: 'NOI-BO', tenLoi: 'KhongRo' });
  });
});
