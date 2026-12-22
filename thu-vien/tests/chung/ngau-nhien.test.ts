import { describe, expect, it } from 'vitest';
import { taoHatGiong, taoNgauNhien } from '../../src/chung/ngau-nhien.js';

describe('quy tắc 3, P8: bộ sinh số có hạt giống', () => {
  it('cùng hạt giống thì ra cùng dãy số, trên mọi máy', () => {
    const a = taoNgauNhien(42);
    const b = taoNgauNhien(42);
    const dayA = Array.from({ length: 5 }, () => a());
    expect(Array.from({ length: 5 }, () => b())).toEqual(dayA);
    // Giá trị cố định: đổi thuật toán sinh số là làm hỏng bài đã lưu, test phải đỏ.
    expect(dayA[0]).toBeCloseTo(0.6011037519201636, 15);
  });

  it('khác hạt giống thì khác dãy, mọi số nằm trong [0, 1)', () => {
    const a = taoNgauNhien(1);
    const b = taoNgauNhien(2);
    const so = Array.from({ length: 1000 }, () => a());
    expect(so.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(b()).not.toBe(taoNgauNhien(1)());
  });

  it('hạt giống mới là số nguyên 32 bit', () => {
    const h = taoHatGiong();
    expect(Number.isInteger(h) && h >= 0 && h < 2 ** 32).toBe(true);
  });
});
