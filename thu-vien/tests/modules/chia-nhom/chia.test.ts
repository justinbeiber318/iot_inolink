import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import type { TienTrien } from '../../../src/chung/khuon-module.js';
import { taoNgauNhien } from '../../../src/chung/ngau-nhien.js';
import {
  apChuanHoa,
  chiaNhom,
  chieuPCA,
  chonKTot,
  chonTamBanDau,
  datTenNhom,
  diemSilhouette,
  goiYK,
  hocChuanHoa,
  hocPCA,
  kMeans,
  xepMauMoi,
  type BangChiaNhom,
} from '../../../src/modules/chia-nhom/index.js';

/** `soNhom` cụm rõ ràng trên 2 cột, mỗi cụm `moiCum` mẫu. */
function bangCum(soNhom: number, moiCum = 10, hatGiong = 3): BangChiaNhom {
  const r = taoNgauNhien(hatGiong);
  const x = Array.from({ length: soNhom * moiCum }, (_, i) => {
    const c = i % soNhom;
    return [c * 20 + r(), (c % 2) * 30 + r() * 2];
  });
  return { cot: ['Chiều cao', 'Cân nặng'], x, soDongTrongFile: x.map((_, i) => i + 2) };
}
const nhuongNgay = () => Promise.resolve();

describe('UC-G2: chia nhóm chạy từng phần, trả dữ liệu để vẽ', () => {
  it('UC-G2: kết quả giống hệt khi gọi thẳng các hàm thuần, cùng hạt giống', async () => {
    const bang = bangCum(3);
    const kq = await chiaNhom({ bang, k: 3, hatGiong: 7 });
    const chuan = hocChuanHoa(bang.x);
    const xs = bang.x.map((d) => apChuanHoa(chuan, d));
    const km = kMeans(xs, chonTamBanDau(xs, 3, 7));
    expect(kq.nhan).toEqual(km.nhan);
    expect(kq.tam).toEqual(km.tam);
    expect(kq.cacVong).toEqual(km.cacVong);
    expect(kq.silhouette).toBe(diemSilhouette(xs, km.nhan));
    const pca = hocPCA(xs);
    expect(kq.toaDo).toEqual(xs.map((d) => chieuPCA(pca, d)));
    expect(kq.chuanHoa).toEqual(chuan);
    expect([kq.k, kq.hatGiong, kq.cot, kq.soDongTrongFile]).toEqual([3, 7, bang.cot, bang.soDongTrongFile]);
  });

  it('BA 9 bước 4: tâm từng vòng có cả tọa độ 2 chiều để vẽ hoạt ảnh trên cùng mặt phẳng với các chấm', async () => {
    const kq = await chiaNhom({ bang: bangCum(3), k: 3, hatGiong: 7 });
    expect(kq.cacVongPCA).toHaveLength(kq.cacVong.length);
    expect(kq.cacVongPCA.at(-1)).toEqual(kq.tam.map((t) => chieuPCA(kq.pca, t)));
  });

  it('UC-G4: nhóm có tên mặc định Nhóm 1, Nhóm 2…', async () => {
    const kq = await chiaNhom({ bang: bangCum(3), k: 3, hatGiong: 7 });
    expect(kq.tenNhom).toEqual(['Nhóm 1', 'Nhóm 2', 'Nhóm 3']);
  });

  it('BA 4a: chia lại bằng hạt giống khác thì tâm ban đầu khác', async () => {
    const bang = bangCum(4, 10, 5);
    const ket = await Promise.all([1, 2, 3, 4, 5, 6].map((h) => chiaNhom({ bang, k: 4, hatGiong: h })));
    expect(new Set(ket.map((k) => JSON.stringify(k.cacVong[0]))).size).toBeGreaterThan(1);
  });

  it('NFR-04: nhả luồng giữa chừng, báo tiến độ, bấm Dừng thì từ chối DA-DUNG', async () => {
    let soLan = 0;
    const tienTrien: TienTrien[] = [];
    await chiaNhom(
      { bang: bangCum(3), k: 3, hatGiong: 7 },
      { thoiGianMoiPhanMs: 0, nhuong: () => (soLan++, Promise.resolve()), khiCoTienTrien: (p) => tienTrien.push(p) },
    );
    expect(soLan).toBeGreaterThan(5);
    expect(new Set(tienTrien.map((p) => p.moTa)).size).toBeGreaterThanOrEqual(3);

    const dung = new AbortController();
    const hua = chiaNhom({ bang: bangCum(3), k: 3, hatGiong: 7 }, { tinHieuDung: dung.signal, thoiGianMoiPhanMs: 0, nhuong: () => (dung.abort(), Promise.resolve()) });
    await expect(hua).rejects.toMatchObject({ ma: 'DA-DUNG' });
  });

  it('BR-G01, BR-G02: K sai hoặc ít mẫu thì từ chối bằng lỗi có mã', async () => {
    await expect(chiaNhom({ bang: bangCum(3), k: 9, hatGiong: 1 })).rejects.toMatchObject({ ma: 'BR-G01' });
    await expect(chiaNhom({ bang: bangCum(2, 4), k: 3, hatGiong: 1 })).rejects.toMatchObject({ ma: 'BR-G02' });
  });
});

describe('UC-G3: để máy gợi ý K', () => {
  it('UC-G3: thử K từ 2 đến 6, chọn K có silhouette cao nhất', async () => {
    const kq = await goiYK(bangCum(4), 7);
    expect(kq.cacK.map((c) => c.k)).toEqual([2, 3, 4, 5, 6]);
    expect(kq.kTot).toBe(4);
    const tot = Math.max(...kq.cacK.map((c) => c.silhouette ?? -2));
    expect(kq.cacK.find((c) => c.k === kq.kTot)?.silhouette).toBe(tot);
  });

  it('UC-G3: điểm mỗi K đúng bằng silhouette của lần chia cùng K, cùng hạt giống', async () => {
    const bang = bangCum(3);
    const kq = await goiYK(bang, 7);
    const chia = await chiaNhom({ bang, k: 3, hatGiong: 7 });
    expect(kq.cacK.find((c) => c.k === 3)?.silhouette).toBe(chia.silhouette);
  });

  it('UC-G3: hai K điểm bằng nhau thì chọn K nhỏ hơn; không K nào chấm được thì lấy K nhỏ nhất', () => {
    expect(chonKTot([{ k: 4, silhouette: 0.7 }, { k: 2, silhouette: 0.5 }, { k: 3, silhouette: 0.7 }])).toBe(3);
    expect(chonKTot([{ k: 3, silhouette: null }, { k: 2, silhouette: null }])).toBe(2);
  });

  it('BR-G02: chỉ thử các K đủ 3 × K mẫu; không K nào đủ thì báo', async () => {
    expect((await goiYK(bangCum(2, 6), 1)).cacK.map((c) => c.k)).toEqual([2, 3, 4]);
    await expect(goiYK(bangCum(1, 5), 1)).rejects.toMatchObject({ ma: 'BR-G02' });
  });

  it('nhiều mẫu thì chấm silhouette trên một phần mẫu chọn theo hạt giống, không tính đủ n²', async () => {
    const toiDa = CAU_HINH.chiaNhom.silhouetteMauToiDa;
    const bang = bangCum(3, Math.ceil((toiDa + 300) / 3));
    const kq = await chiaNhom({ bang, k: 3, hatGiong: 7 }, { nhuong: nhuongNgay });
    const lai = await chiaNhom({ bang, k: 3, hatGiong: 7 }, { nhuong: nhuongNgay });
    expect(kq.silhouette).toBe(lai.silhouette);
    expect(kq.silhouette).toBeGreaterThan(0.5);
    expect(kq.silhouette).not.toBe(diemSilhouette(bang.x.map((d) => apChuanHoa(kq.chuanHoa, d)), kq.nhan));
  });
});

describe('UC-G4: đặt tên nhóm', () => {
  const TEN = ['Nhóm 1', 'Nhóm 2', 'Nhóm 3'];

  it('UC-G4: đổi tên một nhóm, bỏ khoảng trắng hai đầu', () => {
    expect(datTenNhom(TEN, 1, '  Cao gầy ')).toEqual({ ketQua: { hopLe: true, loi: [] }, tenNhom: ['Nhóm 1', 'Cao gầy', 'Nhóm 3'] });
  });

  it.each([
    ['tên trống', 0, '   ', 'trống'],
    ['tên quá dài', 0, 'a'.repeat(CAU_HINH.chiaNhom.doDaiTenNhomToiDa + 1), String(CAU_HINH.chiaNhom.doDaiTenNhomToiDa)],
    ['trùng tên nhóm khác (khác hoa thường)', 0, 'nhóm 2', '"nhóm 2"'],
    ['nhóm không có', 5, 'A', 'không có'],
  ])('UC-G4: %s thì báo, giữ tên cũ', (_ten, viTri, tenMoi, chua) => {
    const { ketQua, tenNhom } = datTenNhom(TEN, viTri, tenMoi);
    expect(tenNhom).toBeNull();
    expect(ketQua.loi[0]?.ma).toBe('UC-G4');
    expect(ketQua.loi[0]?.thongBao).toContain(chua);
  });

  it('UC-G4: đặt lại đúng tên của chính nhóm đó thì được', () => {
    expect(datTenNhom(TEN, 1, 'nhóm 2').tenNhom).toEqual(['Nhóm 1', 'nhóm 2', 'Nhóm 3']);
  });
});

describe('UC-G2 bước 7: xếp mẫu mới', () => {
  it('UC-G2: mẫu mới chuẩn hóa bằng thông số đã lưu rồi vào nhóm có tâm gần nhất, kèm tọa độ để vẽ', async () => {
    const bang = bangCum(3);
    const kq = await chiaNhom({ bang, k: 3, hatGiong: 7 });
    const mau = bang.x[4] ?? [];
    const ra = xepMauMoi(kq, [mau[0] ?? 0, String(mau[1]).replace('.', ',')]);
    expect(ra.ketQua.hopLe).toBe(true);
    expect(ra.xep?.nhom).toBe(kq.nhan[4]);
    expect(ra.xep?.tenNhom).toBe(kq.tenNhom[kq.nhan[4] ?? 0]);
    expect(ra.xep?.toaDo).toEqual(kq.toaDo[4]);
    expect(ra.xep?.khoangCach).toHaveLength(3);
    expect(Math.min(...(ra.xep?.khoangCach ?? []))).toBe(ra.xep?.khoangCach[ra.xep.nhom]);
  });

  it.each([
    ['ô trống', [null, 30], 'Chiều cao', 'Hãy nhập'],
    ['chữ', ['cao', 30], 'Chiều cao', '"cao"'],
    ['số mơ hồ', [150, '1.013'], 'Cân nặng', 'ngăn hàng nghìn'],
  ])('UC-G2: %s thì báo đúng cột, không xếp', async (_ten, dong, cot, chua) => {
    const kq = await chiaNhom({ bang: bangCum(3), k: 3, hatGiong: 7 });
    const ra = xepMauMoi(kq, dong);
    expect(ra.xep).toBeNull();
    expect(ra.ketQua.loi[0]).toMatchObject({ ma: 'UC-G2', viTri: { cot } });
    expect(ra.ketQua.loi[0]?.thongBao).toContain(chua);
  });

  it('UC-G2: thiếu giá trị thì báo cần đủ các cột', async () => {
    const kq = await chiaNhom({ bang: bangCum(3), k: 3, hatGiong: 7 });
    expect(xepMauMoi(kq, [150]).ketQua.loi).toEqual([{ ma: 'UC-G2', thongBao: 'Cần nhập đủ 2 giá trị: Chiều cao, Cân nặng.' }]);
  });
});
