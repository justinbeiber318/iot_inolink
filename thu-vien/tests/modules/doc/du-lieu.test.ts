import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { docBang, taoBang } from '../../../src/chung/doc-bang.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import {
  doiTenLop,
  goiYCotCauLop,
  kiemTraDuLieuDoc,
  nhapTuBang,
  suaCau,
  themCau,
  themLop,
  xoaCau,
  xoaLop,
  type DuLieuDoc,
} from '../../../src/modules/doc/du-lieu.js';

const { doc: SO, fileHlm } = CAU_HINH;

function loiCua(viec: () => unknown): LoiHuanLuyenMay {
  try {
    viec();
  } catch (loi) {
    if (loi instanceof LoiHuanLuyenMay) return loi;
    throw loi;
  }
  throw new Error('Lẽ ra phải ném lỗi');
}

const nCau = (tien: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${tien} số ${i + 1}`);
const duLieuDu = (): DuLieuDoc => [
  { ten: 'Khen', cau: nCau('bạn giỏi quá', 5) },
  { ten: 'Chê', cau: nCau('bài này dở', 5) },
];
const cacMa = (d: DuLieuDoc): string[] => kiemTraDuLieuDoc(d).map((l) => l.ma);

describe('UC-V1: tạo, đổi tên, xóa lớp', () => {
  it('thêm lớp mới vào cuối, không sửa dữ liệu cũ', () => {
    const cu: DuLieuDoc = [];
    const moi = themLop(cu, '  Khen  ');
    expect(moi).toEqual([{ ten: 'Khen', cau: [] }]);
    expect(cu).toEqual([]);
  });

  it('tên lớp chuẩn hóa NFC, cắt khoảng trắng hai đầu', () => {
    expect(themLop([], 'Kho\u0302ng')[0]?.ten).toBe('Không');
  });

  it('tên trống báo UC-V1', () => {
    expect(loiCua(() => themLop([], '   ')).ma).toBe('UC-V1');
  });

  it(`P27: tên dài quá ${fileHlm.doDaiTenLopToiDa} ký tự bị từ chối`, () => {
    expect(loiCua(() => themLop([], 'a'.repeat(fileHlm.doDaiTenLopToiDa + 1))).ma).toBe('UC-V1');
    expect(themLop([], 'a'.repeat(fileHlm.doDaiTenLopToiDa))).toHaveLength(1);
  });

  it('tên trùng lớp đã có (không phân biệt hoa thường) bị từ chối', () => {
    const loi = loiCua(() => themLop(duLieuDu(), 'khen'));
    expect(loi.ma).toBe('UC-V1');
    expect(loi.thongBao).toContain('khen');
  });

  it(`P27: tối đa ${fileHlm.soLopToiDa} lớp`, () => {
    let d: DuLieuDoc = [];
    for (let i = 0; i < fileHlm.soLopToiDa; i++) d = themLop(d, `Lớp ${i}`);
    expect(loiCua(() => themLop(d, 'Thêm nữa')).ma).toBe('UC-V1');
  });

  it('đổi tên giữ nguyên câu; đổi thành chính tên cũ khác hoa thường được', () => {
    const d = doiTenLop(duLieuDu(), 0, 'KHEN');
    expect(d[0]).toEqual({ ten: 'KHEN', cau: duLieuDu()[0]?.cau });
    expect(loiCua(() => doiTenLop(duLieuDu(), 0, 'chê')).ma).toBe('UC-V1');
  });

  it('xóa lớp bỏ cả câu của lớp đó', () => {
    expect(xoaLop(duLieuDu(), 0).map((l) => l.ten)).toEqual(['Chê']);
  });

  it('chỉ số lớp sai báo UC-V1, không ném lỗi thô', () => {
    expect(loiCua(() => xoaLop(duLieuDu(), 5)).ma).toBe('UC-V1');
    expect(loiCua(() => doiTenLop(duLieuDu(), -1, 'X')).ma).toBe('UC-V1');
  });
});

describe('UC-V2: gõ câu mẫu', () => {
  it('thêm câu vào lớp, cắt khoảng trắng, chuẩn hóa NFC', () => {
    const d = themCau(themLop([], 'Khen'), 0, '  Ho\u0323c giỏi  ');
    expect(d[0]?.cau).toEqual(['Học giỏi']);
  });

  it(`BR-V03: câu trống hoặc dài quá ${SO.doDaiCau.lonNhat} ký tự bị từ chối, báo lớp nào`, () => {
    const d = themLop([], 'Khen');
    expect(loiCua(() => themCau(d, 0, '   ')).ma).toBe('BR-V03');
    const loi = loiCua(() => themCau(d, 0, 'a'.repeat(SO.doDaiCau.lonNhat + 1)));
    expect(loi.ma).toBe('BR-V03');
    expect(loi.viTri).toEqual({ lop: 'Khen' });
    expect(themCau(d, 0, 'a'.repeat(SO.doDaiCau.lonNhat))[0]?.cau).toHaveLength(1);
  });

  it('P48: câu không có chữ hay số nào (chỉ dấu câu) bị từ chối', () => {
    expect(loiCua(() => themCau(themLop([], 'Khen'), 0, '!!! ...')).ma).toBe('BR-V03');
  });

  it('sửa và xóa câu', () => {
    const d = suaCau(duLieuDu(), 1, 0, 'Dở tệ');
    expect(d[1]?.cau[0]).toBe('Dở tệ');
    expect(xoaCau(d, 1, 0)[1]?.cau).toHaveLength(4);
  });

  it('chỉ số câu sai báo UC-V2', () => {
    expect(loiCua(() => xoaCau(duLieuDu(), 0, 99)).ma).toBe('UC-V2');
    expect(loiCua(() => suaCau(duLieuDu(), 0, 99, 'x')).ma).toBe('UC-V2');
  });

  it(`P48: tổng tối đa ${SO.tongCauToiDa} câu`, () => {
    const day: DuLieuDoc = [{ ten: 'Khen', cau: nCau('x', SO.tongCauToiDa) }];
    expect(loiCua(() => themCau(day, 0, 'thêm một câu')).ma).toBe('UC-V2');
  });
});

describe('BR-V01, BR-V02, BR-V03, BR-V07: kiểm tra trước khi huấn luyện (UC-K1)', () => {
  it('dữ liệu đủ thì không có lỗi', () => {
    expect(kiemTraDuLieuDoc(duLieuDu())).toEqual([]);
  });

  it('BR-V01: chưa đủ 2 lớp', () => {
    expect(cacMa([{ ten: 'Khen', cau: nCau('a', 5) }])).toContain('BR-V01');
    expect(cacMa([])).toContain('BR-V01');
  });

  it('BR-V02, luồng 3a: báo tên lớp và số câu còn thiếu', () => {
    const loi = kiemTraDuLieuDoc([
      { ten: 'Khen', cau: nCau('a', 5) },
      { ten: 'Chê', cau: nCau('b', 2) },
    ]);
    expect(loi).toEqual([{ ma: 'BR-V02', thongBao: 'Lớp Chê còn thiếu 3 câu.', viTri: { lop: 'Chê' } }]);
  });

  it('BR-V03: câu quá dài hay trống báo đúng lớp và câu thứ mấy', () => {
    const d: DuLieuDoc = [
      { ten: 'Khen', cau: [...nCau('a', 5), 'x'.repeat(301)] },
      { ten: 'Chê', cau: [...nCau('b', 5), ''] },
    ];
    expect(kiemTraDuLieuDoc(d)).toEqual([
      expect.objectContaining({ ma: 'BR-V03', viTri: { lop: 'Khen', mau: 6 } }),
      expect.objectContaining({ ma: 'BR-V03', viTri: { lop: 'Chê', mau: 6 } }),
    ]);
  });

  it('BR-V07, luồng 3b: cùng một câu (sau chuẩn hóa) ở hai lớp, báo vị trí cả hai câu', () => {
    const d: DuLieuDoc = [
      { ten: 'Khen', cau: [...nCau('a', 4), 'Hay QUÁ!'] },
      { ten: 'Chê', cau: [...nCau('b', 2), 'hay quá', ...nCau('c', 2)] },
    ];
    const loi = kiemTraDuLieuDoc(d);
    expect(loi).toEqual([
      {
        ma: 'BR-V07',
        thongBao: 'Câu thứ 3 của lớp Chê giống câu thứ 5 của lớp Khen. Một câu chỉ được nằm ở một lớp.',
        viTri: { lop: 'Chê', mau: 3 },
      },
    ]);
  });

  it('BR-V07: câu gõ kiểu dựng sẵn và kiểu tổ hợp vẫn bị coi là trùng', () => {
    const d: DuLieuDoc = [
      { ten: 'Khen', cau: [...nCau('a', 4), 'H\u1ECDc gi\u1ECFi'] },
      { ten: 'Chê', cau: [...nCau('b', 4), 'Ho\u0323c gio\u0309i'] },
    ];
    expect(cacMa(d)).toEqual(['BR-V07']);
  });

  it('BR-V03, P48: câu chỉ có dấu câu ở hai lớp chỉ báo BR-V03, không báo thêm BR-V07', () => {
    const d: DuLieuDoc = [
      { ten: 'Khen', cau: [...nCau('a', 5), '!!!'] },
      { ten: 'Chê', cau: [...nCau('b', 5), '...'] },
    ];
    expect(cacMa(d)).toEqual(['BR-V03', 'BR-V03']);
  });

  it(`P48: dữ liệu dựng tay vượt ${SO.tongCauToiDa} câu thì báo UC-V2`, () => {
    const d: DuLieuDoc = [
      { ten: 'Khen', cau: nCau('a', SO.tongCauToiDa) },
      { ten: 'Chê', cau: nCau('b', 1) },
    ];
    expect(cacMa(d)).toEqual(['UC-V2', 'BR-V02']);
  });

  it('câu lặp trong cùng một lớp không phải lỗi', () => {
    const d: DuLieuDoc = [
      { ten: 'Khen', cau: [...nCau('a', 4), 'a số 1'] },
      { ten: 'Chê', cau: nCau('b', 5) },
    ];
    expect(kiemTraDuLieuDoc(d)).toEqual([]);
  });

  it('dữ liệu dựng tay (không qua themLop) vẫn bị kiểm tên lớp: trống, trùng', () => {
    const d: DuLieuDoc = [
      { ten: 'Khen', cau: nCau('a', 5) },
      { ten: 'KHEN', cau: nCau('b', 5) },
      { ten: ' ', cau: nCau('c', 5) },
    ];
    expect(cacMa(d).filter((m) => m === 'UC-V1')).toHaveLength(2);
  });

  it('UC-V1: lớp tên trống báo vị trí, các câu báo khác gọi lớp đó theo số thứ tự', () => {
    const loi = kiemTraDuLieuDoc([
      { ten: 'Khen', cau: nCau('a', 5) },
      { ten: '', cau: nCau('b', 3) },
    ]);
    expect(loi).toEqual([
      { ma: 'UC-V1', thongBao: 'Lớp thứ 2: Tên lớp đang trống.', viTri: { lop: '' } },
      { ma: 'BR-V02', thongBao: 'Lớp thứ 2 còn thiếu 2 câu.', viTri: { lop: '' } },
    ]);
  });

  it(`P27: dữ liệu dựng tay hơn ${fileHlm.soLopToiDa} lớp thì báo UC-V1`, () => {
    const d: DuLieuDoc = Array.from({ length: fileHlm.soLopToiDa + 1 }, (_, i) => ({ ten: `Lớp ${i}`, cau: nCau(`c${i}`, 5) }));
    expect(cacMa(d)).toEqual(['UC-V1']);
  });

  it('lỗi không lộ nội dung câu trong message (quy tắc 1.4)', () => {
    const d: DuLieuDoc = [
      { ten: 'Khen', cau: [...nCau('a', 4), 'bí mật của em'] },
      { ten: 'Chê', cau: [...nCau('b', 4), 'Bí mật của em'] },
    ];
    for (const l of kiemTraDuLieuDoc(d)) {
      expect(l.thongBao).not.toContain('bí mật');
      expect(l.thongBao).not.toContain('Bí mật');
    }
  });
});

describe('UC-V2: nhập Excel/CSV hai cột', () => {
  const bangMau = () =>
    taoBang(
      ['Câu', 'Lớp'],
      [
        ['Bạn giỏi quá', 'Khen'],
        ['Bài này dở', 'Chê'],
        ['Tuyệt vời', 'Khen'],
        [2026, 'Số'],
      ],
      'UC-V2',
    );

  it('đoán cột theo tên cột (câu, lớp)', () => {
    expect(goiYCotCauLop(bangMau())).toEqual({ cotCau: 'Câu', cotLop: 'Lớp' });
    const b = taoBang(['Nhãn', 'Nội dung'], [['Khen', 'Hay']], 'UC-V2');
    expect(goiYCotCauLop(b)).toEqual({ cotCau: 'Nội dung', cotLop: 'Nhãn' });
  });

  it('tên cột lạ thì cột có ít giá trị khác nhau hơn là cột lớp', () => {
    const b = taoBang(
      ['A', 'B'],
      [
        ['x', 'câu một'],
        ['x', 'câu hai'],
        ['y', 'câu ba'],
      ],
      'UC-V2',
    );
    expect(goiYCotCauLop(b)).toEqual({ cotCau: 'B', cotLop: 'A' });
  });

  it('luồng 2a: thiếu cột (chỉ một cột) báo UC-V2', () => {
    const b = taoBang(['Câu'], [['Hay']], 'UC-V2');
    expect(loiCua(() => goiYCotCauLop(b)).ma).toBe('UC-V2');
  });

  it('gộp vào dữ liệu đang có: lớp trùng tên thì thêm câu, lớp mới thì tạo; ô số thành chữ', () => {
    const cu = themCau(themLop([], 'khen'), 0, 'Câu cũ');
    const { duLieu, loi } = nhapTuBang(cu, bangMau(), { cotCau: 'Câu', cotLop: 'Lớp' });
    expect(loi).toEqual([]);
    expect(duLieu).toEqual([
      { ten: 'khen', cau: ['Câu cũ', 'Bạn giỏi quá', 'Tuyệt vời'] },
      { ten: 'Chê', cau: ['Bài này dở'] },
      { ten: 'Số', cau: ['2026'] },
    ]);
  });

  it('luồng 2a: có ô lỗi thì báo đúng ô (kiểu Excel) và giữ nguyên dữ liệu cũ', () => {
    const cu = duLieuDu();
    const b = taoBang(
      ['Câu', 'Lớp'],
      [
        ['Hay', 'Khen'],
        ['Thiếu lớp', null],
        [null, 'Chê'],
        ['x'.repeat(301), 'Chê'],
      ],
      'UC-V2',
    );
    const { duLieu, loi } = nhapTuBang(cu, b, { cotCau: 'Câu', cotLop: 'Lớp' });
    expect(duLieu).toBe(cu);
    expect(loi.map((l) => [l.ma, l.viTri?.cot, l.viTri?.dong])).toEqual([
      ['UC-V2', 'Lớp', 3],
      ['UC-V2', 'Câu', 4],
      ['BR-V03', 'Câu', 5],
    ]);
    expect(loi.map((l) => l.thongBao.split(/[ :]/)[1])).toEqual(['B3', 'A4', 'A5']);
  });

  it('tên cột không có trong bảng báo UC-V2', () => {
    expect(loiCua(() => nhapTuBang([], bangMau(), { cotCau: 'Câu', cotLop: 'Không có' })).ma).toBe('UC-V2');
  });

  it(`P27: nhập làm số lớp vượt ${fileHlm.soLopToiDa} thì báo, giữ dữ liệu cũ`, () => {
    const dong = Array.from({ length: fileHlm.soLopToiDa + 1 }, (_, i) => [`câu ${i}`, `Lớp ${i}`]);
    const { duLieu, loi } = nhapTuBang([], taoBang(['Câu', 'Lớp'], dong, 'UC-V2'), { cotCau: 'Câu', cotLop: 'Lớp' });
    expect(duLieu).toEqual([]);
    expect(loi.map((l) => l.ma)).toContain('UC-V2');
  });

  it('UC-V2: chọn cùng một cột làm cột câu và cột lớp thì báo', () => {
    const bang = taoBang(['Câu', 'Lớp'], [['hay quá', 'Khen']], 'UC-V2');
    expect(loiCua(() => nhapTuBang([], bang, { cotCau: 'Câu', cotLop: 'Câu' })).ma).toBe('UC-V2');
  });

  it('lỗi khi nhập hay thêm, sửa câu không lộ nội dung câu (quy tắc 1.4)', () => {
    const dai = `bí mật ${'x'.repeat(300)}`;
    const bang = taoBang(['Câu', 'Lớp'], [['bí mật!!!', 'Khen'], ['bí mật', null], ['!!!bí mật', 'L'.repeat(101)]], 'UC-V2');
    const thongBao = [
      ...nhapTuBang([], bang, { cotCau: 'Câu', cotLop: 'Lớp' }).loi.map((l) => l.thongBao),
      loiCua(() => themCau(duLieuDu(), 0, dai)).thongBao,
      loiCua(() => suaCau(duLieuDu(), 0, 0, dai)).thongBao,
    ];
    expect(thongBao.length).toBeGreaterThan(3);
    for (const t of thongBao) expect(t.toLowerCase()).not.toContain('bí mật');
  });

  it(`P48: nhập làm tổng số câu vượt ${SO.tongCauToiDa} thì báo, giữ dữ liệu cũ`, () => {
    const cu: DuLieuDoc = [
      { ten: 'Khen', cau: nCau('a', SO.tongCauToiDa - 1) },
      { ten: 'Chê', cau: nCau('b', 1) },
    ];
    const { duLieu, loi } = nhapTuBang(cu, taoBang(['Câu', 'Lớp'], [['câu mới', 'Chê']], 'UC-V2'), { cotCau: 'Câu', cotLop: 'Lớp' });
    expect(duLieu).toBe(cu);
    expect(loi.map((l) => l.ma)).toEqual(['UC-V2']);
  });
});

describe('V.4: đọc được .xlsx, .xls, .csv có tiêu đề và nội dung tiếng Việt có dấu', () => {
  const DONG = [
    ['Câu', 'Lớp'],
    ['Hôm nay trời mưa rất to', 'Thời tiết'],
    ['Đội tuyển thắng trận bóng đá', 'Thể thao'],
    ['Phở bò Hà Nội ngon tuyệt', 'Ẩm thực'],
  ];
  const excel = (loai: 'xlsx' | 'biff8'): Uint8Array => {
    const so = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(so, XLSX.utils.aoa_to_sheet(DONG), 'Trang 1');
    return new Uint8Array(XLSX.write(so, { type: 'array', bookType: loai }) as ArrayBuffer);
  };
  const csvUtf8 = new TextEncoder().encode(`\uFEFF${DONG.map((d) => d.join(',')).join('\r\n')}`);

  it.each<[string, Uint8Array]>([
    ['bai.xlsx', excel('xlsx')],
    ['bai.xls', excel('biff8')],
    ['bai.csv', csvUtf8],
  ])('V.4: %s', async (ten, tep) => {
    const bang = await docBang(tep, ten, 'UC-V2');
    const chon = goiYCotCauLop(bang);
    expect(chon).toEqual({ cotCau: 'Câu', cotLop: 'Lớp' });
    const { duLieu, loi } = nhapTuBang([], bang, chon);
    expect(loi).toEqual([]);
    expect(duLieu).toEqual([
      { ten: 'Thời tiết', cau: ['Hôm nay trời mưa rất to'] },
      { ten: 'Thể thao', cau: ['Đội tuyển thắng trận bóng đá'] },
      { ten: 'Ẩm thực', cau: ['Phở bò Hà Nội ngon tuyệt'] },
    ]);
  });
});
