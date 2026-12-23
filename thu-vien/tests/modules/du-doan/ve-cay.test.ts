import { describe, expect, it } from 'vitest';
import {
  cayDeVe,
  duDoanNgayMoi,
  huanLuyenCay,
  type BangDuDoan,
  type CayQuyetDinh,
  type NutCay,
} from '../../../src/modules/du-doan/index.js';

const giua = (a: number, b: number) => Math.fround(a) / 2 + Math.fround(b) / 2;

/** Độ ẩm > 80,5 thì sang phải (lá Mưa nhiều); không thì hỏi Trời là "Nắng". Thứ tự nút: 0, 1, 2, 3, 4. */
const GOC: NutCay = {
  loai: 'chia',
  dacTrung: 0,
  nguong: giua(80, 81),
  soMau: [6, 4],
  trai: {
    loai: 'chia',
    dacTrung: 2,
    nguong: 0.5,
    soMau: [5, 1],
    trai: { loai: 'la', soMau: [1, 1] },
    phai: { loai: 'la', soMau: [4, 0] },
  },
  phai: { loai: 'la', soMau: [1, 3] },
};

const CAY: CayQuyetDinh = {
  cotVao: [
    { ten: 'Độ ẩm', kieu: 'so' },
    { ten: 'Trời', kieu: 'chu', giaTri: ['Mưa', 'Nắng'] },
  ],
  dacTrung: [],
  lop: ['Không mưa', 'Mưa'],
  doSau: 3,
  goc: GOC,
};

describe('UC-D4: trả cây để vẽ', () => {
  it('UC-D4: mỗi nút có câu hỏi, nhánh Có/Không, số dòng, xác suất và kết quả đa số', () => {
    const nut = cayDeVe(CAY);
    expect(nut).toHaveLength(5);
    expect(nut[0]).toEqual({
      id: 0,
      tang: 0,
      cha: null,
      soDong: 10,
      soMau: [6, 4],
      lop: 'Không mưa',
      xacSuat: [0.6, 0.4],
      cauHoi: { cot: 'Độ ẩm', kieu: 'so', nguong: giua(80, 81), nguongHienThi: 80.5, chu: 'Độ ẩm > 80,5?' },
      co: 4,
      khong: 1,
    });
    expect(nut[1]?.cauHoi).toEqual({ cot: 'Trời', kieu: 'chu', giaTri: 'Nắng', chu: 'Trời là "Nắng"?' });
    expect([nut[1]?.co, nut[1]?.khong, nut[1]?.cha, nut[1]?.tang]).toEqual([3, 2, 0, 1]);
    expect(nut[4]).toMatchObject({ id: 4, tang: 1, cha: 0, lop: 'Mưa', xacSuat: [0.25, 0.75], cauHoi: null, co: null, khong: null });
  });

  it('UC-D4: ngưỡng hiện số gọn nhưng vẫn nằm đúng giữa hai giá trị', () => {
    const ve = (nguong: number) => cayDeVe({ ...CAY, goc: { ...GOC, nguong } })[0]?.cauHoi;
    expect(ve(giua(23.7, 23.8))).toMatchObject({ nguongHienThi: 23.75, chu: 'Độ ẩm > 23,75?' });
    expect(ve(giua(1234567, 1234568))).toMatchObject({ nguongHienThi: 1234567.5, chu: 'Độ ẩm > 1234567,5?' });
    expect(ve(giua(-3, -2))).toMatchObject({ chu: 'Độ ẩm > -2,5?' });
  });

  it('BA 7 tiêu chí 4: cây sâu 4 tầng trả đủ mọi nhánh, không cắt nút nào', () => {
    const x = Array.from({ length: 80 }, (_, i) => [i]);
    const bang: BangDuDoan = {
      cotVao: [{ ten: 'Ngày', kieu: 'so' }],
      x,
      y: x.map(([v]) => (Math.floor((v ?? 0) / 3) % 2 === 0 ? 'A' : 'B')),
      lop: ['A', 'B'],
      soDongTrongFile: x.map((_, i) => i + 2),
    };
    const { cay } = huanLuyenCay(bang, { hatGiong: 1, doSau: 4 });
    const nut = cayDeVe(cay);
    const la = nut.filter((n) => n.cauHoi === null);
    expect(Math.max(...nut.map((n) => n.tang))).toBe(4);
    expect(nut).toHaveLength(2 * la.length - 1);
    expect(nut.map((n) => n.id)).toEqual(nut.map((_, i) => i));
    for (const n of nut) {
      if (n.cauHoi === null) continue;
      expect([nut[n.co ?? -1]?.cha, nut[n.khong ?? -1]?.cha]).toEqual([n.id, n.id]);
    }
    expect(la.reduce((s, n) => s + n.soDong, 0)).toBe(nut[0]?.soDong);
  });
});

describe('UC-D5: dự đoán ngày mới kèm xác suất và nhánh đã đi', () => {
  it('UC-D5: trả kết quả, xác suất từng lớp và các nút đã đi qua theo thứ tự', () => {
    expect(duDoanNgayMoi(CAY, [85, 'Nắng']).duDoan).toEqual({ lop: 'Mưa', xacSuat: [0.25, 0.75], duongDi: [0, 4] });
    expect(duDoanNgayMoi(CAY, [70, 'Nắng']).duDoan).toEqual({ lop: 'Không mưa', xacSuat: [1, 0], duongDi: [0, 1, 3] });
  });

  it('UC-D5: nhận số có dấu phẩy, bỏ khoảng trắng, không phân biệt hoa thường và cách gõ dấu', () => {
    expect(duDoanNgayMoi(CAY, ['70,5', ' Mưa ']).duDoan?.duongDi).toEqual([0, 1, 2]);
    expect(duDoanNgayMoi(CAY, [70, 'Nắng'.normalize('NFD')]).duDoan?.duongDi).toEqual([0, 1, 3]);
    expect(duDoanNgayMoi(CAY, [70, 'nắng']).duDoan?.duongDi).toEqual([0, 1, 3]);
  });

  it('UC-D5: hai lớp bằng nhau thì lấy lớp đứng trước', () => {
    expect(duDoanNgayMoi(CAY, [70, 'Mưa']).duDoan).toMatchObject({ lop: 'Không mưa', xacSuat: [0.5, 0.5] });
  });

  it.each([
    ['ô trống', [null, 'Nắng'], 'Độ ẩm', 'Độ ẩm'],
    ['chữ trong cột số', ['nóng', 'Nắng'], 'Độ ẩm', '"nóng"'],
    ['số viết mơ hồ', ['1.013', 'Nắng'], 'Độ ẩm', 'ngăn hàng nghìn'],
    ['số quá lớn', [1e39, 'Nắng'], 'Độ ẩm', 'quá lớn'],
    ['ô số nhận NaN', [Number.NaN, 'Nắng'], 'Độ ẩm', 'cần là số'],
    ['giá trị chữ chưa từng gặp', [70, 'Tuyết'], 'Trời', 'Mưa, Nắng'],
  ] as const)('UC-D5: %s thì báo đúng cột, không dự đoán', (_ten, dong, cot, chua) => {
    const { ketQua, duDoan } = duDoanNgayMoi(CAY, dong);
    expect(duDoan).toBeNull();
    expect(ketQua.hopLe).toBe(false);
    expect(ketQua.loi[0]).toMatchObject({ ma: 'UC-D5', viTri: { cot } });
    expect(ketQua.loi[0]?.thongBao).toContain(chua);
  });

  it('UC-D5: thiếu hay thừa giá trị thì báo cần đủ số cột', () => {
    const { ketQua, duDoan } = duDoanNgayMoi(CAY, [70]);
    expect(duDoan).toBeNull();
    expect(ketQua.loi).toEqual([{ ma: 'UC-D5', thongBao: 'Cần nhập đủ 2 giá trị: Độ ẩm, Trời.' }]);
  });

  it('UC-D5: báo hết các ô lỗi một lần', () => {
    expect(duDoanNgayMoi(CAY, [null, 'Tuyết']).ketQua.loi.map((l) => l.viTri?.cot)).toEqual(['Độ ẩm', 'Trời']);
  });
});
