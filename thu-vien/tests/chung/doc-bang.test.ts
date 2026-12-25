import { deflateSync, zipSync } from 'fflate';
import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../src/chung/cau-hinh.js';
import { docBang, taoBang, tenO, type GiaTriO } from '../../src/chung/doc-bang.js';

type Dong = (GiaTriO | Date | boolean | { t: 'n'; v: number; f: string } | { t: 'e'; v: number })[];

function fileExcel(cacDong: Dong[], loai: 'xlsx' | 'biff8', batDau = 'A1', trangTruoc?: Dong[]): Uint8Array {
  const trang = XLSX.utils.sheet_add_aoa(XLSX.utils.aoa_to_sheet([]), cacDong, { cellDates: true, origin: batDau });
  const so = XLSX.utils.book_new();
  if (trangTruoc) XLSX.utils.book_append_sheet(so, XLSX.utils.aoa_to_sheet(trangTruoc), 'Trang trống');
  XLSX.utils.book_append_sheet(so, trang, 'Trang 1');
  return new Uint8Array(XLSX.write(so, { type: 'array', bookType: loai }) as ArrayBuffer);
}

const csv = (chu: string) => new TextEncoder().encode(chu);

const THOI_TIET: Dong[] = [
  ['Nhiệt độ', 'Độ ẩm', 'Hướng gió', 'Mưa'],
  [25.5, 80, 'Đông', 'Có'],
  [30, 60, 'Tây', 'Không'],
];

describe('UC-D1, BR-D07: đọc .xlsx, .xls, .csv ngay trên máy', () => {
  it.each(['xlsx', 'biff8'] as const)('BA 7.4: đọc %s có tiêu đề tiếng Việt có dấu', async (loai) => {
    const bang = await docBang(fileExcel(THOI_TIET, loai), `thoi-tiet.${loai === 'xlsx' ? 'xlsx' : 'xls'}`);
    expect(bang.tenCot).toEqual(['Nhiệt độ', 'Độ ẩm', 'Hướng gió', 'Mưa']);
    expect(bang.dong).toEqual([
      [25.5, 80, 'Đông', 'Có'],
      [30, 60, 'Tây', 'Không'],
    ]);
    expect(bang.soDongTrongFile).toEqual([2, 3]);
  });

  it('BA 7.4: đọc .csv UTF-8 có BOM, phân cách bằng dấu phẩy', async () => {
    const bang = await docBang(csv('\uFEFFNhiệt độ,Độ ẩm,Mưa\n25.5,80,Có\n30,60,Không\n'), 'a.csv');
    expect(bang.tenCot).toEqual(['Nhiệt độ', 'Độ ẩm', 'Mưa']);
    expect(bang.dong).toEqual([
      ['25.5', '80', 'Có'],
      ['30', '60', 'Không'],
    ]);
  });

  it('CSV kiểu Excel tiếng Việt (chấm phẩy, dấu phẩy thập phân) không bị đọc 25,5 thành 255', async () => {
    const bang = await docBang(csv('Nhiệt độ;Mưa\n25,5;Có\n'), 'a.csv');
    expect(bang.tenCot).toEqual(['Nhiệt độ', 'Mưa']);
    expect(bang.dong).toEqual([['25,5', 'Có']]);
  });

  it('bỏ dòng trống nhưng giữ đúng số dòng trong file để báo ô lỗi', async () => {
    const bang = await docBang(fileExcel([['A', 'B'], [1, 2], [], [null, null], [3, 4]], 'xlsx'), 'a.xlsx');
    expect(bang.dong).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(bang.soDongTrongFile).toEqual([2, 5]);
  });

  it('ô trống thành null, chữ được cắt khoảng trắng hai đầu, ngày thành YYYY-MM-DD theo giờ máy', async () => {
    const bang = await docBang(fileExcel([['Ngày', 'Ghi chú', 'Số'], [new Date(2026, 0, 5), '  mưa to  ', null]], 'xlsx'), 'a.xlsx');
    expect(bang.dong).toEqual([['2026-01-05', 'mưa to', null]]);
  });

  it('ô công thức lấy giá trị đã lưu sẵn trong file', async () => {
    const bang = await docBang(fileExcel([['A', 'B'], [2, { t: 'n', v: 7, f: 'A2*100' }]], 'xlsx'), 'a.xlsx');
    expect(bang.dong).toEqual([[2, 7]]);
  });

  it('bảng không bắt đầu ở ô A1: số dòng trong file vẫn đúng', async () => {
    const bang = await docBang(fileExcel([['A', 'B'], [1, 2]], 'xlsx', 'C3'), 'a.xlsx');
    expect(bang.tenCot).toEqual(['A', 'B']);
    expect(bang.soDongTrongFile).toEqual([4]);
    expect(bang.cotTrongFile).toEqual([2, 3]);
  });

  it('cột trống xen giữa bảng bị bỏ, các cột còn lại giữ đúng cột trong file', async () => {
    const bang = await docBang(fileExcel([['A', null, 'C'], [1, null, 3]], 'xlsx'), 'a.xlsx');
    expect(bang.tenCot).toEqual(['A', 'C']);
    expect(bang.dong).toEqual([[1, 3]]);
    expect(bang.cotTrongFile).toEqual([0, 2]);
  });

  it('bảng bắt đầu ở dòng 11 có đủ 5.000 dòng vẫn đọc được, không bị cắt', async () => {
    const dong: Dong[] = [['A']];
    for (let i = 0; i < CAU_HINH.bang.soDongToiDa; i++) dong.push([i]);
    const bang = await docBang(fileExcel(dong, 'xlsx', 'A11'), 'a.xlsx');
    expect(bang.dong).toHaveLength(CAU_HINH.bang.soDongToiDa);
    expect(bang.soDongTrongFile.at(-1)).toBe(11 + CAU_HINH.bang.soDongToiDa);
  });

  it('ô lỗi công thức (#DIV/0!) giữ nguyên chữ, không thành ô trống', async () => {
    const bang = await docBang(fileExcel([['A', 'B'], [1, { t: 'e', v: 0x07 }]], 'xlsx'), 'a.xlsx');
    expect(bang.dong).toEqual([[1, '#DIV/0!']]);
  });

  it('P26: Đọc mở file thì lỗi mang mã UC-V2 của Đọc', async () => {
    await expect(docBang(csv('A,B\n'), 'a.csv', 'UC-V2')).rejects.toMatchObject({ ma: 'UC-V2' });
    expect(() => taoBang(['A', 'A'], [[1, 2]], 'UC-V2')).toThrow(expect.objectContaining({ ma: 'UC-V2' }));
  });

  it('cột không có tên và không có dữ liệu ở cuối bảng thì bỏ', async () => {
    const bang = await docBang(fileExcel([['A', 'B', null], [1, 2, null]], 'xlsx'), 'a.xlsx');
    expect(bang.tenCot).toEqual(['A', 'B']);
  });

  it.each([
    ['chấm phẩy, toàn số có dấu phẩy thập phân', 'Nhiệt độ;Độ ẩm\n25,5;80,5\n26,1;81,2\n27,3;79,9\n', ['Nhiệt độ', 'Độ ẩm'], ['25,5', '80,5']],
    ['tên cột có dấu phẩy, phân cách bằng chấm phẩy', 'Nhiệt độ (°C), TB;Mưa\n25,5;Có\n', ['Nhiệt độ (°C), TB', 'Mưa'], ['25,5', 'Có']],
    ['tab', 'A\tB\n1,5\t2\n', ['A', 'B'], ['1,5', '2']],
    ['phẩy, ô có ngoặc kép chứa chấm phẩy', 'A,B\n"x;y",2\n', ['A', 'B'], ['x;y', '2']],
  ])('CSV: dấu phân cách lấy từ dòng tiêu đề (%s)', async (_moTa, chu, tenCot, dongDau) => {
    const bang = await docBang(csv(chu), 'a.csv');
    expect(bang.tenCot).toEqual(tenCot);
    expect(bang.dong[0]).toEqual(dongDau);
  });

  it('CSV có cột trống ở đầu: bỏ cột trống, giữ đúng cột trong file', async () => {
    const bang = await docBang(csv(',,A,B\n,,1,2\n'), 'a.csv');
    expect(bang.tenCot).toEqual(['A', 'B']);
    expect(bang.cotTrongFile).toEqual([2, 3]);
  });

  it('ô giờ và ô ngày giờ giữ phần giờ', async () => {
    const bang = await docBang(
      fileExcel([['Giờ đo', 'Lúc'], [new Date(1899, 11, 30, 7, 30), new Date(2026, 0, 5, 18, 0)]], 'xlsx'),
      'a.xlsx',
    );
    expect(bang.dong).toEqual([['07:30', '2026-01-05 18:00']]);
  });

  it('P29: file Excel khai vùng tới dòng 10.000 (định dạng kéo dài) thì báo và hướng dẫn xóa dòng thừa', async () => {
    const dong: Dong[] = [['A']];
    for (let i = 0; i < 30; i++) dong.push([i]);
    const trang = XLSX.utils.aoa_to_sheet(dong);
    trang['!ref'] = 'A1:B10000';
    const so = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(so, trang, 'Trang 1');
    const loi: unknown = await docBang(new Uint8Array(XLSX.write(so, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer), 'a.xlsx').catch(
      (e: unknown) => e,
    );
    expect(loi).toMatchObject({ ma: 'UC-D1', thongBao: expect.stringMatching(/xóa các dòng thừa/) as unknown });
  });
});

describe('UC-D1 luồng 1a: file không đọc được hoặc quá giới hạn thì báo lỗi', () => {
  const MB = 1024 * 1024;

  it.each([
    ['đuôi file không hỗ trợ', csv('a,b\n1,2'), 'bang.pdf'],
    ['xlsx hỏng', csv('đây không phải file excel'), 'bang.xlsx'],
    ['xls hỏng', csv('đây không phải file excel'), 'bang.xls'],
    ['csv không phải UTF-8', new Uint8Array([0x4e, 0x68, 0x69, 0xea, 0x74, 0x0a, 0x31]), 'bang.csv'],
    ['file rỗng', new Uint8Array(0), 'bang.csv'],
    ['chỉ có tiêu đề, không có dòng nào', csv('A,B\n'), 'bang.csv'],
  ])('%s', async (_moTa, duLieu, ten) => {
    await expect(docBang(duLieu, ten)).rejects.toMatchObject({ ma: 'UC-D1' });
  });

  it('file quá 5 MB bị chặn trước khi đọc', async () => {
    await expect(docBang(new Uint8Array(CAU_HINH.bang.dungLuongFileToiDa + 1), 'a.csv')).rejects.toMatchObject({
      ma: 'UC-D1',
      thongBao: expect.stringMatching(/5 MB/) as unknown,
    });
  });

  it.each([
    ['zip', 'PK\u0003\u0004abcdef'],
    ['ký tự điều khiển (DBF)', '\u0003abc,def'],
    ['BIFF', '\t\u0004abc'],
    ['DBF bắt đầu bằng 1', '1\t\t\t'],
  ])('4.5: file .csv có dấu đầu của định dạng %s thì từ chối, không đưa SheetJS đọc như file nhị phân', async (_ten, chu) => {
    await expect(docBang(csv(chu), 'bang.csv')).rejects.toMatchObject({
      ma: 'UC-D1',
      thongBao: expect.stringMatching(/không phải bảng chữ/) as unknown,
    });
  });

  it('4.5: file .csv bắt đầu bằng cột "ID" hay "PK" bình thường vẫn đọc được', async () => {
    expect((await docBang(csv('ID,Tên\n1,An\n'), 'a.csv')).tenCot).toEqual(['ID', 'Tên']);
    expect((await docBang(csv('PKG,Tên\n1,An\n'), 'a.csv')).tenCot).toEqual(['PKG', 'Tên']);
  });

  it('4.5: nhiều mục trong mục lục trỏ chung một tệp thì từ chối, không giải nén lại cùng dữ liệu mãi', async () => {
    const goc = zipSync({ 'a.xml': new TextEncoder().encode('x'.repeat(1000)) }, { level: 9 });
    const v = new DataView(goc.buffer, goc.byteOffset, goc.byteLength);
    let eocd = goc.length - 22;
    while (v.getUint32(eocd, true) !== 0x06054b50) eocd--;
    const viTriMuc = v.getUint32(eocd + 16, true);
    const daiMuc = v.getUint32(eocd + 12, true);
    const muc = goc.slice(viTriMuc, viTriMuc + daiMuc);
    const soLan = 50;
    const ra = new Uint8Array(viTriMuc + daiMuc * soLan + 22);
    ra.set(goc.subarray(0, viTriMuc), 0);
    for (let i = 0; i < soLan; i++) ra.set(muc, viTriMuc + i * daiMuc);
    const vr = new DataView(ra.buffer);
    const cuoi = viTriMuc + daiMuc * soLan;
    ra.set(goc.subarray(eocd, eocd + 22), cuoi);
    vr.setUint16(cuoi + 8, soLan, true);
    vr.setUint16(cuoi + 10, soLan, true);
    vr.setUint32(cuoi + 12, daiMuc * soLan, true);
    await expect(docBang(ra, 'trung.xlsx')).rejects.toMatchObject({ ma: 'UC-D1' });
  });

  it('4.5: luồng nén chạy quá phần nén mục lục khai thì từ chối', async () => {
    const goc = zipSync({ 'a.xml': new TextEncoder().encode('xin chào '.repeat(500)) }, { level: 9 });
    const v = new DataView(goc.buffer, goc.byteOffset, goc.byteLength);
    let eocd = goc.length - 22;
    while (v.getUint32(eocd, true) !== 0x06054b50) eocd--;
    const viTriMuc = v.getUint32(eocd + 16, true);
    v.setUint32(viTriMuc + 20, 3, true); // khai phần nén chỉ 3 byte
    await expect(docBang(goc, 'cut.xlsx')).rejects.toMatchObject({ ma: 'UC-D1' });
  });

  it('file .xlsx là zip: chặn zip bomb trước khi đưa cho SheetJS', async () => {
    const bom = zipSync({ '[Content_Types].xml': new Uint8Array(10), 'xl/worksheets/sheet1.xml': new Uint8Array(60 * MB) }, { level: 9 });
    expect(bom.length).toBeLessThan(MB);
    await expect(docBang(bom, 'bom.xlsx')).rejects.toMatchObject({
      ma: 'UC-D1',
      thongBao: expect.stringMatching(/giải nén ra quá lớn/) as unknown,
    });
  });

  it.each(['sau mục lục', 'bên trong dữ liệu của một tệp không nén'] as const)(
    'file .xlsx giấu khối nén %s (chỉ SheetJS đọc tới qua mục lục) vẫn bị chặn',
    async (cachGiau) => {
      const bom = deflateSync(new Uint8Array(60 * MB), { level: 9 });
      const enc = new TextEncoder();
      const header = (ten: string, phuongThuc: number, nen: number, goc: number) => {
        const b = new Uint8Array(30 + ten.length);
        const v = new DataView(b.buffer);
        v.setUint32(0, 0x04034b50, true);
        v.setUint16(4, 20, true);
        v.setUint16(8, phuongThuc, true);
        v.setUint32(18, nen, true);
        v.setUint32(22, goc, true);
        v.setUint16(26, ten.length, true);
        b.set(enc.encode(ten), 30);
        return b;
      };
      const mucLuc = (ten: string, phuongThuc: number, nen: number, goc: number, viTri: number) => {
        const b = new Uint8Array(46 + ten.length);
        const v = new DataView(b.buffer);
        v.setUint32(0, 0x02014b50, true);
        v.setUint16(10, phuongThuc, true);
        v.setUint32(20, nen, true);
        v.setUint32(24, goc, true);
        v.setUint16(28, ten.length, true);
        v.setUint32(42, viTri, true);
        b.set(enc.encode(ten), 46);
        return b;
      };
      const noi = (phan: Uint8Array[]) => {
        const ket = new Uint8Array(phan.reduce((t, x) => t + x.length, 0));
        let o = 0;
        for (const x of phan) {
          ket.set(x, o);
          o += x.length;
        }
        return ket;
      };
      const tepBom = noi([header('xl/b.xml', 8, bom.length, 60 * MB), bom]);
      let truocMucLuc: Uint8Array;
      let viTriBom: number;
      let mlA: Uint8Array;
      if (cachGiau === 'sau mục lục') {
        truocMucLuc = noi([header('a.txt', 0, 2, 2), enc.encode('hi')]);
        mlA = mucLuc('a.txt', 0, 2, 2, 0);
        viTriBom = truocMucLuc.length + mlA.length + 46 + 'xl/b.xml'.length;
      } else {
        // a.txt không nén chứa nguyên tệp bom làm dữ liệu: đọc tuần tự chỉ thấy byte thô.
        truocMucLuc = noi([header('a.txt', 0, tepBom.length, tepBom.length), tepBom]);
        mlA = mucLuc('a.txt', 0, tepBom.length, tepBom.length, 0);
        viTriBom = 30 + 'a.txt'.length;
      }
      const mlB = mucLuc('xl/b.xml', 8, bom.length, 60 * MB, viTriBom);
      const cuoi = new Uint8Array(22);
      const vc = new DataView(cuoi.buffer);
      vc.setUint32(0, 0x06054b50, true);
      vc.setUint16(8, 2, true);
      vc.setUint16(10, 2, true);
      vc.setUint32(12, mlA.length + mlB.length, true);
      vc.setUint32(16, truocMucLuc.length, true);
      const file = noi(cachGiau === 'sau mục lục' ? [truocMucLuc, mlA, mlB, tepBom, cuoi] : [truocMucLuc, mlA, mlB, cuoi]);
      expect(file.length).toBeLessThan(MB);
      await expect(docBang(file, 'lech.xlsx')).rejects.toMatchObject({
        ma: 'UC-D1',
        thongBao: expect.stringMatching(/giải nén ra quá lớn/) as unknown,
      });
    },
  );

  it('quá nhiều dòng thì báo, không đọc cắt cụt', async () => {
    const dong: Dong[] = [['A']];
    for (let i = 0; i <= CAU_HINH.bang.soDongToiDa; i++) dong.push([i]);
    await expect(docBang(fileExcel(dong, 'xlsx'), 'a.xlsx')).rejects.toMatchObject({ ma: 'UC-D1' });
  });

  it('đủ 5.000 dòng, nhiều dòng trống, rồi thêm số liệu thì báo, không âm thầm bỏ phần sau', async () => {
    const dong: Dong[] = [['A']];
    for (let i = 0; i < CAU_HINH.bang.soDongToiDa; i++) dong.push([i]);
    for (let i = 0; i < 150; i++) dong.push([]);
    dong.push([1], [2]);
    await expect(docBang(fileExcel(dong, 'xlsx'), 'a.xlsx')).rejects.toMatchObject({ ma: 'UC-D1' });
  });

  it('trang đầu trống, số liệu ở trang sau thì nói rõ máy chỉ đọc trang đầu', async () => {
    const loi: unknown = await docBang(fileExcel([['A'], [1]], 'xlsx', 'A1', [[]]), 'a.xlsx').catch((e: unknown) => e);
    expect(loi).toMatchObject({ ma: 'UC-D1', thongBao: expect.stringMatching(/trang \(sheet\) đầu tiên/) as unknown });
  });

  it('CSV rất dài có nhiều dòng trống ở giữa thì báo, không âm thầm bỏ phần sau (CSV không có !fullref)', async () => {
    const chu = 'A\n' + '1\n'.repeat(4000) + '\n'.repeat(1099) + '2\n'.repeat(20000);
    await expect(docBang(csv(chu), 'a.csv')).rejects.toMatchObject({ ma: 'UC-D1' });
  });

  it('file .xlsx khai kích thước giải nén quá lớn thì chặn trước khi SheetJS cấp bộ nhớ', async () => {
    const file = fileExcel([['A'], [1]], 'xlsx');
    const xem = new DataView(file.buffer, file.byteOffset, file.byteLength);
    xem.setUint32(22, 600 * MB, true); // header tệp đầu tiên
    await expect(docBang(file, 'a.xlsx')).rejects.toMatchObject({
      ma: 'UC-D1',
      thongBao: expect.stringMatching(/giải nén ra quá lớn/) as unknown,
    });
  });

  it('bảng bắt đầu xa phía dưới (dòng 200) có 5.000 dòng thì báo, không âm thầm bỏ dòng cuối', async () => {
    const dong: Dong[] = [['A']];
    for (let i = 0; i < CAU_HINH.bang.soDongToiDa; i++) dong.push([i]);
    await expect(docBang(fileExcel(dong, 'xlsx', 'A200'), 'a.xlsx')).rejects.toMatchObject({ ma: 'UC-D1' });
    await expect(docBang(fileExcel(dong, 'biff8', 'A200'), 'a.xls')).rejects.toMatchObject({ ma: 'UC-D1' });
  });

  it('quá nhiều cột thì báo', async () => {
    const tieuDe = Array.from({ length: CAU_HINH.bang.soCotToiDa + 1 }, (_, i) => `C${i}`);
    await expect(docBang(fileExcel([tieuDe, tieuDe.map(() => 1)], 'xlsx'), 'a.xlsx')).rejects.toMatchObject({
      ma: 'UC-D1',
    });
  });

  it.each([
    ['tên cột trống mà cột có dữ liệu', [['A', null], [1, 2]]],
    ['hai cột trùng tên', [['A', 'A'], [1, 2]]],
    ['tên cột quá dài', [['a'.repeat(CAU_HINH.bang.doDaiTenCotToiDa + 1)], [1]]],
    ['ô chữ quá dài', [['A'], ['a'.repeat(CAU_HINH.bang.doDaiOToiDa + 1)]]],
  ] as [string, Dong[]][])('%s thì báo kèm vị trí', async (_moTa, dong) => {
    const loi: unknown = await docBang(fileExcel(dong, 'xlsx'), 'a.xlsx').catch((e: unknown) => e);
    expect(loi).toMatchObject({ ma: 'UC-D1', viTri: expect.anything() as unknown });
  });
});

describe('UC-D1: bảng gõ tay dùng cùng luật', () => {
  it('đánh số dòng như file: tiêu đề là dòng 1', () => {
    const bang = taoBang(['A', 'B'], [[1, 'x'], [2, null]]);
    expect(bang.soDongTrongFile).toEqual([2, 3]);
    expect(bang.cotTrongFile).toEqual([0, 1]);
  });

  it('báo lỗi tên cột trùng', () => {
    expect(() => taoBang(['A', 'A'], [[1, 2]])).toThrow(expect.objectContaining({ ma: 'UC-D1' }));
  });
});

describe('tenO: địa chỉ ô kiểu Excel', () => {
  it.each([
    [0, 2, 'A2'],
    [25, 7, 'Z7'],
    [26, 1, 'AA1'],
    [51, 10, 'AZ10'],
  ])('cột %i dòng %i là %s', (cot, dong, ten) => {
    expect(tenO(cot, dong)).toBe(ten);
  });
});
