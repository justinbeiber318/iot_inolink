import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { taoBang, type Bang, type GiaTriO } from '../../../src/chung/doc-bang.js';
import { chuanBiBangDuDoan, phanTichCot } from '../../../src/modules/du-doan/index.js';

const HUONG = ['Đông', 'Tây', 'Nam', 'Bắc'];

/** n dòng thời tiết hợp lệ: nhiệt độ, độ ẩm, hướng gió, mưa. */
function dongThoiTiet(n: number): GiaTriO[][] {
  return Array.from({ length: n }, (_, i) => [20 + (i % 10), 50 + ((i * 7) % 50), HUONG[i % 4] ?? 'Đông', i % 3 === 0 ? 'Có' : 'Không']);
}
const TEN = ['Nhiệt độ', 'Độ ẩm', 'Hướng gió', 'Mưa'];
const bangThoiTiet = (n = 25, sua?: (d: GiaTriO[][]) => void) => {
  const dong = dongThoiTiet(n);
  sua?.(dong);
  return taoBang(TEN, dong);
};
const CHON = { cotVao: ['Nhiệt độ', 'Độ ẩm', 'Hướng gió'], cotDoan: 'Mưa' };

describe('UC-D2: phân tích cột để học sinh chọn', () => {
  it('nhận ra cột số, cột chữ có ít giá trị, cột chữ tự do', () => {
    const bang = taoBang(
      ['Số', 'Hướng', 'Ghi chú'],
      Array.from({ length: 30 }, (_, i) => [i, HUONG[i % 4] ?? '', `ghi chú số ${i}`]),
    );
    expect(phanTichCot(bang)).toEqual([
      { ten: 'Số', kieu: 'so', soGiaTri: 30, lamDauVaoDuoc: true },
      { ten: 'Hướng', kieu: 'chu', soGiaTri: 4, lamDauVaoDuoc: true },
      { ten: 'Ghi chú', kieu: 'chu', soGiaTri: 30, lamDauVaoDuoc: false },
    ]);
  });

  it('chữ số có dấu phẩy thập phân kiểu Việt Nam được hiểu là số', () => {
    const bang = taoBang(['Nhiệt độ'], [['25,5'], ['30,1'], ['-1,5'], ['nóng']]);
    expect(phanTichCot(bang)[0]?.kieu).toBe('so');
  });
});

describe('UC-D2: chọn cột đầu vào và cột cần đoán', () => {
  it('bảng hợp lệ trả dữ liệu sẵn cho cây quyết định', () => {
    const { ketQua, bang } = chuanBiBangDuDoan(bangThoiTiet(), CHON);
    expect(ketQua).toEqual({ hopLe: true, loi: [] });
    expect(bang?.cotVao).toEqual([
      { ten: 'Nhiệt độ', kieu: 'so' },
      { ten: 'Độ ẩm', kieu: 'so' },
      { ten: 'Hướng gió', kieu: 'chu', giaTri: ['Bắc', 'Đông', 'Nam', 'Tây'] },
    ]);
    expect(bang?.lop).toEqual(['Có', 'Không']);
    expect(bang?.x[0]).toEqual([20, 50, 'Đông']);
    expect(bang?.y[0]).toBe('Có');
    expect(bang?.x).toHaveLength(25);
    expect(bang?.soDongTrongFile[0]).toBe(2);
  });

  it('số viết "25,5" được đổi thành 25.5', () => {
    const { bang } = chuanBiBangDuDoan(bangThoiTiet(25, (d) => (d[0]![0] = '25,5')), CHON);
    expect(bang?.x[0]?.[0]).toBe(25.5);
  });

  it.each([
    ['chưa chọn cột đầu vào', { cotVao: [], cotDoan: 'Mưa' }],
    ['cột cần đoán cũng là cột đầu vào', { cotVao: ['Nhiệt độ', 'Mưa'], cotDoan: 'Mưa' }],
    ['tên cột không có trong bảng', { cotVao: ['Gió'], cotDoan: 'Mưa' }],
    ['chọn một cột hai lần', { cotVao: ['Nhiệt độ', 'Nhiệt độ'], cotDoan: 'Mưa' }],
  ])('%s thì báo lỗi UC-D2', (_moTa, chon) => {
    const { ketQua, bang } = chuanBiBangDuDoan(bangThoiTiet(), chon);
    expect(bang).toBeNull();
    expect(ketQua.loi[0]?.ma).toBe('UC-D2');
  });
});

describe('BR-D01: cột đầu vào là số hoặc chữ thuộc vài giá trị cố định', () => {
  it('cột chữ có quá nhiều giá trị khác nhau thì không làm đầu vào được', () => {
    const bang = bangThoiTiet(30, (d) => d.forEach((dong, i) => (dong[2] = `Hướng ${i}`)));
    const { ketQua } = chuanBiBangDuDoan(bang, CHON);
    expect(ketQua.loi).toEqual([
      expect.objectContaining({ ma: 'BR-D01', viTri: { cot: 'Hướng gió' } }),
    ]);
  });

  it('luồng 3a: chữ trong cột số thì tô đỏ đúng ô', () => {
    const { ketQua } = chuanBiBangDuDoan(bangThoiTiet(25, (d) => (d[4]![1] = 'ẩm lắm')), CHON);
    expect(ketQua.loi).toEqual([
      { ma: 'BR-D01', thongBao: 'Ô B6 có chữ "ẩm lắm" trong cột số Độ ẩm.', viTri: { cot: 'Độ ẩm', dong: 6 } },
    ]);
  });
});

describe('luồng 3a: ô trống, và học sinh chọn bỏ dòng', () => {
  it('bảng bắt đầu ở cột C thì ô lỗi báo đúng cột trong file', () => {
    const goc = bangThoiTiet(25, (d) => (d[0]![0] = null));
    const lech: Bang = { ...goc, cotTrongFile: goc.cotTrongFile.map((c) => c + 2) };
    expect(chuanBiBangDuDoan(lech, CHON).ketQua.loi[0]?.thongBao).toBe('Ô C2 đang trống.');
  });

  it('ô trống ở cột đầu vào hay cột cần đoán thì chỉ rõ vị trí', () => {
    const { ketQua } = chuanBiBangDuDoan(
      bangThoiTiet(25, (d) => {
        d[0]![0] = null;
        d[2]![3] = null;
      }),
      CHON,
    );
    expect(ketQua.loi.map((l) => [l.ma, l.thongBao, l.viTri])).toEqual([
      ['UC-D3', 'Ô A2 đang trống.', { cot: 'Nhiệt độ', dong: 2 }],
      ['UC-D3', 'Ô D4 đang trống.', { cot: 'Mưa', dong: 4 }],
    ]);
  });

  it('chọn bỏ dòng lỗi thì hết lỗi, dòng đó không vào dữ liệu', () => {
    const { ketQua, bang } = chuanBiBangDuDoan(
      bangThoiTiet(25, (d) => (d[0]![0] = null)),
      { ...CHON, boDong: [2] },
    );
    expect(ketQua.hopLe).toBe(true);
    expect(bang?.x).toHaveLength(24);
    expect(bang?.soDongTrongFile[0]).toBe(3);
  });

  it('báo tối đa 100 ô lỗi, kèm một dòng nói còn bao nhiêu ô nữa', () => {
    const bang = bangThoiTiet(250, (d) => d.forEach((dong, i) => i % 2 === 0 && (dong[0] = null)));
    const { ketQua } = chuanBiBangDuDoan(bang, CHON);
    expect(ketQua.loi).toHaveLength(CAU_HINH.duDoan.soLoiBaoToiDa + 1);
    expect(ketQua.loi.at(-1)?.thongBao).toBe('Còn 25 ô lỗi khác.');
  });

  it('cột cần đoán trống hẳn thì báo một lỗi cho cột, không báo từng ô', () => {
    const { ketQua } = chuanBiBangDuDoan(bangThoiTiet(25, (d) => d.forEach((dong) => (dong[3] = null))), CHON);
    expect(ketQua.loi).toEqual([{ ma: 'BR-D02', thongBao: 'Cột "Mưa" chưa có số liệu nào.', viTri: { cot: 'Mưa' } }]);
  });

  it('P29: "0.125" bắt đầu bằng 0 thì rõ là số lẻ', () => {
    const { bang } = chuanBiBangDuDoan(bangThoiTiet(25, (d) => (d[0]![1] = '0.125')), CHON);
    expect(bang?.x[0]?.[1]).toBe(0.125);
  });

  it('P29: "1.013" không biết là 1013 hay 1,013 thì hỏi lại, không tự đoán', () => {
    const { ketQua } = chuanBiBangDuDoan(bangThoiTiet(25, (d) => (d[0]![1] = '1.013')), CHON);
    expect(ketQua.loi).toEqual([
      expect.objectContaining({ ma: 'BR-D01', thongBao: expect.stringMatching(/không biết là 1013 hay 1,013/) as unknown }),
    ]);
  });

  it('cả cột trống thì báo một lỗi cho cột, không báo từng ô', () => {
    const { ketQua } = chuanBiBangDuDoan(bangThoiTiet(25, (d) => d.forEach((dong) => (dong[0] = null))), CHON);
    expect(ketQua.loi).toEqual([
      { ma: 'BR-D01', thongBao: 'Cột "Nhiệt độ" chưa có số liệu nào.', viTri: { cot: 'Nhiệt độ' } },
    ]);
  });
});

describe('BR-D02: cột cần đoán có ít nhất 2 giá trị', () => {
  it('luồng 3b: ngày nào cũng mưa thì báo không học được', () => {
    const { ketQua } = chuanBiBangDuDoan(bangThoiTiet(25, (d) => d.forEach((dong) => (dong[3] = 'Có'))), CHON);
    expect(ketQua.loi).toEqual([expect.objectContaining({ ma: 'BR-D02', viTri: { cot: 'Mưa' } })]);
    expect(ketQua.loi[0]?.thongBao).toMatch(/thêm dữ liệu/);
  });

  it('cột cần đoán quá nhiều giá trị khác nhau thì báo', () => {
    const { ketQua } = chuanBiBangDuDoan(bangThoiTiet(30, (d) => d.forEach((dong, i) => (dong[3] = `Kết quả ${i}`))), CHON);
    expect(ketQua.loi[0]?.ma).toBe('BR-D02');
  });

  it.each([
    ['hoa thường', ['Có', 'có']],
    ['khoảng trắng', ['Không mưa', 'Không  mưa']],
    ['số và chữ số', [25.5, '25,5']],
  ] as [string, GiaTriO[]][])('cùng giá trị nhưng viết khác (%s) thì báo, không thành hai lớp', (_moTa, [a, b]) => {
    const { ketQua } = chuanBiBangDuDoan(bangThoiTiet(25, (d) => d.forEach((dong, i) => (dong[3] = i < 10 ? (a ?? null) : i < 20 ? (b ?? null) : 'Khác'))), CHON);
    expect(ketQua.loi).toEqual([expect.objectContaining({ ma: 'BR-D02', thongBao: expect.stringMatching(/hãy viết giống nhau/) as unknown })]);
  });

  it('cột chữ đầu vào có "Đông" và "đông" thì báo', () => {
    const { ketQua } = chuanBiBangDuDoan(bangThoiTiet(25, (d) => (d[0]![2] = 'đông')), CHON);
    expect(ketQua.loi).toEqual([expect.objectContaining({ ma: 'BR-D01', viTri: { cot: 'Hướng gió' } })]);
  });

  it('cột cần đoán là số thì mỗi số là một lớp', () => {
    const { bang } = chuanBiBangDuDoan(bangThoiTiet(25, (d) => d.forEach((dong, i) => (dong[3] = i % 2))), CHON);
    expect(bang?.lop).toEqual(['0', '1']);
  });
});

describe('BR-D03: tối thiểu 20 dòng', () => {
  it('19 dòng thì báo', () => {
    const { ketQua } = chuanBiBangDuDoan(bangThoiTiet(19), CHON);
    expect(ketQua.loi).toEqual([expect.objectContaining({ ma: 'BR-D03' })]);
  });

  it('20 dòng nhưng bỏ bớt còn 19 thì cũng báo', () => {
    const { ketQua } = chuanBiBangDuDoan(bangThoiTiet(20), { ...CHON, boDong: [5] });
    expect(ketQua.loi).toEqual([expect.objectContaining({ ma: 'BR-D03' })]);
  });

  it('đủ 20 dòng thì được', () => {
    expect(chuanBiBangDuDoan(bangThoiTiet(20), CHON).ketQua.hopLe).toBe(true);
  });
});
