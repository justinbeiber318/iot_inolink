import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  danhGiaCay,
  doQuanTrongCot,
  doQuanTrongDacTrung,
  huanLuyenCay,
  maHoaDong,
  xayCay,
  type BangDuDoan,
  type CayQuyetDinh,
  type CotDauVao,
  type NutCay,
} from '../../../src/modules/du-doan/index.js';

/** Gốc chia cột 0 (trái thuần A); bên phải chia tiếp cột `cotSau`. */
function cayMau(cotSau: number): NutCay {
  return {
    loai: 'chia',
    dacTrung: 0,
    nguong: 0.5,
    soMau: [5, 3],
    trai: { loai: 'la', soMau: [4, 0] },
    phai: {
      loai: 'chia',
      dacTrung: cotSau,
      nguong: 0.5,
      soMau: [1, 3],
      trai: { loai: 'la', soMau: [0, 3] },
      phai: { loai: 'la', soMau: [1, 0] },
    },
  };
}

const COT_SO: CotDauVao[] = [
  { ten: 'Mây', kieu: 'so' },
  { ten: 'Gió', kieu: 'so' },
];

function cayVoi(cotVao: CotDauVao[], goc: NutCay): CayQuyetDinh {
  return { cotVao, dacTrung: [], lop: ['A', 'B'], doSau: 3, goc };
}

describe('UC-D3 bước 5: độ chính xác và bảng đúng/sai', () => {
  const bang: BangDuDoan = {
    cotVao: COT_SO,
    x: [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 0],
    ],
    y: ['A', 'A', 'B', 'A'],
    lop: ['A', 'B'],
    soDongTrongFile: [2, 3, 5, 6],
  };

  it('UC-D3: độ chính xác là số dòng kiểm tra đoán đúng chia cho số dòng kiểm tra', () => {
    const kq = danhGiaCay(bang, { cay: cayVoi(COT_SO, cayMau(1)), hoc: [3], kiemTra: [0, 1, 2] });
    expect(kq.soDongKiemTra).toBe(3);
    expect(kq.soDung).toBe(1);
    expect(kq.doChinhXac).toBeCloseTo(1 / 3, 12);
  });

  it('UC-D3: bảng đúng/sai có từng dòng kiểm tra theo số dòng trong file, và bảng nhầm lẫn thật × đoán', () => {
    const kq = danhGiaCay(bang, { cay: cayVoi(COT_SO, cayMau(1)), hoc: [], kiemTra: [0, 1, 2, 3] });
    expect(kq.dong).toEqual([
      { soDongTrongFile: 2, that: 'A', doan: 'A', dung: true },
      { soDongTrongFile: 3, that: 'A', doan: 'B', dung: false },
      { soDongTrongFile: 5, that: 'B', doan: 'A', dung: false },
      { soDongTrongFile: 6, that: 'A', doan: 'B', dung: false },
    ]);
    expect(kq.lop).toEqual(['A', 'B']);
    expect(kq.maTranNham).toEqual([
      [1, 2],
      [1, 0],
    ]);
  });

  it('UC-D3: không có dòng nào để kiểm tra thì độ chính xác là null, không chia cho 0', () => {
    const kq = danhGiaCay(bang, { cay: cayVoi(COT_SO, cayMau(1)), hoc: [0, 1, 2, 3], kiemTra: [] });
    expect([kq.soDongKiemTra, kq.doChinhXac, kq.dong]).toEqual([0, null, []]);
    expect(kq.maTranNham).toEqual([
      [0, 0],
      [0, 0],
    ]);
  });

  it('UC-D3: huấn luyện xong đánh giá được ngay trên đúng phần đã giấu', () => {
    const x = Array.from({ length: 40 }, (_, i) => [i % 10, Math.floor(i / 10)]);
    const lon: BangDuDoan = {
      cotVao: COT_SO,
      x,
      y: x.map(([a]) => ((a ?? 0) < 5 ? 'A' : 'B')),
      lop: ['A', 'B'],
      soDongTrongFile: x.map((_, i) => i + 2),
    };
    const ketQua = huanLuyenCay(lon, { hatGiong: 9 });
    const kq = danhGiaCay(lon, ketQua);
    expect(kq.soDongKiemTra).toBe(ketQua.kiemTra.length);
    expect(kq.dong.map((d) => d.soDongTrongFile)).toEqual(ketQua.kiemTra.map((i) => i + 2));
    expect(kq.maTranNham.flat().reduce((a, b) => a + b, 0)).toBe(kq.soDongKiemTra);
    expect(kq.doChinhXac).toBe(1);
  });
});

describe('UC-D3 bước 5: mức độ quan trọng của từng cột', () => {
  it('UC-D3: tính theo mức Gini giảm ở mỗi nút, cộng lại bằng 1', () => {
    // Gốc: 8 × 30/64 − 4 × 0 − 4 × 6/16 = 2,25; nút phải: 4 × 6/16 = 1,5; tổng 3,75.
    const ra = doQuanTrongDacTrung(cayMau(1), 2);
    expect(ra[0]).toBeCloseTo(0.6, 12);
    expect(ra[1]).toBeCloseTo(0.4, 12);
  });

  it('UC-D3: cột chữ cộng gộp các cột one-hot về đúng tên cột', () => {
    const cotVao: CotDauVao[] = [
      { ten: 'Trời', kieu: 'chu', giaTri: ['Mưa', 'Nắng', 'Âm u'] },
      { ten: 'Gió', kieu: 'so' },
    ];
    const ra = doQuanTrongCot(cayVoi(cotVao, cayMau(2)));
    expect(ra.map((c) => c.cot)).toEqual(['Trời', 'Gió']);
    expect(ra[0]?.giaTri).toBeCloseTo(1, 12);
    expect(ra[1]?.giaTri).toBe(0);
  });

  it('UC-D3: cây chỉ có một lá thì cột nào cũng 0', () => {
    expect(doQuanTrongDacTrung({ loai: 'la', soMau: [2, 2] }, 3)).toEqual([0, 0, 0]);
  });
});

interface CaDoiChieu {
  readonly ten: string;
  readonly doSau: number;
  readonly cotVao: CotDauVao[];
  readonly x: (number | string)[][];
  readonly y: number[];
  readonly lop: string[];
  readonly chiSoHoc: number[];
  readonly cacCay: unknown[];
  readonly doQuanTrong: number[][];
}

const DOI_CHIEU = JSON.parse(
  readFileSync(new URL('../../du-lieu/doi-chieu-cay.json', import.meta.url), 'utf8'),
) as { ca: CaDoiChieu[] };

/** Cấu trúc cây theo cách script Python ghi, để tìm cây scikit-learn trùng với cây TypeScript. */
function cauTruc(nut: NutCay): unknown {
  if (nut.loai === 'la') return { la: true };
  return { dacTrung: nut.dacTrung, nguong: nut.nguong, trai: cauTruc(nut.trai), phai: cauTruc(nut.phai) };
}

describe('UC-D3: độ quan trọng khớp feature_importances_ của scikit-learn', () => {
  it.each(DOI_CHIEU.ca.map((c) => [c.ten, c] as const))('UC-D3: %s', (_ten, ca) => {
    const x = ca.chiSoHoc.map((i) => maHoaDong(ca.cotVao, ca.x[i] ?? []));
    const goc = xayCay(
      x,
      ca.chiSoHoc.map((i) => ca.y[i] ?? -1),
      ca.lop.length,
      ca.doSau,
    );
    const viTri = ca.cacCay.findIndex((c) => JSON.stringify(c) === JSON.stringify(cauTruc(goc)));
    expect(viTri).toBeGreaterThanOrEqual(0);
    const mau = ca.doQuanTrong[viTri] ?? [];
    const ra = doQuanTrongDacTrung(goc, x[0]?.length ?? 0);
    expect(ra).toHaveLength(mau.length);
    ra.forEach((v, i) => expect(Math.abs(v - (mau[i] ?? Number.NaN))).toBeLessThan(1e-12));
  });
});
