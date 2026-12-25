import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import type { DoanAm } from '../../../src/modules/nghe/cat-mau.js';
import {
  doiTenLopAm,
  kiemTraDuLieuNghe,
  laLopNen,
  taoDuLieuNghe,
  themLopAm,
  themMauAm,
  xoaHetMauLop,
  xoaLopAm,
  xoaMauAm,
  type DuLieuNghe,
} from '../../../src/modules/nghe/du-lieu.js';

const { tenLopNen, soMauToiThieu, tongMauToiDa, tanSoLayMau } = CAU_HINH.nghe;

const mau = (giaTri = 0.1): DoanAm => ({ diem: new Float32Array(tanSoLayMau).fill(giaTri) });
const nhieuMau = (n: number): DoanAm[] => Array.from({ length: n }, (_, i) => mau(i / 1000));

function bat(f: () => unknown): LoiHuanLuyenMay {
  try {
    f();
  } catch (loi) {
    if (loi instanceof LoiHuanLuyenMay) return loi;
    throw loi;
  }
  throw new Error('không ném lỗi');
}

/** Lớp nền và lớp "Vỗ tay", mỗi lớp đủ mẫu. */
function duLieuDu(): DuLieuNghe {
  let d = themLopAm(taoDuLieuNghe(), 'Vỗ tay');
  d = themMauAm(d, 0, nhieuMau(soMauToiThieu));
  return themMauAm(d, 1, nhieuMau(soMauToiThieu));
}

describe('lớp Tiếng ồn nền (BR-N01)', () => {
  it('BR-N01: dự án mới có sẵn lớp "Tiếng ồn nền", chưa có mẫu', () => {
    expect(taoDuLieuNghe()).toEqual([{ ten: 'Tiếng ồn nền', mau: [] }]);
    expect(tenLopNen).toBe('Tiếng ồn nền');
  });

  it('BR-N01: nhận ra lớp nền không phân biệt hoa thường, khoảng trắng, cách gõ dấu', () => {
    expect(laLopNen('Tiếng ồn nền')).toBe(true);
    expect(laLopNen('  tiếng ồn NỀN ')).toBe(true);
    expect(laLopNen('Tiếng ồn nền'.normalize('NFD'))).toBe(true);
    expect(laLopNen('Tiếng ồn')).toBe(false);
  });

  it('BR-N01: không xóa được lớp nền', () => {
    const loi = bat(() => xoaLopAm(taoDuLieuNghe(), 0));
    expect(loi.ma).toBe('BR-N01');
    expect(loi.viTri).toEqual({ lop: tenLopNen });
  });

  it('BR-N01: không đổi tên được lớp nền, và không lớp nào được đổi thành tên lớp nền', () => {
    expect(bat(() => doiTenLopAm(taoDuLieuNghe(), 0, 'Im lặng')).ma).toBe('BR-N01');
    const d = themLopAm(taoDuLieuNghe(), 'Vỗ tay');
    expect(bat(() => doiTenLopAm(d, 1, 'tiếng ồn nền')).ma).toBe('UC-N1');
    expect(bat(() => themLopAm(d, 'TIẾNG ỒN NỀN')).ma).toBe('UC-N1');
  });

  it('BR-N01: vẫn ghi, xóa mẫu của lớp nền như lớp khác', () => {
    let d = themMauAm(taoDuLieuNghe(), 0, nhieuMau(3));
    d = xoaMauAm(d, 0, 1);
    expect(d[0]!.mau).toHaveLength(2);
    expect(xoaHetMauLop(d, 0)).toEqual([{ ten: tenLopNen, mau: [] }]);
  });

  it('BR-N01: dữ liệu thiếu lớp nền (mở từ chỗ khác) thì kiểm tra báo, không huấn luyện', () => {
    const d: DuLieuNghe = [
      { ten: 'Vỗ tay', mau: nhieuMau(soMauToiThieu) },
      { ten: 'Huýt sáo', mau: nhieuMau(soMauToiThieu) },
    ];
    expect(kiemTraDuLieuNghe(d).map((l) => l.ma)).toEqual(['BR-N01']);
    expect(kiemTraDuLieuNghe(duLieuDu())).toEqual([]);
  });
});

describe('lớp âm thanh (UC-N1)', () => {
  it('UC-N1: thêm lớp vào cuối, tên chuẩn hóa NFC và bỏ khoảng trắng hai đầu', () => {
    const d = themLopAm(taoDuLieuNghe(), '  Vo\u0302̃ tay ');
    expect(d.map((l) => l.ten)).toEqual([tenLopNen, 'Vỗ tay'.normalize('NFC')]);
  });

  it('UC-N1: tên trống, quá dài, trùng (không phân biệt hoa thường) bị từ chối', () => {
    const d = themLopAm(taoDuLieuNghe(), 'Vỗ tay');
    expect(bat(() => themLopAm(d, '   ')).ma).toBe('UC-N1');
    expect(bat(() => themLopAm(d, 'a'.repeat(CAU_HINH.fileHlm.doDaiTenLopToiDa + 1))).ma).toBe('UC-N1');
    expect(themLopAm(d, 'a'.repeat(CAU_HINH.fileHlm.doDaiTenLopToiDa))).toHaveLength(3);
    const loi = bat(() => themLopAm(d, 'VỖ TAY'));
    expect(loi.ma).toBe('UC-N1');
    expect(loi.thongBao).toContain('VỖ TAY');
  });

  it('UC-N1: tối đa số lớp theo file .hlm', () => {
    let d = taoDuLieuNghe();
    for (let i = 1; i < CAU_HINH.fileHlm.soLopToiDa; i++) d = themLopAm(d, `Lớp ${i}`);
    expect(bat(() => themLopAm(d, 'Thêm nữa')).ma).toBe('UC-N1');
  });

  it('UC-N1: đổi tên giữ mẫu; đổi thành chính tên cũ khác hoa thường được', () => {
    let d = themMauAm(themLopAm(taoDuLieuNghe(), 'Vỗ tay'), 1, nhieuMau(2));
    d = doiTenLopAm(d, 1, 'VỖ TAY');
    expect(d[1]).toEqual({ ten: 'VỖ TAY', mau: expect.any(Array) as unknown });
    expect(d[1]!.mau).toHaveLength(2);
  });

  it('UC-N1: xóa lớp thường, chỉ số sai báo UC-N1; không sửa dữ liệu cũ', () => {
    const d = themLopAm(themLopAm(taoDuLieuNghe(), 'A'), 'B');
    const sau = xoaLopAm(d, 1);
    expect(sau.map((l) => l.ten)).toEqual([tenLopNen, 'B']);
    expect(d).toHaveLength(3);
    expect(bat(() => xoaLopAm(d, 5)).ma).toBe('UC-N1');
    expect(bat(() => doiTenLopAm(d, -1, 'X')).ma).toBe('UC-N1');
  });
});

describe('mẫu âm thanh (UC-N2, BR-N04)', () => {
  it('UC-N2: thêm mẫu vào cuối lớp, giữ đúng mảng (không chép tiếng)', () => {
    const m = mau();
    const d = themMauAm(taoDuLieuNghe(), 0, [m]);
    expect(d[0]!.mau[0]).toBe(m);
  });

  it('BR-N04: mẫu không đúng 16.000 số (1 giây 16 kHz) bị từ chối, không thêm mẫu nào', () => {
    const d = taoDuLieuNghe();
    const loi = bat(() => themMauAm(d, 0, [mau(), { diem: new Float32Array(tanSoLayMau - 1) }]));
    expect(loi.ma).toBe('BR-N04');
    expect(loi.thongBao).toContain('thứ 2');
    expect(loi.viTri).toEqual({ lop: tenLopNen });
    expect(bat(() => themMauAm(d, 0, [{ diem: new Array(tanSoLayMau).fill(0) as unknown as Float32Array }])).ma).toBe(
      'BR-N04',
    );
  });

  it('P62: tổng tối đa 500 mẫu; quá thì không thêm mẫu nào và báo còn thêm được mấy mẫu', () => {
    let d = themLopAm(taoDuLieuNghe(), 'A');
    d = themMauAm(d, 0, nhieuMau(tongMauToiDa - 3));
    const loi = bat(() => themMauAm(d, 1, nhieuMau(4)));
    expect(loi.ma).toBe('UC-N2');
    expect(loi.thongBao).toContain('3 mẫu');
    d = themMauAm(d, 1, nhieuMau(3));
    expect(bat(() => themMauAm(d, 1, [mau()])).thongBao).toContain(`${tongMauToiDa}`);
  });

  it('UC-N2: xóa mẫu theo chỉ số; chỉ số sai báo UC-N2; xóa hết giữ lớp', () => {
    const a = mau(0.1);
    const b = mau(0.2);
    let d = themMauAm(themLopAm(taoDuLieuNghe(), 'A'), 1, [a, b]);
    expect(xoaMauAm(d, 1, 0)[1]!.mau).toEqual([b]);
    expect(bat(() => xoaMauAm(d, 1, 2)).ma).toBe('UC-N2');
    d = xoaHetMauLop(d, 1);
    expect(d[1]).toEqual({ ten: 'A', mau: [] });
  });
});

describe('kiemTraDuLieuNghe: kiểm trước khi huấn luyện (UC-K1)', () => {
  it('BR-N02: chỉ có lớp nền thì báo cần ít nhất 2 lớp (tính cả lớp nền)', () => {
    const d = themMauAm(taoDuLieuNghe(), 0, nhieuMau(soMauToiThieu));
    const loi = kiemTraDuLieuNghe(d);
    expect(loi.map((l) => l.ma)).toEqual(['BR-N02']);
    expect(loi[0]!.thongBao).toContain('2 lớp');
  });

  it('BR-N03: lớp thiếu mẫu báo tên lớp và số mẫu còn thiếu (luồng 4a), kể cả lớp nền', () => {
    let d = themLopAm(taoDuLieuNghe(), 'Vỗ tay');
    d = themMauAm(d, 1, nhieuMau(5));
    const loi = kiemTraDuLieuNghe(d);
    expect(loi).toEqual([
      { ma: 'BR-N03', thongBao: `Lớp ${tenLopNen} còn thiếu ${soMauToiThieu} mẫu.`, viTri: { lop: tenLopNen } },
      { ma: 'BR-N03', thongBao: 'Lớp Vỗ tay còn thiếu 3 mẫu.', viTri: { lop: 'Vỗ tay' } },
    ]);
  });

  it('BR-N03: đủ đúng 8 mẫu thì qua, 7 mẫu thì thiếu 1', () => {
    expect(kiemTraDuLieuNghe(duLieuDu())).toEqual([]);
    const thieu = xoaMauAm(duLieuDu(), 1, 0);
    expect(kiemTraDuLieuNghe(thieu)[0]!.thongBao).toBe('Lớp Vỗ tay còn thiếu 1 mẫu.');
  });

  it('UC-N1, UC-N2, BR-N04: dữ liệu ghép tay sai (tên trống, trùng, mẫu sai cỡ, quá tổng) đều có mã và vị trí', () => {
    const d: DuLieuNghe = [
      { ten: tenLopNen, mau: nhieuMau(soMauToiThieu) },
      { ten: '  ', mau: nhieuMau(soMauToiThieu) },
      { ten: 'A', mau: [...nhieuMau(soMauToiThieu - 1), { diem: new Float32Array(10) }] },
      { ten: 'a', mau: nhieuMau(tongMauToiDa) },
    ];
    const loi = kiemTraDuLieuNghe(d);
    expect(loi.map((l) => l.ma)).toEqual(['UC-N1', 'UC-N1', 'UC-N2', 'BR-N04']);
    expect(loi[3]!.viTri).toEqual({ lop: 'A', mau: soMauToiThieu });
  });

  it('BR-N01: hai lớp nền (ghép tay) báo trùng tên, và xóa hay đổi tên được một trong hai để sửa', () => {
    const d: DuLieuNghe = [
      { ten: tenLopNen, mau: nhieuMau(soMauToiThieu) },
      { ten: 'tiếng ồn nền', mau: nhieuMau(soMauToiThieu) },
    ];
    expect(kiemTraDuLieuNghe(d).map((l) => l.ma)).toEqual(['UC-N1']);
    const daXoa = xoaLopAm(d, 1);
    expect(daXoa.map((l) => l.ten)).toEqual([tenLopNen]);
    expect(bat(() => xoaLopAm(daXoa, 0)).ma).toBe('BR-N01');
    const daDoi = doiTenLopAm(d, 0, 'Im lặng');
    expect(daDoi.map((l) => l.ten)).toEqual(['Im lặng', 'tiếng ồn nền']);
    expect(bat(() => doiTenLopAm(daDoi, 1, 'Khác')).ma).toBe('BR-N01');
  });
});
