import { describe, expect, it } from 'vitest';
import {
  CAC_HUONG,
  banDoTriNho,
  canhBaoBanDaDoi,
  chayThu,
  datO,
  huanLuyenQ,
  luatMacDinh,
  soSanhBan,
  thamSoMacDinh,
  type BanCo,
  type LoaiO,
} from '../../../src/modules/tu-choi/index.js';

function ve(...dong: string[]): BanCo {
  const ky: Record<string, LoaiO> = { '.': 'trong', '#': 'vat-can', X: 'xe', D: 'dich' };
  return { o: dong.map((d) => [...d].map((c) => ky[c] ?? 'trong')) };
}
const BAN = ve('X.#...', '..#.#.', '..#.#.', '....#D', '.##.#.', '......');
const hoc = (ban: BanCo, soLuot?: number) =>
  huanLuyenQ(ban, luatMacDinh(), { ...thamSoMacDinh(ban, 11), ...(soLuot ? { soLuot } : {}) }).bangQ;

describe('UC-C4, BA 8.4: bản đồ trí nhớ hiện đúng hướng có điểm cao nhất của từng ô', () => {
  const bangQ = hoc(BAN);
  const banDo = banDoTriNho(BAN, bangQ);

  it('mỗi ô đi được có mũi tên là hướng điểm cao nhất, điểm là điểm cao nhất đó', () => {
    for (const [hang, dong] of BAN.o.entries()) {
      for (const [cot, loai] of dong.entries()) {
        const o = banDo[hang]?.[cot];
        if (loai === 'vat-can' || loai === 'dich') {
          expect(o).toEqual({ huong: null, diem: null });
          continue;
        }
        const goc = (hang * 6 + cot) * 4;
        const q = CAC_HUONG.map((_h, a) => bangQ.gia[goc + a] ?? 0);
        if (q.every((x) => x === 0)) {
          expect(o).toEqual({ huong: null, diem: null }); // chưa học ô này
          continue;
        }
        const max = Math.max(...q);
        expect(o?.diem).toBe(max);
        expect(o?.huong).toBe(CAC_HUONG[q.indexOf(max)]);
      }
    }
  });

  it('đi theo mũi tên từ xe đúng là đường xe chạy thử', () => {
    const thu = chayThu(BAN, bangQ, luatMacDinh());
    for (const [i, o] of thu.duong.slice(0, -1).entries()) expect(banDo[o.hang]?.[o.cot]?.huong).toBe(thu.huong[i]);
  });

  it('bảng có kích thước bàn khác thì báo lỗi', () => {
    expect(() => banDoTriNho(ve('X....', '.....', '.....', '.....', '....D'), bangQ)).toThrow(
      expect.objectContaining({ ma: 'UC-C4' }),
    );
  });
});

describe('UC-C5 luồng 7a: bàn cờ đổi sau khi huấn luyện', () => {
  it('bàn y nguyên thì không cảnh báo', () => {
    expect(soSanhBan(BAN, BAN)).toEqual({ khacKichThuoc: false, oDaDoi: [] });
    expect(canhBaoBanDaDoi(BAN, BAN)).toBeNull();
  });

  it('dời vật cản thì chỉ ra các ô đã đổi và gợi ý huấn luyện tiếp', () => {
    let moi = datO(BAN, { hang: 0, cot: 2 }, 'trong');
    moi = datO(moi, { hang: 5, cot: 3 }, 'vat-can');
    expect(soSanhBan(BAN, moi)).toEqual({
      khacKichThuoc: false,
      oDaDoi: [
        { hang: 0, cot: 2 },
        { hang: 5, cot: 3 },
      ],
    });
    expect(canhBaoBanDaDoi(BAN, moi)).toEqual({
      ma: 'UC-C5',
      thongBao: 'Bàn cờ đã đổi 2 ô sau lần huấn luyện. Sổ ghi nhớ cũ có thể không còn đúng, hãy huấn luyện tiếp.',
    });
  });

  it('đổi kích thước thì báo phải huấn luyện lại từ đầu', () => {
    const moi = ve('X......', '.......', '.......', '.......', '.......', '......D');
    expect(soSanhBan(BAN, moi).khacKichThuoc).toBe(true);
    expect(canhBaoBanDaDoi(BAN, moi)?.thongBao).toMatch(/huấn luyện lại từ đầu/);
  });

  it('BA 7a: dời vật cản xong, huấn luyện tiếp từ sổ cũ thì xe lại tới đích', () => {
    const bangQ = hoc(BAN);
    // Chặn khe ở hàng 3 (cột 2): đường cũ không còn đi được.
    const moi = datO(BAN, { hang: 3, cot: 2 }, 'vat-can');
    const tiep = huanLuyenQ(moi, luatMacDinh(), thamSoMacDinh(moi, 12), { bangQBanDau: bangQ }).bangQ;
    expect(chayThu(moi, tiep, luatMacDinh()).ketThuc).toBe('toi-dich');
  });
});
