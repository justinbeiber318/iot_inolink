import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { PHIEN_BAN_TACH_TU } from '../../../src/modules/doc/tach-tu.js';
import { cauThanhDaySo, lapTuDien, type TuDien } from '../../../src/modules/doc/tu-dien.js';

const vecto = (cau: string, tuDien: TuDien): number[] => [...cauThanhDaySo(cau, tuDien).vecto];

describe('BR-V05: lập từ điển từ câu mẫu', () => {
  it('ghi phiên bản bộ tách từ cùng từ điển (BR-V09)', () => {
    expect(lapTuDien(['trời mưa']).phienBanTachTu).toBe(PHIEN_BAN_TACH_TU);
  });

  it('mục xuất hiện ở nhiều câu đứng trước; bằng nhau thì xếp theo mã ký tự', () => {
    const td = lapTuDien(['trời mưa', 'trời nắng', 'trời mưa to']);
    // trời: 3 câu; mưa, trời mưa: 2 câu; còn lại 1 câu.
    expect(td.muc).toEqual(['trời', 'mưa', 'trời mưa', 'mưa to', 'nắng', 'to', 'trời nắng']);
  });

  it('đếm số câu có mục, không đếm số lần lặp trong một câu', () => {
    const td = lapTuDien(['vui vui vui vui', 'buồn', 'buồn ghê']);
    expect(td.muc.indexOf('buồn')).toBeLessThan(td.muc.indexOf('vui'));
  });

  it(`BR-V05: tối đa ${CAU_HINH.doc.tuDienToiDa} mục, giữ các mục xuất hiện nhiều nhất`, () => {
    const cau = Array.from({ length: 3000 }, (_, i) => `chung tu${i}`);
    const td = lapTuDien(cau);
    expect(td.muc).toHaveLength(CAU_HINH.doc.tuDienToiDa);
    expect(td.muc[0]).toBe('chung');
  });

  it('nhận giới hạn riêng', () => {
    expect(lapTuDien(['a b c d'], { toiDa: 2 }).muc).toHaveLength(2);
  });

  it('cùng câu mẫu thì ra cùng từ điển, không phụ thuộc thứ tự câu', () => {
    const cau = ['trời mưa to', 'nắng đẹp quá', 'mưa phùn', 'trời nắng'];
    expect(lapTuDien(cau)).toEqual(lapTuDien([...cau].reverse()));
  });

  it('chữ như __proto__ (thành proto), constructor, toString là mục bình thường, không làm hỏng đối tượng', () => {
    const td = lapTuDien(['__proto__ constructor', 'toString hasOwnProperty']);
    expect(td.muc).toEqual(expect.arrayContaining(['proto', 'constructor', 'tostring', 'proto constructor']));
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
    expect(cauThanhDaySo('constructor', td).cacMuc).toEqual([td.muc.indexOf('constructor')]);
    expect(cauThanhDaySo('valueOf', td).cacMuc).toEqual([]);
  });

  it('câu mẫu toàn dấu câu cho từ điển rỗng', () => {
    expect(lapTuDien(['...', '!!']).muc).toEqual([]);
  });

  it('từ điển không sửa được', () => {
    const td = lapTuDien(['trời mưa']);
    expect(Object.isFrozen(td)).toBe(true);
    expect(Object.isFrozen(td.muc)).toBe(true);
  });
});

describe('BR-V04: câu thành dãy số bằng cùng một hàm cho huấn luyện và đọc thử', () => {
  const td = lapTuDien(['học sinh giỏi', 'học sinh chăm', 'trời mưa']);

  it('dãy số dài bằng từ điển, 1 ở mục có trong câu, 0 ở mục không có', () => {
    const { vecto: v, cacMuc } = cauThanhDaySo('Học sinh chăm', td);
    expect(v).toBeInstanceOf(Float32Array);
    expect(v).toHaveLength(td.muc.length);
    const coMat = td.muc.filter((_, i) => v[i] === 1);
    expect(coMat.sort()).toEqual(['chăm', 'học', 'học sinh', 'sinh', 'sinh chăm'].sort());
    expect(cacMuc.map((i) => td.muc[i]).sort()).toEqual(coMat.sort());
  });

  it('chỉ đánh dấu có hay không, lặp nhiều lần vẫn là 1', () => {
    expect(Math.max(...vecto('học học học', td))).toBe(1);
  });

  it('BR-V04, V.4: câu dựng sẵn và tổ hợp cho cùng dãy số', () => {
    expect(vecto('H\u1ECDc sinh gi\u1ECFi', td)).toEqual(vecto('Ho\u0323c sinh gio\u0309i', td));
  });

  it('BR-V06: câu toàn từ lạ cho dãy số toàn 0 và không có mục nào', () => {
    const { vecto: v, cacMuc } = cauThanhDaySo('xe đạp đỏ', td);
    expect(cacMuc).toEqual([]);
    expect([...v].every((x) => x === 0)).toBe(true);
  });

  it('chữ hoa, dấu câu trong câu mới không làm đổi kết quả', () => {
    expect(vecto('TRỜI... MƯA!!!', td)).toEqual(vecto('trời mưa', td));
  });

  it('các mục trả theo thứ tự trong từ điển, không lặp', () => {
    const { cacMuc } = cauThanhDaySo('sinh học sinh học', td);
    expect(cacMuc).toEqual([...new Set(cacMuc)].sort((a, b) => a - b));
  });
});
