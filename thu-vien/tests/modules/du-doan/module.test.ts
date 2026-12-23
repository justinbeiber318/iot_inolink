import { strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { taoBang, type GiaTriO } from '../../../src/chung/doc-bang.js';
import { docFileHlm, taoFileHlm } from '../../../src/chung/hlm/index.js';
import type { GoiMoHinh, TienTrien } from '../../../src/chung/khuon-module.js';
import {
  chuanBiBangDuDoan,
  danhGiaCay,
  huanLuyenCay,
  huanLuyenCayTungPhan,
  moduleDuDoan,
  type BangDuDoan,
  type DuLieuDuDoan,
} from '../../../src/modules/du-doan/index.js';

const TROI = ['Nắng', 'Mưa', 'Âm u'];
/** 60 ngày: mưa khi độ ẩm cao và trời không nắng, có vài ngày lệch để cây phải sâu. */
function bangMau(soDong = 60) {
  const dong: GiaTriO[][] = Array.from({ length: soDong }, (_, i) => {
    const doAm = 50 + ((i * 37) % 50);
    const troi = TROI[i % 3] ?? 'Nắng';
    const nhiet = 20 + ((i * 11) % 15);
    const mua = (doAm > 75 && troi !== 'Nắng') || i % 7 === 0 ? 'Có' : 'Không';
    return [nhiet, doAm, troi, mua];
  });
  return taoBang(['Nhiệt độ', 'Độ ẩm', 'Trời', 'Mưa'], dong);
}
const CHON = { cotVao: ['Nhiệt độ', 'Độ ẩm', 'Trời'], cotDoan: 'Mưa' };
const duLieu = (them: Partial<DuLieuDuDoan> = {}): DuLieuDuDoan => ({ bang: bangMau(), chon: CHON, hatGiong: 42, ...them });
const dungMoi = () => new AbortController().signal;
const khongBao = () => undefined;

function bangDuDoan(): BangDuDoan {
  const { bang } = chuanBiBangDuDoan(bangMau(), CHON);
  if (bang === null) throw new Error('bảng mẫu phải hợp lệ');
  return bang;
}

describe('moduleDuDoan theo khuôn chung', () => {
  it('UC-K1: kiểm tra bảng, cột, độ sâu và hạt giống trước khi học', () => {
    expect(moduleDuDoan.kiemTraDuLieu(duLieu()).hopLe).toBe(true);
    expect(moduleDuDoan.kiemTraDuLieu(duLieu({ chon: { cotVao: ['Nhiệt độ'], cotDoan: 'Không có' } })).loi[0]?.ma).toBe('UC-D2');
    expect(moduleDuDoan.kiemTraDuLieu(duLieu({ bang: bangMau(10) })).loi.map((l) => l.ma)).toContain('BR-D03');
    expect(moduleDuDoan.kiemTraDuLieu(duLieu({ doSau: 5 })).loi.map((l) => l.ma)).toEqual(['BR-D04']);
    expect(moduleDuDoan.kiemTraDuLieu(duLieu({ hatGiong: 1.5 })).loi.map((l) => l.ma)).toEqual(['BR-D05']);
  });

  it('dữ liệu sai thì huấn luyện từ chối bằng lỗi có mã', async () => {
    await expect(moduleDuDoan.huanLuyen(duLieu({ doSau: 0 }), khongBao, dungMoi())).rejects.toMatchObject({ ma: 'BR-D04' });
    await expect(moduleDuDoan.huanLuyen(duLieu({ bang: bangMau(10) }), khongBao, dungMoi())).rejects.toMatchObject({ ma: 'BR-D03' });
  });

  it('BR-D05: huấn luyện ra đúng cây và kết quả như hàm liền một mạch, cùng hạt giống', async () => {
    const moHinh = await moduleDuDoan.huanLuyen(duLieu({ doSau: 4 }), khongBao, dungMoi());
    const lienMach = huanLuyenCay(bangDuDoan(), { hatGiong: 42, doSau: 4 });
    expect(moHinh.cay).toEqual(lienMach.cay);
    expect(moHinh.hatGiong).toBe(42);
    expect(moHinh.danhGia).toEqual(danhGiaCay(bangDuDoan(), lienMach));
  });

  it('NFR-04: báo tiến độ từng nút, bước cuối là xong', async () => {
    const tienTrien: TienTrien[] = [];
    await moduleDuDoan.huanLuyen(duLieu(), (p) => tienTrien.push(p), dungMoi());
    expect(tienTrien.length).toBeGreaterThan(2);
    const cuoi = tienTrien.at(-1);
    expect(cuoi?.buoc).toBe(cuoi?.tongBuoc);
    expect(tienTrien.every((p, i) => i === 0 || p.buoc >= (tienTrien[i - 1]?.buoc ?? 0))).toBe(true);
  });

  it('NFR-04: xây cây nhả luồng nhiều lần, bấm Dừng giữa chừng thì từ chối DA-DUNG', async () => {
    let soLanNhuong = 0;
    const kq = await huanLuyenCayTungPhan(bangDuDoan(), { hatGiong: 42 }, { thoiGianMoiPhanMs: 0, nhuong: () => (soLanNhuong++, Promise.resolve()) });
    expect(soLanNhuong).toBeGreaterThan(10);
    expect(kq).toEqual(huanLuyenCay(bangDuDoan(), { hatGiong: 42 }));

    const dung = new AbortController();
    const hua = huanLuyenCayTungPhan(bangDuDoan(), { hatGiong: 42 }, { tinHieuDung: dung.signal, thoiGianMoiPhanMs: 0, nhuong: () => (dung.abort(), Promise.resolve()) });
    await expect(hua).rejects.toMatchObject({ ma: 'DA-DUNG' });
  });

  it('NFR-04: chuẩn bị bảng xong thì nhả luồng; bấm Dừng lúc đó thì không xây cây', async () => {
    const dung = new AbortController();
    const hua = moduleDuDoan.huanLuyen(duLieu(), khongBao, dung.signal);
    dung.abort();
    await expect(hua).rejects.toMatchObject({ ma: 'DA-DUNG' });
  });

  it('BA 6a: đã bấm Dừng trước khi học thì từ chối DA-DUNG', async () => {
    const dung = new AbortController();
    dung.abort();
    await expect(moduleDuDoan.huanLuyen(duLieu(), khongBao, dung.signal)).rejects.toMatchObject({ ma: 'DA-DUNG' });
  });

  it('UC-D5: dự đoán trả kết quả kèm xác suất và nhánh; dòng sai thì báo từng ô', async () => {
    const moHinh = await moduleDuDoan.huanLuyen(duLieu(), khongBao, dungMoi());
    const dung = await moduleDuDoan.duDoan(moHinh, [25, '90', 'Mưa']);
    expect(dung.ketQua.hopLe).toBe(true);
    expect(dung.duDoan?.duongDi[0]).toBe(0);
    const sai = await moduleDuDoan.duDoan(moHinh, [25, null, 'Tuyết']);
    expect(sai.duDoan).toBeNull();
    expect(sai.ketQua.loi.map((l) => l.viTri?.cot)).toEqual(['Độ ẩm', 'Trời']);
  });
});

describe('BR-D06: xuất, nhập mô hình Dự đoán', () => {
  it('BR-D06: gói có tên và kiểu từng cột, các lớp, độ sâu, hạt giống; không có kết quả từng dòng của học sinh', async () => {
    const moHinh = await moduleDuDoan.huanLuyen(duLieu(), khongBao, dungMoi());
    const goi = await moduleDuDoan.dongGoiMoHinh(moHinh);
    expect(Object.keys(goi.tep)).toEqual(['du-doan.json']);
    expect([goi.tenLop, goi.moHinhNen]).toEqual([['Có', 'Không'], null]);
    const noiDung = JSON.parse(new TextDecoder().decode(goi.tep['du-doan.json'])) as Record<string, unknown>;
    expect(Object.keys(noiDung).sort()).toEqual(['cotVao', 'danhGia', 'doSau', 'goc', 'hatGiong', 'lop', 'phienBan']);
    expect(noiDung.cotVao).toEqual([
      { ten: 'Nhiệt độ', kieu: 'so' },
      { ten: 'Độ ẩm', kieu: 'so' },
      { ten: 'Trời', kieu: 'chu', giaTri: ['Âm u', 'Mưa', 'Nắng'] },
    ]);
    expect(Object.keys(noiDung.danhGia as object).sort()).toEqual(['maTranNham', 'soDongKiemTra', 'soDung']);
  });

  it('P8: qua file .hlm rồi mở lại thì cây, kết quả kiểm tra và dự đoán giống hệt', async () => {
    const moHinh = await moduleDuDoan.huanLuyen(duLieu({ doSau: 4 }), khongBao, dungMoi());
    const file = await taoFileHlm({ chucNang: 'du-doan', goi: await moduleDuDoan.dongGoiMoHinh(moHinh) });
    const moLai = await moduleDuDoan.moGoiMoHinh((await docFileHlm(file, { chucNang: 'du-doan' })).goi);
    expect(moLai.cay).toEqual(moHinh.cay);
    expect(moLai.hatGiong).toBe(moHinh.hatGiong);
    expect({ ...moLai.danhGia, dong: [] }).toEqual({ ...moHinh.danhGia, dong: [] });
    for (const dong of bangMau().dong) {
      const vao = dong.slice(0, 3);
      expect(await moduleDuDoan.duDoan(moLai, vao)).toEqual(await moduleDuDoan.duDoan(moHinh, vao));
    }
  });

  const goiTu = (noiDung: unknown): GoiMoHinh => ({
    tep: { 'du-doan.json': strToU8(typeof noiDung === 'string' ? noiDung : JSON.stringify(noiDung)) },
    tenLop: [],
    moHinhNen: null,
  });
  const hopLe = async () =>
    JSON.parse(
      new TextDecoder().decode((await moduleDuDoan.dongGoiMoHinh(await moduleDuDoan.huanLuyen(duLieu(), khongBao, dungMoi()))).tep['du-doan.json']),
    ) as Record<string, unknown> & { goc: Record<string, unknown> };

  it('mở được gói hợp lệ, cây có nhiều tầng', async () => {
    const goc = await hopLe();
    expect((goc.goc.trai as { loai: string }).loai).toBe('chia');
    await expect(moduleDuDoan.moGoiMoHinh(goiTu(goc))).resolves.toBeTruthy();
  });

  type Sua = (g: Record<string, unknown> & { goc: Record<string, unknown> }) => unknown;
  it.each<[string, Sua | string | null]>([
    ['thiếu tệp', null],
    ['không phải JSON', '{cay'],
    ['thừa trường lạ', (g) => ({ ...g, them: 1 })],
    ['phiên bản lạ', (g) => ({ ...g, phienBan: 2 })],
    ['độ sâu vượt 4', (g) => ({ ...g, doSau: 5 })],
    ['cây sâu hơn độ sâu đã ghi', (g) => ({ ...g, doSau: 1 })],
    ['hạt giống âm', (g) => ({ ...g, hatGiong: -1 })],
    ['một lớp', (g) => ({ ...g, lop: ['Có'] })],
    ['lớp trùng', (g) => ({ ...g, lop: ['Có', 'Có'] })],
    ['tên cột trùng', (g) => ({ ...g, cotVao: [{ ten: 'A', kieu: 'so' }, { ten: 'A', kieu: 'so' }, { ten: 'B', kieu: 'chu', giaTri: ['x', 'y', 'z'] }] })],
    ['giá trị chữ trùng', (g) => ({ ...g, cotVao: [{ ten: 'A', kieu: 'so' }, { ten: 'B', kieu: 'so' }, { ten: 'C', kieu: 'chu', giaTri: ['x', 'x', 'z'] }] })],
    ['cột lạ kiểu', (g) => ({ ...g, cotVao: [{ ten: 'A', kieu: 'ngay' }] })],
    ['nút chia theo đặc trưng không có', (g) => ({ ...g, goc: { ...g.goc, dacTrung: 99 } })],
    ['ngưỡng không phải số', (g) => ({ ...g, goc: { ...g.goc, nguong: 'x' } })],
    ['nút thừa trường', (g) => ({ ...g, goc: { ...g.goc, them: 1 } })],
    ['loại nút lạ', (g) => ({ ...g, goc: { ...g.goc, loai: 'cay' } })],
    ['số mẫu sai số lớp', (g) => ({ ...g, goc: { ...g.goc, soMau: [1, 2, 3] } })],
    ['số mẫu cha khác tổng con', (g) => ({ ...g, goc: { ...g.goc, soMau: [999, 999] } })],
    ['số mẫu âm', (g) => ({ ...g, goc: { loai: 'la', soMau: [-1, 3] } })],
    ['lá rỗng', (g) => ({ ...g, goc: { loai: 'la', soMau: [0, 0] } })],
    ['bảng nhầm lẫn lệch tổng', (g) => ({ ...g, danhGia: { soDongKiemTra: 5, soDung: 1, maTranNham: [[0, 0], [0, 0]] } })],
    ['số đúng khác đường chéo', (g) => ({ ...g, danhGia: { soDongKiemTra: 2, soDung: 0, maTranNham: [[1, 0], [0, 1]] } })],
    ['khóa __proto__', '{"__proto__": {"x": 1}}'],
  ])('BR-X06: từ chối khi %s', async (_moTa, sua) => {
    let goi: GoiMoHinh;
    if (sua === null) goi = { tep: {}, tenLop: [], moHinhNen: null };
    else if (typeof sua === 'string') goi = goiTu(sua);
    else goi = goiTu(sua(await hopLe()));
    await expect(moduleDuDoan.moGoiMoHinh(goi)).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it('BR-X06: ngưỡng vô cực (1e400 trong JSON) bị từ chối', async () => {
    const json = JSON.stringify(await hopLe()).replace(/"nguong":[^,}]+/, '"nguong":1e400');
    await expect(moduleDuDoan.moGoiMoHinh(goiTu(json))).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it('BR-X06: tệp quá lớn bị chặn trước khi đọc JSON', async () => {
    const json = JSON.stringify(await hopLe());
    const lon = strToU8(json + ' '.repeat(CAU_HINH.duDoan.moHinhToiDa + 1 - json.length));
    await expect(moduleDuDoan.moGoiMoHinh({ tep: { 'du-doan.json': lon }, tenLop: [], moHinhNen: null })).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it('BR-X06: cây lồng sâu hàng nghìn tầng bị chặn, không tràn ngăn xếp', async () => {
    let nut = '{"loai":"la","soMau":[1,1]}';
    for (let i = 0; i < 5000; i++) nut = `{"loai":"chia","soMau":[1,1],"dacTrung":0,"nguong":0,"trai":${nut},"phai":{"loai":"la","soMau":[0,0]}}`;
    const g = await hopLe();
    const json = JSON.stringify({ ...g, goc: 'CHO' }).replace('"CHO"', nut);
    await expect(moduleDuDoan.moGoiMoHinh(goiTu(json))).rejects.toMatchObject({ ma: 'BR-X06' });
  });
});
