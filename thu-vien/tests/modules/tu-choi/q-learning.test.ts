import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import {
  chayThu,
  huanLuyenQ,
  kiemTraBanCo,
  luatMacDinh,
  soBuocToiDa,
  thamSoMacDinh,
  type BanCo,
  type LoaiO,
  type Luot,
} from '../../../src/modules/tu-choi/index.js';

function ve(...dong: string[]): BanCo {
  const ky: Record<string, LoaiO> = { '.': 'trong', '#': 'vat-can', X: 'xe', D: 'dich' };
  return { o: dong.map((d) => [...d].map((c) => ky[c] ?? 'trong')) };
}
const BAN_6x6 = ve('X.#...', '..#.#.', '..#.#.', '....#D', '.##.#.', '......');
/** Bàn 10×10 đường dài (23 bước), loại bàn P3 nói phạt −10 làm xe chọn đâm. */
const BAN_DAI = ve(
  'X.#.......',
  '..#.####..',
  '..#.#..#..',
  '..#.#.##..',
  '..#.#.#...',
  '..#...#.##',
  '..#####.#.',
  '..#.....#.',
  '..#.###.#D',
  '......#...',
);
/** Bàn xoắn ốc, đích ở giữa: xe phải đi vòng xa. */
const BAN_XOAN = ve(
  'X.........',
  '.########.',
  '.#......#.',
  '.#.####.#.',
  '.#.#D.#.#.',
  '.#.#..#.#.',
  '.#.#.##.#.',
  '.#........',
  '.#########',
  '..........',
);
const ngan = (ban: BanCo) => (kiemTraBanCo(ban).duongDi?.length ?? 0) - 1;

describe('BR-C04, P33: mỗi lượt có giới hạn số bước', () => {
  it('bằng 2 × số ô', () => {
    expect(soBuocToiDa(ve('X....', '.....', '.....', '.....', '....D'))).toBe(50);
    expect(soBuocToiDa(BAN_DAI)).toBe(200);
  });
});

describe('P4: tham số mặc định', () => {
  it('200 lượt cho bàn tới 6×6, 500 cho bàn lớn hơn; alpha 0,5, gamma 0,95, epsilon 1 về 0,05', () => {
    expect(thamSoMacDinh(BAN_6x6, 7)).toEqual({ soLuot: 200, alpha: 0.5, gamma: 0.95, epsilonDau: 1, epsilonCuoi: 0.05, hatGiong: 7 });
    expect(thamSoMacDinh(ve('X......', '.......', '.......', '.......', '.......', '......D'), 7).soLuot).toBe(500);
    expect(luatMacDinh()).toEqual({ toiDich: 10, moiBuoc: -1, dam: -50 });
  });
});

describe('BR-C03, P5, BR-C05: luật điểm, kết thúc lượt, độ tò mò giảm dần', () => {
  const cacLuot: Luot[] = [];
  const cacEpsilon: number[] = [];
  const ban = ve('X....', '.#...', '...#.', '.#...', '....D');
  const ket = huanLuyenQ(ban, luatMacDinh(), { ...thamSoMacDinh(ban, 3), soLuot: 120 }, {
    khiXongLuot: (luot, epsilon) => {
      cacLuot.push(luot);
      cacEpsilon.push(epsilon);
    },
  });

  it('báo đủ từng lượt, có đường đi để vẽ hoạt ảnh và tổng điểm để vẽ biểu đồ', () => {
    expect(cacLuot).toHaveLength(120);
    expect(ket.tongDiemMoiLuot).toEqual(cacLuot.map((l) => l.tongDiem));
  });

  it('BR-C03: tổng điểm = −1 mỗi bước đi được, +10 khi tới đích, −50 khi đâm', () => {
    for (const l of cacLuot) {
      const soBuoc = l.huong.length;
      const cuoi = { 'toi-dich': 10, dam: -50, 'het-buoc': -1 }[l.ketThuc];
      expect(l.tongDiem).toBe((soBuoc - 1) * -1 + cuoi);
    }
  });

  it('P5: đi ra ngoài bàn tính như đâm vật cản, lượt kết thúc, xe đứng yên', () => {
    const raNgoai = cacLuot.filter((l) => {
      const o = l.duong.at(-1);
      const h = l.huong.at(-1);
      if (l.ketThuc !== 'dam' || o === undefined || h === undefined) return false;
      return (h === 'len' && o.hang === 0) || (h === 'trai' && o.cot === 0) || (h === 'xuong' && o.hang === 4) || (h === 'phai' && o.cot === 4);
    });
    expect(raNgoai.length).toBeGreaterThan(0);
    for (const l of cacLuot.filter((x) => x.ketThuc === 'dam')) expect(l.duong).toHaveLength(l.huong.length);
  });

  it('đường đi mỗi bước sang ô kề, không qua vật cản; tới đích thì ô cuối là đích', () => {
    for (const l of cacLuot) {
      for (const [i, o] of l.duong.entries()) {
        expect(ban.o[o.hang]?.[o.cot]).not.toBe('vat-can');
        const truoc = l.duong[i - 1];
        if (truoc) expect(Math.abs(truoc.hang - o.hang) + Math.abs(truoc.cot - o.cot)).toBe(1);
      }
      if (l.ketThuc === 'toi-dich') expect(l.duong.at(-1)).toEqual({ hang: 4, cot: 4 });
      if (l.ketThuc === 'het-buoc') expect(l.huong).toHaveLength(soBuocToiDa(ban));
    }
  });

  it('BR-C05, P33: độ tò mò giảm dần từ 1, về 0,05 ở nửa số lượt rồi giữ', () => {
    expect(cacEpsilon[0]).toBe(1);
    expect(cacEpsilon[29]).toBeCloseTo(1 - 0.95 * (29 / 59.5), 12);
    expect(cacEpsilon[60]).toBeCloseTo(0.05, 12);
    expect(cacEpsilon.at(-1)).toBeCloseTo(0.05, 12);
    for (let i = 1; i < cacEpsilon.length; i++) expect(cacEpsilon[i]).toBeLessThanOrEqual(cacEpsilon[i - 1] ?? 1);
  });
});

describe('BA 8.4, P3: học xong thì chạy thử đi đường ngắn nhất', () => {
  it('bàn mẫu 6×6 có vật cản', () => {
    const ket = huanLuyenQ(BAN_6x6, luatMacDinh(), thamSoMacDinh(BAN_6x6, 11));
    const thu = chayThu(BAN_6x6, ket.bangQ, luatMacDinh());
    expect(thu.ketThuc).toBe('toi-dich');
    expect(thu.huong).toHaveLength(ngan(BAN_6x6));
  });

  it.each([
    ['10×10 đường dài', BAN_DAI],
    ['10×10 xoắn ốc', BAN_XOAN],
  ] as const)('P3: bàn %s (từ 23 bước), 10 hạt giống đều đi đường ngắn nhất', (_ten, ban) => {
    expect(ngan(ban)).toBeGreaterThanOrEqual(23);
    for (let hatGiong = 1; hatGiong <= 10; hatGiong++) {
      const thu = chayThu(ban, huanLuyenQ(ban, luatMacDinh(), thamSoMacDinh(ban, hatGiong)).bangQ, luatMacDinh());
      expect([thu.ketThuc, thu.huong.length]).toEqual(['toi-dich', ngan(ban)]);
    }
  });
});

describe('quy tắc 5: chạy thử dùng epsilon 0 và vẫn giới hạn số bước', () => {
  it('bảng Q toàn số 0 thì xe không đi vòng mãi', () => {
    const ket = huanLuyenQ(BAN_6x6, luatMacDinh(), { ...thamSoMacDinh(BAN_6x6, 1), soLuot: 1 });
    const trong = { ...ket.bangQ, gia: new Float64Array(ket.bangQ.gia.length) };
    const thu = chayThu(BAN_6x6, trong, luatMacDinh());
    expect(thu.huong.length).toBeLessThanOrEqual(soBuocToiDa(BAN_6x6));
    expect(thu.ketThuc).not.toBe('toi-dich');
  });

  it('chạy thử hai lần ra cùng một đường', () => {
    const ket = huanLuyenQ(BAN_6x6, luatMacDinh(), thamSoMacDinh(BAN_6x6, 5));
    expect(chayThu(BAN_6x6, ket.bangQ, luatMacDinh())).toEqual(chayThu(BAN_6x6, ket.bangQ, luatMacDinh()));
  });
});

describe('P8: cùng bàn, luật, tham số, hạt giống thì kết quả giống hệt', () => {
  it('bảng Q và điểm từng lượt trùng khớp', () => {
    const a = huanLuyenQ(BAN_6x6, luatMacDinh(), thamSoMacDinh(BAN_6x6, 99));
    const b = huanLuyenQ(BAN_6x6, luatMacDinh(), thamSoMacDinh(BAN_6x6, 99));
    expect([...a.bangQ.gia]).toEqual([...b.bangQ.gia]);
    expect(a.tongDiemMoiLuot).toEqual(b.tongDiemMoiLuot);
  });
});

describe('P12: huấn luyện tiếp từ bảng Q cũ', () => {
  it('dùng bảng cũ làm điểm xuất phát, không sửa bảng cũ', () => {
    const lan1 = huanLuyenQ(BAN_6x6, luatMacDinh(), { ...thamSoMacDinh(BAN_6x6, 4), soLuot: 30 });
    const banSao = [...lan1.bangQ.gia];
    const lan2 = huanLuyenQ(BAN_6x6, luatMacDinh(), { ...thamSoMacDinh(BAN_6x6, 4), soLuot: 30 }, { bangQBanDau: lan1.bangQ });
    expect([...lan1.bangQ.gia]).toEqual(banSao);
    expect([...lan2.bangQ.gia]).not.toEqual(banSao);
  });

  it('bảng Q khác kích thước bàn thì báo lỗi', () => {
    const nho = huanLuyenQ(ve('X....', '.....', '.....', '.....', '....D'), luatMacDinh(), { ...thamSoMacDinh(BAN_6x6, 1), soLuot: 1 });
    expect(() => huanLuyenQ(BAN_6x6, luatMacDinh(), thamSoMacDinh(BAN_6x6, 1), { bangQBanDau: nho.bangQ })).toThrow(
      expect.objectContaining({ ma: 'UC-C3' }),
    );
  });
});

describe('NFR-04: dừng được giữa chừng', () => {
  it('bấm Dừng thì ném DA-DUNG', () => {
    const dieuKhien = new AbortController();
    expect(() =>
      huanLuyenQ(BAN_6x6, luatMacDinh(), thamSoMacDinh(BAN_6x6, 1), {
        tinHieuDung: dieuKhien.signal,
        khiXongLuot: (_l, _e, so) => so === 5 && dieuKhien.abort(),
      }),
    ).toThrow(expect.objectContaining({ ma: 'DA-DUNG' }));
  });
});

describe('UC-K1: kiểm tra trước khi huấn luyện', () => {
  it.each([
    ['UC-C2', 'điểm không phải số', { toiDich: Number.NaN, moiBuoc: -1, dam: -50 }, {}],
    ['UC-C2', 'điểm quá lớn', { toiDich: 1e6, moiBuoc: -1, dam: -50 }, {}],
    ['UC-C3', 'tốc độ học 0', luatMacDinh(), { alpha: 0 }],
    ['UC-C3', 'gamma bằng 1', luatMacDinh(), { gamma: 1 }],
    ['UC-C3', 'số lượt 0', luatMacDinh(), { soLuot: 0 }],
    ['UC-C3', 'số lượt quá nhiều', luatMacDinh(), { soLuot: CAU_HINH.tuChoi.soLuotToiDa + 1 }],
    ['UC-C3', 'epsilon cuối lớn hơn đầu', luatMacDinh(), { epsilonDau: 0.1, epsilonCuoi: 0.5 }],
  ])('%s: %s', (ma, _moTa, luat, them) => {
    expect(() => huanLuyenQ(BAN_6x6, luat, { ...thamSoMacDinh(BAN_6x6, 1), ...them })).toThrow(expect.objectContaining({ ma }));
  });

  it('bàn cờ không có đường thì báo lỗi của bàn cờ', () => {
    const ban = ve('X.#..', '..#..', '..#..', '..#..', '..#.D');
    expect(() => huanLuyenQ(ban, luatMacDinh(), thamSoMacDinh(ban, 1))).toThrow(expect.objectContaining({ ma: 'UC-C3' }));
  });
});
