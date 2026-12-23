import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import {
  chiaHocKiemTra,
  duDoanCay,
  huanLuyenCay,
  maHoaCot,
  maHoaDong,
  xacSuatCay,
  xayCay,
  type BangDuDoan,
  type CotDauVao,
  type NutCay,
} from '../../../src/modules/du-doan/index.js';

function doSauCua(nut: NutCay): number {
  return nut.loai === 'la' ? 0 : 1 + Math.max(doSauCua(nut.trai), doSauCua(nut.phai));
}

function loiCua(chay: () => unknown): LoiHuanLuyenMay {
  try {
    chay();
  } catch (e) {
    if (e instanceof LoiHuanLuyenMay) return e;
    throw e;
  }
  throw new Error('không ném lỗi');
}

/** Bảng có x0 tăng dần, lớp đổi theo từng khúc: cây sâu hơn thì tách được nhiều khúc hơn. */
function bangKhuc(soDong: number): BangDuDoan {
  const x = Array.from({ length: soDong }, (_, i) => [i]);
  const y = x.map(([v]) => (Math.floor((v ?? 0) / 3) % 2 === 0 ? 'A' : 'B'));
  return { cotVao: [{ ten: 'x0', kieu: 'so' }], x, y, lop: ['A', 'B'], soDongTrongFile: x.map((_, i) => i + 2) };
}

describe('mã hóa dòng', () => {
  const cotVao: CotDauVao[] = [
    { ten: 'Nhiệt độ', kieu: 'so' },
    { ten: 'Trời', kieu: 'chu', giaTri: ['Mưa', 'Nắng', 'Âm u'] },
  ];

  it('cột chữ mã hóa one-hot theo thứ tự giá trị, cột số giữ nguyên', () => {
    expect(maHoaCot(cotVao)).toEqual([
      { cot: 'Nhiệt độ', kieu: 'so' },
      { cot: 'Trời', kieu: 'chu', giaTri: 'Mưa' },
      { cot: 'Trời', kieu: 'chu', giaTri: 'Nắng' },
      { cot: 'Trời', kieu: 'chu', giaTri: 'Âm u' },
    ]);
    expect(maHoaDong(cotVao, [30, 'Nắng'])).toEqual([30, 0, 1, 0]);
  });

  it('số làm tròn về float32 như scikit-learn', () => {
    expect(maHoaDong(cotVao, [25.1, 'Mưa'])[0]).toBe(Math.fround(25.1));
  });
});

describe('BR-D05: chia 80/20 cố định theo hạt giống', () => {
  const y = Array.from({ length: 50 }, (_, i) => (i < 30 ? 0 : i < 45 ? 1 : 2));

  it('BR-D05: cùng hạt giống thì cùng cách chia, khác hạt giống thì khác', () => {
    expect(chiaHocKiemTra(y, 3, 7)).toEqual(chiaHocKiemTra(y, 3, 7));
    expect(chiaHocKiemTra(y, 3, 7).kiemTra).not.toEqual(chiaHocKiemTra(y, 3, 8).kiemTra);
  });

  it('BR-D05: giấu 20% mỗi lớp, phủ hết dòng, không dòng nào nằm cả hai bên', () => {
    const { hoc, kiemTra } = chiaHocKiemTra(y, 3, 7);
    expect(kiemTra).toHaveLength(6 + 3 + 1);
    expect([...hoc, ...kiemTra].sort((a, b) => a - b)).toEqual(y.map((_, i) => i));
    for (const lop of [0, 1, 2]) {
      const soKiem = kiemTra.filter((i) => y[i] === lop).length;
      const soCua = y.filter((v) => v === lop).length;
      expect(soKiem).toBe(Math.round(soCua * CAU_HINH.duDoan.tiLeKiemTra));
    }
    expect(hoc).toEqual([...hoc].sort((a, b) => a - b));
  });

  it('BR-D05: lớp chỉ có 1 dòng vẫn ở lại tập học', () => {
    const it2 = [0, 0, 0, 0, 0, 1];
    const { hoc } = chiaHocKiemTra(it2, 2, 1);
    expect(hoc).toContain(5);
  });

  it('BR-D05: huấn luyện lại cùng dữ liệu, cùng hạt giống cho cùng cây', () => {
    const bang = bangKhuc(40);
    expect(huanLuyenCay(bang, { hatGiong: 3 })).toEqual(huanLuyenCay(bang, { hatGiong: 3 }));
  });
});

describe('BR-D04: độ sâu cây', () => {
  it('BR-D04: mặc định sâu 3, chọn 4 thì sâu được 4', () => {
    const bang = bangKhuc(60);
    expect(doSauCua(huanLuyenCay(bang, { hatGiong: 1 }).cay.goc)).toBe(CAU_HINH.duDoan.doSauMacDinh);
    expect(doSauCua(huanLuyenCay(bang, { hatGiong: 1, doSau: 4 }).cay.goc)).toBe(4);
  });

  it.each([0, 5, 2.5, Number.NaN])('BR-D04: độ sâu %s bị từ chối', (doSau) => {
    const loi = loiCua(() => huanLuyenCay(bangKhuc(30), { hatGiong: 1, doSau }));
    expect(loi.ma).toBe('BR-D04');
    expect(loi.thongBao).toContain('4');
  });

  it('BR-D04: nút đã thuần một lớp thì dừng, không chia tiếp', () => {
    const goc = xayCay([[1], [2], [3], [10], [11]], [0, 0, 0, 1, 1], 2, 4);
    expect(goc).toEqual({
      loai: 'chia',
      dacTrung: 0,
      nguong: 6.5,
      soMau: [3, 2],
      trai: { loai: 'la', soMau: [3, 0] },
      phai: { loai: 'la', soMau: [0, 2] },
    });
  });
});

describe('cách chia theo Gini', () => {
  it('chọn cột làm Gini giảm nhiều nhất, nhánh trái là x <= ngưỡng', () => {
    // Cột 0 lẫn lộn, cột 1 tách sạch.
    const x = [
      [1, 0],
      [2, 0],
      [1, 5],
      [2, 5],
    ];
    const goc = xayCay(x, [0, 0, 1, 1], 2, 1);
    expect(goc.loai === 'chia' && [goc.dacTrung, goc.nguong]).toEqual([1, 2.5]);
    expect(xacSuatCay(goc, [9, 2.5])).toEqual([1, 0]);
    expect(xacSuatCay(goc, [9, 2.6])).toEqual([0, 1]);
  });

  it('hai cách chia tốt ngang nhau thì lấy cột đứng trước', () => {
    const goc = xayCay([[0, 0], [1, 1]], [0, 1], 2, 1);
    expect(goc.loai === 'chia' && goc.dacTrung).toBe(0);
  });

  it('cột hằng số không bao giờ được dùng để chia; mọi cột hằng thì cây chỉ có lá', () => {
    const goc = xayCay([[7, 1], [7, 2], [7, 3], [7, 4]], [0, 1, 0, 1], 2, 3);
    const cot = new Set<number>();
    const di = (n: NutCay): void => {
      if (n.loai === 'chia') {
        cot.add(n.dacTrung);
        di(n.trai);
        di(n.phai);
      }
    };
    di(goc);
    expect(cot.has(0)).toBe(false);
    expect(xayCay([[7], [7], [7]], [0, 1, 1], 2, 3)).toEqual({ loai: 'la', soMau: [1, 2] });
  });

  it('dòng trùng mà khác kết quả: lá giữ đúng tỉ lệ, không chia mãi', () => {
    const goc = xayCay([[1], [1], [1], [2]], [0, 1, 1, 0], 2, 4);
    expect(xacSuatCay(goc, [1])).toEqual([1 / 3, 2 / 3]);
    expect(doSauCua(goc)).toBe(1);
  });

  it('dự đoán trả lớp có xác suất cao nhất cùng xác suất từng lớp', () => {
    const bang: BangDuDoan = {
      cotVao: [{ ten: 'Trời', kieu: 'chu', giaTri: ['Mưa', 'Nắng'] }],
      x: [['Mưa'], ['Mưa'], ['Nắng'], ['Nắng'], ['Mưa'], ['Nắng']],
      y: ['Có', 'Có', 'Không', 'Không', 'Có', 'Không'],
      lop: ['Có', 'Không'],
      soDongTrongFile: [2, 3, 4, 5, 6, 7],
    };
    const { cay } = huanLuyenCay(bang, { hatGiong: 1 });
    expect(duDoanCay(cay, ['Nắng'])).toEqual({ lop: 'Không', xacSuat: [0, 1], duongDi: [0, 1] });
    expect(duDoanCay(cay, ['Mưa'])).toEqual({ lop: 'Có', xacSuat: [1, 0], duongDi: [0, 2] });
  });

  it('BR-D01: số quá lớn để tính thì báo đúng cột', () => {
    const bang: BangDuDoan = { ...bangKhuc(25), x: bangKhuc(25).x.map((d, i) => (i === 4 ? [1e39] : d)) };
    const loi = loiCua(() => huanLuyenCay(bang, { hatGiong: 1 }));
    expect([loi.ma, loi.viTri?.cot]).toEqual(['BR-D01', 'x0']);
  });
});

interface CayMau {
  readonly la?: true;
  readonly dacTrung?: number;
  readonly nguong?: number;
  readonly trai?: CayMau;
  readonly phai?: CayMau;
}
interface CaDoiChieu {
  readonly ten: string;
  readonly doSau: number;
  readonly cotVao: CotDauVao[];
  readonly x: (number | string)[][];
  readonly y: number[];
  readonly lop: string[];
  readonly chiSoHoc: number[];
  readonly onDinh: boolean;
  /** Mọi cây khác nhau scikit-learn học ra khi đổi random_state. */
  readonly cacCay: CayMau[];
  readonly bienThe: { readonly nhan: number[]; readonly xacSuat: number[][] }[];
}

const DOI_CHIEU = JSON.parse(
  readFileSync(new URL('../../du-lieu/doi-chieu-cay.json', import.meta.url), 'utf8'),
) as { ca: CaDoiChieu[] };

function giongCay(nut: NutCay, mau: CayMau): boolean {
  if (nut.loai === 'la') return mau.la === true;
  return (
    mau.dacTrung === nut.dacTrung &&
    mau.nguong === nut.nguong &&
    mau.trai !== undefined &&
    mau.phai !== undefined &&
    giongCay(nut.trai, mau.trai) &&
    giongCay(nut.phai, mau.phai)
  );
}

describe('BA 7, tiêu chí 1: khớp scikit-learn trên cùng bộ dữ liệu', () => {
  it('bộ đối chiếu có đủ ca, có ca ổn định để so cả cấu trúc cây', () => {
    const ten = new Set(DOI_CHIEU.ca.map((c) => c.ten.replace(/-sau-\d$/, '')));
    expect([...ten].sort()).toEqual(['chong-lan', 'cot-chu', 'cot-hang', 'dong-trung', 'tach-ro', 'xor']);
    expect(new Set(DOI_CHIEU.ca.map((c) => c.doSau))).toEqual(new Set([3, 4]));
    expect(DOI_CHIEU.ca.filter((c) => c.onDinh).length).toBeGreaterThanOrEqual(4);
    for (const c of DOI_CHIEU.ca) expect(c.onDinh).toBe(c.cacCay.length === 1);
  });

  it.each(DOI_CHIEU.ca.map((c) => [c.ten, c] as const))('BR-D04: %s', (_ten, ca) => {
    const x = ca.chiSoHoc.map((i) => maHoaDong(ca.cotVao, ca.x[i] ?? []));
    const y = ca.chiSoHoc.map((i) => ca.y[i] ?? -1);
    const goc = xayCay(x, y, ca.lop.length, ca.doSau);
    const xacSuat = ca.x.map((d) => xacSuatCay(goc, maHoaDong(ca.cotVao, d)));
    const nhan = xacSuat.map((p) => p.indexOf(Math.max(...p)));
    const khop = ca.bienThe.some(
      (b) => b.nhan.every((v, i) => v === nhan[i]) && b.xacSuat.every((p, i) => p.every((v, k) => Math.abs(v - (xacSuat[i]?.[k] ?? NaN)) < 1e-12)),
    );
    expect(khop).toBe(true);
    expect(ca.cacCay.some((mau) => giongCay(goc, mau))).toBe(true);
  });
});
