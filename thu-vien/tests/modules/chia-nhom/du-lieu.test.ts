import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { taoBang, type Bang, type GiaTriO } from '../../../src/chung/doc-bang.js';
import { chuanBiBangChiaNhom } from '../../../src/modules/chia-nhom/index.js';

/** 8 dòng: Tên (chữ), Chiều cao, Cân nặng. Dòng 1 là tiêu đề nên dòng dữ liệu bắt đầu ở dòng 2. */
function bangMau(sua: (dong: GiaTriO[][]) => void = () => undefined): Bang {
  const dong: GiaTriO[][] = Array.from({ length: 8 }, (_, i) => [`Bạn ${i + 1}`, 140 + i * 3, `${30 + i},5`]);
  sua(dong);
  return taoBang(['Tên', 'Chiều cao', 'Cân nặng'], dong);
}
const CHON = { cot: ['Chiều cao', 'Cân nặng'] };

describe('UC-G1: chọn cột số để chia nhóm', () => {
  it('UC-G1: lấy đúng các cột đã chọn thành số, nhận dấu phẩy thập phân, giữ số dòng trong file', () => {
    const { ketQua, bang } = chuanBiBangChiaNhom(bangMau(), CHON);
    expect(ketQua.hopLe).toBe(true);
    expect(bang?.cot).toEqual(['Chiều cao', 'Cân nặng']);
    expect(bang?.x[0]).toEqual([140, 30.5]);
    expect(bang?.x).toHaveLength(8);
    expect(bang?.soDongTrongFile).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it.each([
    ['chưa chọn cột nào', { cot: [] }, 'ít nhất một cột'],
    ['cột không có trong bảng', { cot: ['Tuổi'] }, '"Tuổi"'],
    ['chọn một cột hai lần', { cot: ['Chiều cao', 'Chiều cao'] }, 'hai lần'],
  ])('UC-G1: %s thì báo', (_ten, chon, chua) => {
    const { ketQua, bang } = chuanBiBangChiaNhom(bangMau(), chon);
    expect(bang).toBeNull();
    expect(ketQua.loi[0]?.ma).toBe('UC-G1');
    expect(ketQua.loi[0]?.thongBao).toContain(chua);
  });

  it('UC-G1: ô trống chỉ rõ tên ô và vị trí', () => {
    const { ketQua } = chuanBiBangChiaNhom(bangMau((d) => ((d[2] ?? [])[1] = null)), CHON);
    expect(ketQua.loi).toEqual([{ ma: 'UC-G1', thongBao: 'Ô B4 đang trống.', viTri: { cot: 'Chiều cao', dong: 4 } }]);
  });

  it('BR-G03: chữ trong cột số chỉ rõ ô, số mơ hồ thì hỏi lại', () => {
    const { ketQua } = chuanBiBangChiaNhom(
      bangMau((d) => {
        (d[0] ?? [])[2] = 'nặng';
        (d[1] ?? [])[1] = '1.013';
      }),
      CHON,
    );
    expect(ketQua.loi.map((l) => [l.ma, l.viTri?.dong, l.viTri?.cot])).toEqual([
      ['BR-G03', 2, 'Cân nặng'],
      ['BR-G03', 3, 'Chiều cao'],
    ]);
    expect(ketQua.loi[0]?.thongBao).toBe('Ô C2 có chữ "nặng", Chia nhóm chỉ dùng cột số.');
    expect(ketQua.loi[1]?.thongBao).toContain('ngăn hàng nghìn');
  });

  it('BR-G03: chọn cột chữ thì báo một lỗi cho cả cột, không báo từng ô', () => {
    const { ketQua } = chuanBiBangChiaNhom(bangMau(), { cot: ['Tên', 'Chiều cao'] });
    expect(ketQua.loi).toEqual([
      { ma: 'BR-G03', thongBao: 'Cột "Tên" không phải cột số. Chia nhóm chỉ dùng cột số.', viTri: { cot: 'Tên' } },
    ]);
  });

  it('UC-G1: chọn bỏ dòng lỗi thì hết lỗi, dòng đó không vào dữ liệu', () => {
    const bang = bangMau((d) => ((d[2] ?? [])[1] = null));
    const { ketQua, bang: ra } = chuanBiBangChiaNhom(bang, { ...CHON, boDong: [4] });
    expect(ketQua.hopLe).toBe(true);
    expect(ra?.soDongTrongFile).not.toContain(4);
    expect(ra?.x).toHaveLength(7);
  });

  it('BR-G02: chưa đủ 3 × 2 = 6 mẫu thì báo ngay, chưa cần biết K', () => {
    const { ketQua } = chuanBiBangChiaNhom(bangMau(), { ...CHON, boDong: [2, 3, 4] });
    expect(ketQua.loi.map((l) => l.ma)).toEqual(['BR-G02']);
    expect(ketQua.loi[0]?.thongBao).toContain('6');
  });

  it('báo tối đa số ô lỗi đã định, kèm một dòng nói còn bao nhiêu', () => {
    const toiDa = CAU_HINH.chiaNhom.soLoiBaoToiDa;
    const dong: GiaTriO[][] = Array.from({ length: toiDa + 20 }, () => [null, 1]);
    const { ketQua } = chuanBiBangChiaNhom(taoBang(['A', 'B'], [[1, 1], ...dong]), { cot: ['A', 'B'] });
    expect(ketQua.loi).toHaveLength(toiDa + 1);
    expect(ketQua.loi.at(-1)?.thongBao).toBe('Còn 20 ô lỗi khác.');
  });

  it('bảng không bắt đầu ở cột A: tên ô theo cột thật trong file', () => {
    const bang: Bang = { ...bangMau((d) => ((d[0] ?? [])[1] = null)), cotTrongFile: [2, 3, 4] };
    expect(chuanBiBangChiaNhom(bang, CHON).ketQua.loi[0]?.thongBao).toBe('Ô D2 đang trống.');
  });
});
