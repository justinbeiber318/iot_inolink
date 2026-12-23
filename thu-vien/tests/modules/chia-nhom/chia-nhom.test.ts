import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import {
  apChuanHoa,
  chieuPCA,
  chonTamBanDau,
  diemSilhouette,
  hocChuanHoa,
  hocPCA,
  kMeans,
  kMeansTungVong,
  nhomGanNhat,
} from '../../../src/modules/chia-nhom/index.js';

function loiCua(chay: () => unknown): LoiHuanLuyenMay {
  try {
    chay();
  } catch (e) {
    if (e instanceof LoiHuanLuyenMay) return e;
    throw e;
  }
  throw new Error('không ném lỗi');
}

/** Hai cụm rõ ràng quanh 0 và 10, mỗi cụm 4 điểm. */
const HAI_CUM = [[0, 0], [1, 0], [0, 1], [1, 1], [10, 10], [11, 10], [10, 11], [11, 11]];

describe('BR-G03: chuẩn hóa bảng số', () => {
  it('BR-G03: trừ trung bình, chia độ lệch chuẩn tính trên n', () => {
    const ts = hocChuanHoa([[1, 10], [2, 20], [3, 30]]);
    expect(ts.trungBinh).toEqual([2, 20]);
    expect(ts.doLech[0]).toBeCloseTo(Math.sqrt(2 / 3), 12);
    expect(apChuanHoa(ts, [3, 10]).map((v) => Number(v.toFixed(12)))).toEqual([
      Number((1 / Math.sqrt(2 / 3)).toFixed(12)),
      Number((-10 / Math.sqrt(200 / 3)).toFixed(12)),
    ]);
  });

  it('BR-G03: cột hằng số không chia cho 0, chuẩn hóa ra 0', () => {
    const ts = hocChuanHoa([[5, 1], [5, 2], [5, 3]]);
    expect(ts.doLech[0]).toBe(1);
    expect(apChuanHoa(ts, [5, 2])).toEqual([0, 0]);
  });

  it('BR-G03: cột gần như hằng số (sai số làm tròn) cũng coi là hằng số, không phóng đại sai số', () => {
    const ts = hocChuanHoa([[0.1], [0.1], [0.1]]);
    expect(ts.doLech).toEqual([1]);
    expect(Math.abs(apChuanHoa(ts, [0.1])[0] ?? 1)).toBeLessThan(1e-15);
  });

  it('BR-G04: mẫu mới dùng thông số đã lưu, không học lại', () => {
    const ts = hocChuanHoa([[0], [10]]);
    expect(apChuanHoa(ts, [20])).toEqual([3]);
  });
});

describe('K-means', () => {
  it.each([1, 9, 2.5])('BR-G01: K = %s bị từ chối', (k) => {
    const loi = loiCua(() => chonTamBanDau(Array.from({ length: 30 }, (_, i) => [i]), k, 1));
    expect(loi.ma).toBe('BR-G01');
    expect(loi.thongBao).toContain('8');
  });

  it('BR-G02, P9: cần ít nhất 3 × K mẫu', () => {
    const loi = loiCua(() => kMeans(HAI_CUM.slice(0, 5), [[0, 0], [10, 10]]));
    expect(loi.ma).toBe('BR-G02');
    expect(loi.thongBao).toContain('6');
  });

  it('chia đúng hai cụm, trả tâm từng vòng: vòng đầu là tâm ban đầu, vòng cuối là kết quả', () => {
    const kq = kMeans(HAI_CUM, [[0, 0], [1, 0]]);
    expect(kq.nhan).toEqual([0, 0, 0, 0, 1, 1, 1, 1].map((v) => (kq.nhan[0] === 0 ? v : 1 - v)));
    expect(kq.tam.map((t) => t.map((v) => Number(v.toFixed(9)))).sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0))).toEqual([
      [0.5, 0.5],
      [10.5, 10.5],
    ]);
    expect(kq.cacVong[0]).toEqual([[0, 0], [1, 0]]);
    expect(kq.cacVong.at(-1)).toEqual(kq.tam);
    expect(kq.cacVong).toHaveLength(kq.soVong + 1);
    expect(kq.quanTinh).toBeCloseTo(8 * 0.5, 9);
  });

  it('chạy từng vòng: mỗi vòng nhả tâm sau vòng đó; dữ liệu lớn thì giữa vòng nhả thêm bước con null', () => {
    const dem = (x: number[][], tam: number[][]) => {
      const buoc = kMeansTungVong(x, tam);
      let soTam = 0;
      let soCon = 0;
      for (;;) {
        const r = buoc.next();
        if (r.done === true) return { soTam, soCon, soVong: r.value.soVong, tam: r.value.tam };
        if (r.value === null) soCon++;
        else soTam++;
      }
    };
    const nho = dem(HAI_CUM, [[0, 0], [1, 0]]);
    expect([nho.soTam, nho.soCon]).toEqual([nho.soVong, 0]);
    // 3000 dòng × 40 cột × 2 tâm: mỗi khối 2500 dòng, nên mỗi vòng (và lượt gán lại cuối) nhả thêm 1 bước con.
    const lon = Array.from({ length: 3000 }, (_, i) => Array.from({ length: 40 }, (_, j) => (i % 2) * 10 + ((i * j) % 7) / 7));
    const ket = dem(lon, [lon[0] ?? [], lon[1] ?? []]);
    expect(ket.soTam).toBe(ket.soVong);
    expect(ket.soCon).toBe(ket.soVong + 1);
    expect(ket.tam).toEqual(kMeans(lon, [lon[0] ?? [], lon[1] ?? []]).tam);
  });

  it('giới hạn số vòng; dừng vì hết vòng thì nhãn vẫn khớp tâm cuối', () => {
    const kq = kMeans(HAI_CUM, [[0, 0], [1, 0]], 1);
    expect(kq.soVong).toBe(1);
    expect(kq.nhan).toEqual(HAI_CUM.map((d) => nhomGanNhat(kq.tam, d)));
  });

  it('nhóm rỗng: tâm không có mẫu nào được dời tới mẫu xa tâm nhất, không nhóm nào trống', () => {
    // Đủ 3 × K = 9 mẫu; tâm thứ ba ở rất xa nên vòng đầu không mẫu nào về nó.
    const x = [...HAI_CUM, [0, 0.5]];
    const kq = kMeans(x, [[0, 0], [10, 10], [500, 500]]);
    // Mẫu xa tâm cũ nhất: (1, 1) và (11, 11) cùng cách 2 (bình phương), lấy mẫu đứng trước.
    expect(kq.cacVong[1]?.[2]).toEqual([1, 1]);
    expect(new Set(kq.nhan)).toEqual(new Set([0, 1, 2]));
    expect(kq.tam.flat().every(Number.isFinite)).toBe(true);
  });

  it('BA 4a: tâm ban đầu chọn ngẫu nhiên theo hạt giống: cùng hạt giống thì giống, khác thì khác', () => {
    const x = Array.from({ length: 40 }, (_, i) => [i % 7, Math.floor(i / 7)]);
    expect(chonTamBanDau(x, 3, 5)).toEqual(chonTamBanDau(x, 3, 5));
    const nhieu = new Set([1, 2, 3, 4, 5, 6].map((h) => JSON.stringify(chonTamBanDau(x, 3, h))));
    expect(nhieu.size).toBeGreaterThan(1);
    const tam = chonTamBanDau(x, 3, 5);
    expect(tam.every((t) => x.some((d) => d[0] === t[0] && d[1] === t[1]))).toBe(true);
    expect(new Set(tam.map((t) => JSON.stringify(t))).size).toBe(3);
  });

  it('BR-G02: ít điểm khác nhau hơn K thì báo, không chọn hai tâm trùng nhau', () => {
    const x = Array.from({ length: 12 }, (_, i) => [i % 2]);
    expect(loiCua(() => chonTamBanDau(x, 3, 1)).ma).toBe('BR-G02');
  });

  it('dữ liệu có số lạ (NaN) bị từ chối trước khi chọn tâm', () => {
    const x = Array.from({ length: 9 }, (_, i) => [i === 4 ? Number.NaN : i]);
    expect(loiCua(() => chonTamBanDau(x, 3, 1)).ma).toBe('NOI-BO');
  });

  it('UC-G2 bước 7: mẫu mới vào nhóm có tâm gần nhất', () => {
    expect(nhomGanNhat([[0, 0], [10, 10]], [7, 8])).toBe(1);
    expect(nhomGanNhat([[0, 0], [10, 10]], [5, 5])).toBe(0);
  });
});

describe('PCA để vẽ', () => {
  it('điểm nằm trên một đường: trục 1 theo đường, trục 2 bằng 0', () => {
    const x = [[0, 0], [1, 2], [2, 4], [3, 6]];
    const pca = hocPCA(x);
    const toaDo = x.map((d) => chieuPCA(pca, d));
    expect(toaDo.map(([, b]) => Math.abs(b ?? 1) < 1e-9)).toEqual([true, true, true, true]);
    expect(Math.abs((toaDo[3]?.[0] ?? 0) - (toaDo[0]?.[0] ?? 0))).toBeCloseTo(Math.hypot(3, 6), 9);
  });

  it('dấu mỗi trục cố định: phần tử lớn nhất của trục là số dương, như scikit-learn', () => {
    for (const x of [[[0, 0], [-1, -2], [-2, -4.1], [-3, -6]], [[5, 1], [1, 5], [0, 0], [3, 3]]]) {
      for (const truc of hocPCA(x).thanhPhan) {
        const lon = truc.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), 0);
        expect(lon).toBeGreaterThan(0);
      }
    }
  });

  it('nhiều cột hơn số mẫu mà chỉ có một hướng: trục 2 là số 0, không ra NaN', () => {
    const x = [[0, 0, 0], [1, 2, 3]];
    const pca = hocPCA(x);
    expect(pca.thanhPhan[1]).toEqual([0, 0, 0]);
    const toaDo = x.map((d) => chieuPCA(pca, d));
    expect(toaDo.flat().every(Number.isFinite)).toBe(true);
    expect(Math.abs((toaDo[1]?.[0] ?? 0) - (toaDo[0]?.[0] ?? 0))).toBeCloseTo(Math.hypot(1, 2, 3), 9);
  });

  it('BR-G04: mẫu mới chiếu bằng trung bình và trục đã lưu', () => {
    const pca = hocPCA([[0, 0], [2, 0], [0, 1], [2, 1]]);
    expect(pca.trungBinh).toEqual([1, 0.5]);
    expect(Math.abs(chieuPCA(pca, [5, 0.5])[0])).toBeCloseTo(4, 9);
  });
});

describe('Silhouette', () => {
  it('tính đúng theo định nghĩa trên ví dụ tay', () => {
    // Nhóm A: 0, 1; nhóm B: 10, 11. Mẫu 0: a = 1, b = 10,5; mẫu 1: a = 1, b = 9,5; đối xứng cho B.
    const s0 = (10.5 - 1) / 10.5;
    const s1 = (9.5 - 1) / 9.5;
    expect(diemSilhouette([[0], [1], [10], [11]], [0, 0, 1, 1])).toBeCloseTo((s0 + s1) / 2, 12);
  });

  it('mẫu một mình một nhóm được tính 0', () => {
    // Mẫu 3 một mình: 0. Mẫu 0, 1, 2: a = 2/3·…; so với cách tính tay.
    const x = [[0], [1], [2], [20]];
    const a = [1.5, 1, 1.5];
    const b = [20, 19, 18];
    const mong = (a.reduce((s, ai, i) => s + ((b[i] ?? 0) - ai) / Math.max(ai, b[i] ?? 0), 0) + 0) / 4;
    expect(diemSilhouette(x, [0, 0, 0, 1])).toBeCloseTo(mong, 12);
  });

  it('chỉ một nhóm, hoặc mỗi mẫu một nhóm, thì không tính được: null', () => {
    expect(diemSilhouette([[0], [1], [2]], [0, 0, 0])).toBeNull();
    expect(diemSilhouette([[0], [1], [2]], [0, 1, 2])).toBeNull();
  });
});

interface CaDoiChieu {
  readonly ten: string;
  readonly x: number[][];
  readonly k: number;
  readonly trungBinh: number[];
  readonly doLech: number[];
  readonly tamBanDau: number[][];
  readonly nhan: number[];
  readonly tam: number[][];
  readonly soVong: number;
  readonly quanTinh: number;
  readonly pcaToaDo: number[][];
  readonly silhouette: number;
}

const DOI_CHIEU = JSON.parse(
  readFileSync(new URL('../../du-lieu/doi-chieu-chia-nhom.json', import.meta.url), 'utf8'),
) as { ca: CaDoiChieu[] };

const gan = (a: number, b: number, saiSo: number) => Math.abs(a - b) <= saiSo * Math.max(1, Math.abs(b));

describe('BA 9.4 tiêu chí 1: khớp scikit-learn với cùng tâm ban đầu', () => {
  it('bộ đối chiếu có đủ ca', () => {
    expect(DOI_CHIEU.ca.map((c) => c.ten)).toEqual(['tach-ro', 'chong-lan', 'dong-trung', 'cot-hang', 'cot-chu', 'nhieu-chieu']);
  });

  it.each(DOI_CHIEU.ca.map((c) => [c.ten, c] as const))('BR-G03, BR-G04: %s', (_ten, ca) => {
    const ts = hocChuanHoa(ca.x);
    ts.trungBinh.forEach((v, j) => expect(gan(v, ca.trungBinh[j] ?? NaN, 1e-12)).toBe(true));
    ts.doLech.forEach((v, j) => expect(gan(v, ca.doLech[j] ?? NaN, 1e-12)).toBe(true));
    const xs = ca.x.map((d) => apChuanHoa(ts, d));

    const km = kMeans(xs, ca.tamBanDau);
    expect(km.nhan).toEqual(ca.nhan);
    expect(km.soVong).toBe(ca.soVong);
    km.tam.forEach((t, i) => t.forEach((v, j) => expect(Math.abs(v - (ca.tam[i]?.[j] ?? NaN))).toBeLessThan(1e-4)));
    expect(gan(km.quanTinh, ca.quanTinh, 1e-9)).toBe(true);

    const pca = hocPCA(xs);
    const toaDo = xs.map((d) => chieuPCA(pca, d));
    for (const truc of [0, 1]) {
      const dau = Math.sign((toaDo[0]?.[truc] ?? 0) * (ca.pcaToaDo[0]?.[truc] ?? 0)) || 1;
      toaDo.forEach((d, i) => expect(Math.abs(dau * (d[truc] ?? NaN) - (ca.pcaToaDo[i]?.[truc] ?? NaN))).toBeLessThan(1e-6));
    }

    expect(Math.abs((diemSilhouette(xs, km.nhan) ?? NaN) - ca.silhouette)).toBeLessThan(1e-6);
  });
});
