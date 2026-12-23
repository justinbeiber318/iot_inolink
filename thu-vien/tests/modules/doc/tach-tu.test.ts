import { describe, expect, it } from 'vitest';
import { chuanHoaCau, PHIEN_BAN_TACH_TU, tachTu } from '../../../src/modules/doc/tach-tu.js';

// "Học sinh" gõ kiểu dựng sẵn (mỗi chữ có dấu là một mã) và kiểu tổ hợp (chữ gốc + dấu rời).
const DUNG_SAN = 'H\u1ECDc sinh gi\u1ECFi';
const TO_HOP = 'Ho\u0323c sinh gio\u0309i';

describe('BR-V04: chuẩn hóa câu', () => {
  it('BR-V04, V.4: câu gõ kiểu dựng sẵn và kiểu tổ hợp ra cùng một chuỗi (NFC)', () => {
    expect(DUNG_SAN).not.toBe(TO_HOP);
    expect(chuanHoaCau(DUNG_SAN)).toBe(chuanHoaCau(TO_HOP));
    expect(chuanHoaCau(TO_HOP)).toBe('học sinh giỏi');
  });

  it('đổi chữ thường, giữ dấu tiếng Việt kể cả Đ', () => {
    expect(chuanHoaCau('ĐỘI TUYỂN Việt Nam')).toBe('đội tuyển việt nam');
  });

  it('bỏ dấu câu và ký hiệu, gộp khoảng trắng, cắt hai đầu', () => {
    expect(chuanHoaCau('  Trời   mưa!!! Hôm nay, (lạnh)... :)  ')).toBe('trời mưa hôm nay lạnh');
    expect(chuanHoaCau('a-b/c_d"e\'f')).toBe('a b c d e f');
  });

  it('giữ chữ số', () => {
    expect(chuanHoaCau('Năm 2026 có 365 ngày')).toBe('năm 2026 có 365 ngày');
  });

  it('khoảng trắng lạ (xuống dòng, tab, khoảng trắng không ngắt) coi như khoảng trắng', () => {
    expect(chuanHoaCau('trời\nmưa\tto\u00A0lắm')).toBe('trời mưa to lắm');
  });

  it('ký tự ẩn (zero-width, BOM) bị bỏ, không tách đôi một tiếng', () => {
    expect(chuanHoaCau('\uFEFFhọ\u200Bc si\u200Dnh')).toBe('học sinh');
  });

  it('câu chỉ có dấu câu thành chuỗi rỗng', () => {
    expect(chuanHoaCau('?!... ---')).toBe('');
    expect(chuanHoaCau('')).toBe('');
  });

  it('gõ không dấu là chữ khác với có dấu (giới hạn đã biết ở V.2)', () => {
    expect(chuanHoaCau('hoc sinh')).not.toBe(chuanHoaCau('học sinh'));
  });
});

describe('BR-V04, P17: tách tiếng và cặp hai tiếng', () => {
  it('trả từng tiếng rồi các cặp hai tiếng liền nhau, theo thứ tự trong câu', () => {
    expect(tachTu('Học sinh học bài')).toEqual(['học', 'sinh', 'học', 'bài', 'học sinh', 'sinh học', 'học bài']);
  });

  it('câu một tiếng chỉ có một mục, câu rỗng không có mục nào', () => {
    expect(tachTu('Tốt!')).toEqual(['tốt']);
    expect(tachTu('...')).toEqual([]);
  });

  it('dấu câu giữa hai tiếng không chặn cặp: chuẩn hóa trước rồi mới ghép', () => {
    expect(tachTu('thời, tiết')).toContain('thời tiết');
  });

  it('BR-V04: dựng sẵn và tổ hợp ra cùng danh sách mục', () => {
    expect(tachTu(DUNG_SAN)).toEqual(tachTu(TO_HOP));
  });

  it('có phiên bản để lưu kèm mô hình (BR-V09)', () => {
    expect(PHIEN_BAN_TACH_TU).toBe(1);
  });
});
