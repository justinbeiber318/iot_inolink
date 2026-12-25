import { strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { taoBang, type GiaTriO } from '../../../src/chung/doc-bang.js';
import { docFileHlm, taoFileHlm } from '../../../src/chung/hlm/index.js';
import type { GoiMoHinh, TienTrien } from '../../../src/chung/khuon-module.js';
import { taoNgauNhien } from '../../../src/chung/ngau-nhien.js';
import {
  chiaNhom,
  chuanBiBangChiaNhom,
  datTenNhom,
  moduleChiaNhom,
  type DuLieuModuleChiaNhom,
} from '../../../src/modules/chia-nhom/index.js';

/** 36 bạn, 3 cụm rõ theo Chiều cao và Cân nặng; cột Tên là chữ. */
function bangMau(soDong = 36) {
  const r = taoNgauNhien(9);
  const dong: GiaTriO[][] = Array.from({ length: soDong }, (_, i) => {
    const c = i % 3;
    return [`Bạn ${i}`, 120 + c * 25 + r() * 3, 25 + c * 15 + r() * 2];
  });
  return taoBang(['Tên', 'Chiều cao', 'Cân nặng'], dong);
}
const CHON = { cot: ['Chiều cao', 'Cân nặng'] };
const duLieu = (them: Partial<Extract<DuLieuModuleChiaNhom, { bang: unknown }>> = {}): DuLieuModuleChiaNhom => ({ bang: bangMau(), chon: CHON, k: 3, hatGiong: 4, ...them });
const dungMoi = () => new AbortController().signal;
const khongBao = () => undefined;

describe('moduleChiaNhom theo khuôn chung', () => {
  it('UC-K1: kiểm tra bảng, K, số mẫu và hạt giống trước khi chia', () => {
    expect(moduleChiaNhom.kiemTraDuLieu(duLieu()).hopLe).toBe(true);
    expect(moduleChiaNhom.kiemTraDuLieu(duLieu({ chon: { cot: ['Tên'] } })).loi[0]?.ma).toBe('BR-G03');
    expect(moduleChiaNhom.kiemTraDuLieu(duLieu({ k: 9 })).loi.map((l) => l.ma)).toEqual(['BR-G01']);
    expect(moduleChiaNhom.kiemTraDuLieu(duLieu({ bang: bangMau(10), k: 4 })).loi.map((l) => l.ma)).toEqual(['BR-G02']);
    expect(moduleChiaNhom.kiemTraDuLieu(duLieu({ hatGiong: -1 })).loi.map((l) => l.ma)).toEqual(['UC-G2']);
  });

  it('BA 2a: số mẫu ít hơn 3 × K thì huấn luyện từ chối, báo cần thêm mẫu hoặc giảm K', async () => {
    await expect(moduleChiaNhom.huanLuyen(duLieu({ bang: bangMau(10), k: 4 }), khongBao, dungMoi())).rejects.toMatchObject({ ma: 'BR-G02' });
  });

  it('UC-G2: huấn luyện ra đúng kết quả như chiaNhom, có báo tiến độ', async () => {
    const tienTrien: TienTrien[] = [];
    const moHinh = await moduleChiaNhom.huanLuyen(duLieu(), (p) => tienTrien.push(p), dungMoi());
    const { bang } = chuanBiBangChiaNhom(bangMau(), CHON);
    if (bang === null) throw new Error('bảng mẫu phải hợp lệ');
    expect(moHinh).toEqual(await chiaNhom({ bang, k: 3, hatGiong: 4 }));
    expect(tienTrien.length).toBeGreaterThan(0);
  });

  it('BA 6a: bấm Dừng thì từ chối DA-DUNG', async () => {
    const dung = new AbortController();
    const hua = moduleChiaNhom.huanLuyen(duLieu(), khongBao, dung.signal);
    dung.abort();
    await expect(hua).rejects.toMatchObject({ ma: 'DA-DUNG' });
  });

  it('UC-G2 bước 7: dự đoán là xếp mẫu mới vào nhóm', async () => {
    const moHinh = await moduleChiaNhom.huanLuyen(duLieu(), khongBao, dungMoi());
    const ra = await moduleChiaNhom.duDoan(moHinh, [121, 26]);
    expect(ra.xep?.nhom).toBe(moHinh.nhan[0]);
    expect((await moduleChiaNhom.duDoan(moHinh, ['cao', 26])).ketQua.loi[0]?.ma).toBe('UC-G2');
  });
});

describe('BR-G04, BR-X02: xuất nhập mô hình Chia nhóm', () => {
  it('BR-G04: gói có tâm, tên nhóm, K, chuẩn hóa, PCA; không có nhóm hay tọa độ từng mẫu', async () => {
    const moHinh = await moduleChiaNhom.huanLuyen(duLieu(), khongBao, dungMoi());
    const goi = await moduleChiaNhom.dongGoiMoHinh(moHinh);
    expect(Object.keys(goi.tep)).toEqual(['chia-nhom.json']);
    expect([goi.tenLop, goi.moHinhNen]).toEqual([['Nhóm 1', 'Nhóm 2', 'Nhóm 3'], null]);
    const noiDung = JSON.parse(new TextDecoder().decode(goi.tep['chia-nhom.json'])) as Record<string, unknown>;
    expect(Object.keys(noiDung).sort()).toEqual(
      ['chuanHoa', 'cot', 'hatGiong', 'k', 'loai', 'pca', 'phienBan', 'quanTinh', 'silhouette', 'soVong', 'tam', 'tenNhom'].sort(),
    );
  });

  it('BA 9.4 tiêu chí 4, P8: tên nhóm giữ nguyên sau khi xuất rồi nhập; mẫu mới xếp giống hệt', async () => {
    const goc = await moduleChiaNhom.huanLuyen(duLieu(), khongBao, dungMoi());
    const tenNhom = datTenNhom(datTenNhom(goc.tenNhom, 0, 'Thấp nhẹ').tenNhom ?? [], 2, 'Cao nặng').tenNhom ?? [];
    const moHinh = { ...goc, tenNhom };
    const file = await taoFileHlm({ chucNang: 'chia-nhom', goi: await moduleChiaNhom.dongGoiMoHinh(moHinh) });
    const moLai = await moduleChiaNhom.moGoiMoHinh((await docFileHlm(file, { chucNang: 'chia-nhom' })).goi);
    expect(moLai.tenNhom).toEqual(['Thấp nhẹ', 'Nhóm 2', 'Cao nặng']);
    expect([moLai.cot, moLai.k, moLai.hatGiong, moLai.tam, moLai.chuanHoa, moLai.pca, moLai.silhouette]).toEqual([
      moHinh.cot,
      moHinh.k,
      moHinh.hatGiong,
      moHinh.tam,
      moHinh.chuanHoa,
      moHinh.pca,
      moHinh.silhouette,
    ]);
    expect([moLai.nhan, moLai.toaDo, moLai.soDongTrongFile]).toEqual([[], [], []]);
    expect(moLai.cacVongPCA.at(-1)).toEqual(moHinh.cacVongPCA.at(-1));
    for (const dong of bangMau().dong) {
      const vao = dong.slice(1);
      expect(await moduleChiaNhom.duDoan(moLai, vao)).toEqual(await moduleChiaNhom.duDoan(moHinh, vao));
    }
  });

  const goiTu = (noiDung: unknown, moHinhNen: string | null = null): GoiMoHinh => ({
    tep: { 'chia-nhom.json': strToU8(typeof noiDung === 'string' ? noiDung : JSON.stringify(noiDung)) },
    tenLop: [],
    moHinhNen,
  });
  const hopLe = async () =>
    JSON.parse(
      new TextDecoder().decode(
        (await moduleChiaNhom.dongGoiMoHinh(await moduleChiaNhom.huanLuyen(duLieu(), khongBao, dungMoi()))).tep['chia-nhom.json'],
      ),
    ) as Record<string, unknown> & { chuanHoa: Record<string, number[]>; pca: { trungBinh: number[]; thanhPhan: number[][] }; tam: number[][] };

  it('4.5, NFR-09: nhóm chỉ có 1–2 mẫu thì không xuất, vì tâm nhóm lộ đúng số liệu của mẫu đó', async () => {
    const dong: GiaTriO[][] = [...bangMau().dong.slice(0, 33).map((d) => [...d]), ['Lẻ', 400, 900]];
    const bang = taoBang(['Tên', 'Chiều cao', 'Cân nặng'], dong);
    const moHinh = await moduleChiaNhom.huanLuyen({ bang, chon: CHON, k: 4, hatGiong: 4 }, khongBao, dungMoi());
    const dem = moHinh.tenNhom.map((_, c) => moHinh.nhan.filter((v) => v === c).length);
    expect(Math.min(...dem)).toBe(1);
    await expect(moduleChiaNhom.dongGoiMoHinh(moHinh)).rejects.toMatchObject({ ma: 'NFR-09' });
    // Mô hình đã mở từ file (không còn nhãn từng mẫu) thì xuất lại được.
    await expect(moduleChiaNhom.dongGoiMoHinh({ ...moHinh, nhan: [] })).resolves.toBeTruthy();
  });

  it('mở được gói hợp lệ', async () => {
    await expect(moduleChiaNhom.moGoiMoHinh(goiTu(await hopLe()))).resolves.toBeTruthy();
  });

  type G = Awaited<ReturnType<typeof hopLe>>;
  it.each<[string, ((g: G) => unknown) | string | null]>([
    ['thiếu tệp', null],
    ['không phải JSON', '{tam'],
    ['thừa trường lạ', (g) => ({ ...g, them: 1 })],
    ['phiên bản lạ', (g) => ({ ...g, phienBan: 2 })],
    ['loại dữ liệu lạ', (g) => ({ ...g, loai: 'am-thanh' })],
    ['K ngoài 2 đến 8', (g) => ({ ...g, k: 9 })],
    ['số tâm khác K', (g) => ({ ...g, tam: g.tam.slice(0, 2) })],
    ['tâm sai số cột', (g) => ({ ...g, tam: g.tam.map((t) => [...t, 0]) })],
    ['số tên nhóm khác K', (g) => ({ ...g, tenNhom: ['A', 'B'] })],
    ['tên nhóm trùng', (g) => ({ ...g, tenNhom: ['A', 'a', 'B'] })],
    ['tên nhóm trống', (g) => ({ ...g, tenNhom: ['A', '  ', 'B'] })],
    ['tên nhóm quá dài', (g) => ({ ...g, tenNhom: ['A', 'x'.repeat(CAU_HINH.chiaNhom.doDaiTenNhomToiDa + 1), 'B'] })],
    ['tên cột trùng', (g) => ({ ...g, cot: ['A', 'A'] })],
    ['chuẩn hóa sai số cột', (g) => ({ ...g, chuanHoa: { ...g.chuanHoa, trungBinh: [1] } })],
    ['độ lệch chuẩn bằng 0', (g) => ({ ...g, chuanHoa: { ...g.chuanHoa, doLech: [0, 1] } })],
    ['trục PCA sai số cột', (g) => ({ ...g, pca: { ...g.pca, thanhPhan: [[1], [0]] } })],
    ['số quá lớn', (g) => ({ ...g, tam: g.tam.map((t) => t.map(() => 1e300)) })],
    ['silhouette ngoài −1 đến 1', (g) => ({ ...g, silhouette: 5 })],
    ['khóa __proto__', '{"__proto__": {"x": 1}}'],
  ])('BR-X06: từ chối khi %s', async (_moTa, sua) => {
    let goi: GoiMoHinh;
    if (sua === null) goi = { tep: {}, tenLop: [], moHinhNen: null };
    else if (typeof sua === 'string') goi = goiTu(sua);
    else goi = goiTu(sua(await hopLe()));
    await expect(moduleChiaNhom.moGoiMoHinh(goi)).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it('BR-X01: gói bảng số mà khai có mô hình nền thì từ chối', async () => {
    await expect(moduleChiaNhom.moGoiMoHinh(goiTu(await hopLe(), 'mobilenet-v2'))).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it('BR-X06: tệp quá lớn bị chặn trước khi đọc JSON', async () => {
    const json = JSON.stringify(await hopLe());
    const lon = strToU8(json + ' '.repeat(CAU_HINH.chiaNhom.moHinhToiDa + 1 - json.length));
    await expect(moduleChiaNhom.moGoiMoHinh({ tep: { 'chia-nhom.json': lon }, tenLop: [], moHinhNen: null })).rejects.toMatchObject({ ma: 'BR-X06' });
  });
});
