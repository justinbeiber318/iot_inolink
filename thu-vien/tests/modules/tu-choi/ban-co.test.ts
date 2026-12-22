import { describe, expect, it } from 'vitest';
import { datO, kiemTraBanCo, taoBanCo, type BanCo, type LoaiO } from '../../../src/modules/tu-choi/index.js';

/** Vẽ bàn bằng chữ: . trống, # vật cản, X xe, D đích. */
function ve(...dong: string[]): BanCo {
  const ky: Record<string, LoaiO> = { '.': 'trong', '#': 'vat-can', X: 'xe', D: 'dich' };
  return { o: dong.map((d) => [...d].map((c) => ky[c] ?? 'trong')) };
}

describe('BR-C01: lưới từ 5×5 đến 10×10', () => {
  it.each([
    [5, 5],
    [10, 10],
    [6, 8],
  ])('%i×%i hợp lệ', (soHang, soCot) => {
    let ban = taoBanCo(soHang, soCot);
    ban = datO(ban, { hang: 0, cot: 0 }, 'xe');
    ban = datO(ban, { hang: soHang - 1, cot: soCot - 1 }, 'dich');
    expect(kiemTraBanCo(ban).hopLe).toBe(true);
  });

  it.each([
    [4, 5],
    [5, 11],
    [0, 0],
  ])('%i×%i thì báo lỗi', (soHang, soCot) => {
    const loi = kiemTraBanCo({ o: Array.from({ length: soHang }, () => Array<LoaiO>(soCot).fill('trong')) }).loi;
    expect(loi[0]?.ma).toBe('BR-C01');
  });

  it('taoBanCo ngoài giới hạn thì báo lỗi ngay', () => {
    expect(() => taoBanCo(3, 5)).toThrow(expect.objectContaining({ ma: 'BR-C01' }));
  });

  it('các hàng dài khác nhau thì báo lỗi', () => {
    const ban = ve('X....', '.....', '.....', '.....', '...D');
    expect(kiemTraBanCo(ban).loi.map((l) => l.ma)).toContain('BR-C01');
  });
});

describe('BR-C02: đúng 1 xe và 1 đích', () => {
  it.each([
    ['không có xe', ve('.....', '.....', '.....', '.....', '....D'), 'Bàn cờ chưa có xe.'],
    ['không có đích', ve('X....', '.....', '.....', '.....', '.....'), 'Bàn cờ chưa có đích.'],
    ['hai xe', ve('X...X', '.....', '.....', '.....', '....D'), 'Bàn cờ có 2 xe, chỉ được 1.'],
    ['hai đích', ve('X....', '.....', '.....', '.....', 'D...D'), 'Bàn cờ có 2 đích, chỉ được 1.'],
  ])('%s thì báo', (_moTa, ban, thongBao) => {
    expect(kiemTraBanCo(ban).loi).toContainEqual({ ma: 'BR-C02', thongBao });
  });

  it('UC-C1: đặt xe hay đích mới thì cái cũ tự bỏ, luôn chỉ có một', () => {
    let ban = taoBanCo(5, 5);
    ban = datO(ban, { hang: 0, cot: 0 }, 'xe');
    ban = datO(ban, { hang: 2, cot: 2 }, 'xe');
    ban = datO(ban, { hang: 4, cot: 4 }, 'dich');
    ban = datO(ban, { hang: 4, cot: 0 }, 'dich');
    expect(ban.o.flat().filter((o) => o === 'xe')).toHaveLength(1);
    expect(ban.o[2]?.[2]).toBe('xe');
    expect(ban.o[4]?.[0]).toBe('dich');
    expect(ban.o[0]?.[0]).toBe('trong');
  });

  it('UC-C1: datO không sửa bàn cũ, và báo lỗi khi ô nằm ngoài bàn', () => {
    const cu = taoBanCo(5, 5);
    const moi = datO(cu, { hang: 1, cot: 1 }, 'vat-can');
    expect(cu.o[1]?.[1]).toBe('trong');
    expect(moi.o[1]?.[1]).toBe('vat-can');
    expect(() => datO(cu, { hang: 5, cot: 0 }, 'vat-can')).toThrow(expect.objectContaining({ ma: 'UC-C1' }));
  });
});

describe('UC-C3 bước 4: có đường tới đích', () => {
  it('trả đường ngắn nhất, đi 4 hướng, tránh vật cản', () => {
    const ban = ve(
      'X.#...', //
      '..#.#.',
      '..#.#.',
      '....#D',
      '.##.#.',
      '......',
    );
    const ket = kiemTraBanCo(ban);
    expect(ket.hopLe).toBe(true);
    expect(ket.duongDi?.[0]).toEqual({ hang: 0, cot: 0 });
    expect(ket.duongDi?.at(-1)).toEqual({ hang: 3, cot: 5 });
    expect(ket.duongDi).toHaveLength(13); // 12 bước: qua khe hàng 3 rồi vòng xuống hàng cuối
    for (const [i, buoc] of (ket.duongDi ?? []).entries()) {
      const truoc = ket.duongDi?.[i - 1];
      if (truoc) expect(Math.abs(truoc.hang - buoc.hang) + Math.abs(truoc.cot - buoc.cot)).toBe(1);
      expect(ban.o[buoc.hang]?.[buoc.cot]).not.toBe('vat-can');
    }
  });

  it('luồng 4a: tường một lớp chặn kín thì báo và tô các vật cản mà bỏ đi là có đường', () => {
    const ban = ve('X.#..', '..#..', '..#..', '..#..', '..#.D');
    const ket = kiemTraBanCo(ban);
    expect(ket.hopLe).toBe(false);
    expect(ket.loi).toEqual([{ ma: 'UC-C3', thongBao: 'Xe không có đường tới đích. Hãy bỏ bớt vật cản đang chặn.' }]);
    expect(ket.duongDi).toBeNull();
    expect(ket.vatCanChan).toEqual([0, 1, 2, 3, 4].map((hang) => ({ hang, cot: 2 })));
  });

  it('luồng 4a: tường dày, bỏ một cái chưa đủ, thì tô các vật cản bao quanh vùng xe đi được', () => {
    const ban = ve('X.##.', '..##.', '..##.', '..##.', '..##D');
    expect(kiemTraBanCo(ban).vatCanChan).toEqual([0, 1, 2, 3, 4].map((hang) => ({ hang, cot: 2 })));
  });

  it('luồng 4a: xe bị vây bốn phía thì tô đúng bốn vật cản đó', () => {
    const ban = ve('.#...', '#X#..', '.#...', '.....', '....D');
    expect(kiemTraBanCo(ban).vatCanChan).toEqual([
      { hang: 0, cot: 1 },
      { hang: 1, cot: 0 },
      { hang: 1, cot: 2 },
      { hang: 2, cot: 1 },
    ]);
  });

  it('bàn có đường thì không có vật cản nào bị tô', () => {
    expect(kiemTraBanCo(ve('X....', '.###.', '.....', '.....', '....D')).vatCanChan).toEqual([]);
  });

  it('thiếu xe hay đích thì không tìm đường', () => {
    const ket = kiemTraBanCo(ve('.....', '.....', '.....', '.....', '....D'));
    expect(ket.duongDi).toBeNull();
    expect(ket.loi.map((l) => l.ma)).toEqual(['BR-C02']);
  });
});
