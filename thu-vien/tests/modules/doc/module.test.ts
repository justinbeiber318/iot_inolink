import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { docFileHlm, taoFileHlm } from '../../../src/chung/hlm/index.js';
import type { GoiMoHinh, TienTrien } from '../../../src/chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import { datLaiLopMl, thongTinBoNho } from '../../../src/ml/backend.js';
import type { DuLieuDoc } from '../../../src/modules/doc/du-lieu.js';
import type { MoHinhDoc } from '../../../src/modules/doc/doc-thu.js';
import { moduleDoc, type DuLieuModuleDoc } from '../../../src/modules/doc/module.js';
import { PHIEN_BAN_TACH_TU } from '../../../src/modules/doc/tach-tu.js';

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  datLaiLopMl();
});

const dangMo: MoHinhDoc[] = [];
afterEach(() => {
  for (const m of dangMo.splice(0)) moduleDoc.giaiPhong(m);
  datLaiLopMl();
  vi.restoreAllMocks();
});

const CAU: DuLieuDoc = [
  { ten: 'Thể thao', cau: ['đội tuyển thắng trận bóng đá', 'cầu thủ ghi bàn đẹp', 'trận bóng đá rất hay', 'đội tuyển tập luyện', 'cầu thủ bị chấn thương'] },
  { ten: 'Thời tiết', cau: ['trời mưa to cả ngày', 'ngày mai trời nắng nóng', 'dự báo có mưa rào', 'thời tiết hôm nay mát', 'mưa phùn và trời lạnh'] },
  { ten: 'Ẩm thực', cau: ['món phở bò rất ngon', 'quán bún chả ngon', 'em thích ăn phở gà', 'món ăn này ngon quá', 'bún bò huế cay'] },
];
const DU_LIEU: DuLieuModuleDoc = { duLieu: CAU, hatGiong: 2026 };
const SO_KY_TU_TOI_DA = CAU_HINH.doc.doDaiCau.lonNhat;
const CAU_THU = ['trời mưa và bóng đá', 'phở ngon', 'cầu thủ ăn bún', 'hôm nay trời nắng'];

const khongDung = new AbortController().signal;
async function hoc(du: DuLieuModuleDoc = DU_LIEU): Promise<MoHinhDoc> {
  const m = await moduleDoc.huanLuyen(du, () => undefined, khongDung);
  dangMo.push(m);
  return m;
}
async function mo(goi: GoiMoHinh): Promise<MoHinhDoc> {
  const m = await moduleDoc.moGoiMoHinh(goi);
  dangMo.push(m);
  return m;
}

async function loiCua(p: Promise<unknown>): Promise<LoiHuanLuyenMay> {
  try {
    await p;
  } catch (loi) {
    if (loi instanceof LoiHuanLuyenMay) return loi;
    throw loi;
  }
  throw new Error('Lẽ ra phải ném lỗi');
}

const docJson = (b: Uint8Array | undefined): Record<string, unknown> =>
  JSON.parse(new TextDecoder().decode(b ?? new Uint8Array())) as Record<string, unknown>;
const ghiJson = (o: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(o));

describe('moduleDoc theo khuôn chung (NFR-14)', () => {
  it('id là doc', () => {
    expect(moduleDoc.id).toBe('doc');
  });

  it('UC-K1: kiểm tra dữ liệu trả mọi lỗi có mã, không ném', () => {
    expect(moduleDoc.kiemTraDuLieu(DU_LIEU)).toEqual({ hopLe: true, loi: [] });
    const kq = moduleDoc.kiemTraDuLieu({ duLieu: [{ ten: 'Khen', cau: ['a'] }], hatGiong: -1 });
    expect(kq.hopLe).toBe(false);
    expect(kq.loi.map((l) => l.ma)).toEqual(['BR-V01', 'BR-V02', 'UC-V3']);
  });

  it('UC-V3: huấn luyện báo tiến độ theo epoch; dữ liệu sai thì từ chối bằng lỗi có mã', async () => {
    const tienTrien: TienTrien[] = [];
    await moduleDoc.huanLuyen(DU_LIEU, (t) => tienTrien.push(t), khongDung).then((m) => dangMo.push(m));
    expect(tienTrien.at(-1)).toMatchObject({ buoc: CAU_HINH.boPhanLoai.soEpoch, tongBuoc: CAU_HINH.boPhanLoai.soEpoch });
    expect((await loiCua(moduleDoc.huanLuyen({ duLieu: CAU.slice(0, 1), hatGiong: 1 }, () => undefined, khongDung))).ma).toBe('BR-V01');
  });

  it('luồng 3c: Dừng thì từ chối DA-DUNG', async () => {
    const dk = new AbortController();
    const loi = await loiCua(moduleDoc.huanLuyen(DU_LIEU, (t) => t.buoc === 2 && dk.abort(), dk.signal));
    expect(loi.ma).toBe('DA-DUNG');
  });

  it('UC-V4: duDoan là đọc thử, câu toàn từ lạ báo chưa gặp', async () => {
    const m = await hoc();
    expect(await moduleDoc.duDoan(m, 'trời mưa to')).toMatchObject({ loai: 'doc-duoc', tenLopDungDau: 'Thời tiết' });
    expect(await moduleDoc.duDoan(m, 'xyz qwerty')).toMatchObject({ loai: 'chua-gap' });
  });
});

describe('V.3, BR-V09, BR-X02: đóng gói kèm từ điển', () => {
  it('V.3: model/ có model.json, weights.bin, doc.json (tên lớp, từ điển, phiên bản bộ tách từ, cách chuẩn hóa); không mô hình nền', async () => {
    const m = await hoc();
    const goi = await moduleDoc.dongGoiMoHinh(m);
    expect(Object.keys(goi.tep).sort()).toEqual(['doc.json', 'model.json', 'weights.bin']);
    expect(goi.tenLop).toEqual(['Thể thao', 'Thời tiết', 'Ẩm thực']);
    expect(goi.moHinhNen).toBeNull();
    const doc = docJson(goi.tep['doc.json']);
    expect(doc).toMatchObject({
      phienBan: 1,
      tenLop: ['Thể thao', 'Thời tiết', 'Ẩm thực'],
      tuDien: m.tuDien.muc,
      phienBanTachTu: PHIEN_BAN_TACH_TU,
      chuanHoa: 'nfc-chu-thuong-giu-dau-v1',
    });
    // BR-V08: không có câu mẫu nào trong model/.
    const tatCa = Object.values(goi.tep).map((b) => new TextDecoder().decode(b)).join('\n');
    for (const lop of CAU) for (const cau of lop.cau) expect(tatCa).not.toContain(cau);
  });

  it('P8, V.4: xuất ra .hlm rồi nhập lại cho cùng lớp đứng đầu, % lệch tối đa 1 điểm, cùng từ dựa vào', async () => {
    const m = await hoc();
    const file = await taoFileHlm({ chucNang: 'doc', goi: await moduleDoc.dongGoiMoHinh(m) });
    const { goi } = await docFileHlm(file, { chucNang: 'doc' });
    const m2 = await mo(goi);
    expect(m2.tenLop).toEqual(m.tenLop);
    expect(m2.tuDien).toEqual(m.tuDien);
    for (const cau of CAU_THU) {
      const a = await moduleDoc.duDoan(m, cau);
      const b = await moduleDoc.duDoan(m2, cau);
      if (a.loai !== 'doc-duoc' || b.loai !== 'doc-duoc') throw new Error('lẽ ra đọc được');
      expect(b.lopDungDau).toBe(a.lopDungDau);
      b.phanTram.forEach((p, i) => expect(Math.abs(p - (a.phanTram[i] ?? NaN))).toBeLessThanOrEqual(1));
      expect(b.tuDuaVao.map((t) => t.tu)).toEqual(a.tuDuaVao.map((t) => t.tu));
    }
  });

  it('bài tự xuất luôn mở lại được: chữ dài ra khi viết thường ("İ"), độ mất mát NaN', async () => {
    const dai = 'İ'.repeat(SO_KY_TU_TOI_DA);
    const du: DuLieuModuleDoc = { duLieu: [{ ...CAU[0], cau: [...(CAU[0]?.cau ?? []), dai] } as DuLieuDoc[number], ...CAU.slice(1)], hatGiong: 1 };
    const m = await hoc(du);
    expect(Math.max(...m.tuDien.muc.map((t) => t.length))).toBeGreaterThan(SO_KY_TU_TOI_DA);
    const m2 = await mo(await moduleDoc.dongGoiMoHinh({ ...m, matMat: [0.5, NaN] }));
    expect(m2.tuDien).toEqual(m.tuDien);
    expect(m2.matMat).toEqual([0.5, NaN]);
  });

  it('BR-X07: file của chức năng khác bị từ chối khi mở trong Đọc', async () => {
    const m = await hoc();
    const file = await taoFileHlm({ chucNang: 'nghe', goi: { ...(await moduleDoc.dongGoiMoHinh(m)), moHinhNen: 'yamnet-v1' } });
    expect((await loiCua(docFileHlm(file, { chucNang: 'doc' }))).ma).toBe('BR-X07');
  });

  it('NFR-03: đóng gói, mở, giải phóng nhiều lần không làm tăng số tensor', async () => {
    const m = await hoc();
    const goi = await moduleDoc.dongGoiMoHinh(m);
    moduleDoc.giaiPhong(await moduleDoc.moGoiMoHinh(goi));
    const moc = thongTinBoNho().soTensor;
    for (let i = 0; i < 3; i++) {
      await moduleDoc.dongGoiMoHinh(m);
      moduleDoc.giaiPhong(await moduleDoc.moGoiMoHinh(goi));
    }
    expect(thongTinBoNho().soTensor).toBe(moc);
  });
});

describe('BR-V09, BR-X06: mở gói không đáng tin', () => {
  async function goiChuan(): Promise<GoiMoHinh> {
    return moduleDoc.dongGoiMoHinh(await hoc());
  }
  const voiDoc = (goi: GoiMoHinh, doi: (d: Record<string, unknown>) => unknown): GoiMoHinh => ({
    ...goi,
    tep: { ...goi.tep, 'doc.json': ghiJson(doi(docJson(goi.tep['doc.json']))) },
  });
  const boTep = (goi: GoiMoHinh, ten: string): GoiMoHinh => ({
    ...goi,
    tep: Object.fromEntries(Object.entries(goi.tep).filter(([k]) => k !== ten)),
  });

  it('BR-V09: thiếu từ điển thì từ chối', async () => {
    const goi = await goiChuan();
    expect((await loiCua(moduleDoc.moGoiMoHinh(boTep(goi, 'doc.json')))).ma).toBe('BR-V09');
    const khongTuDien = docJson(goi.tep['doc.json']);
    delete khongTuDien['tuDien'];
    expect((await loiCua(moduleDoc.moGoiMoHinh(voiDoc(goi, () => khongTuDien)))).ma).toBe('BR-V09');
  });

  it('BR-V09: bộ tách từ hay cách chuẩn hóa khác bản đang chạy thì từ chối, không đọc sai âm thầm', async () => {
    const goi = await goiChuan();
    for (const doi of [{ phienBanTachTu: PHIEN_BAN_TACH_TU + 1 }, { chuanHoa: 'khong-dau-v1' }]) {
      expect((await loiCua(moduleDoc.moGoiMoHinh(voiDoc(goi, (d) => ({ ...d, ...doi })))))).toMatchObject({ ma: 'BR-V09' });
    }
  });

  it('BR-X06: doc.json, trọng số sai cấu trúc thì từ chối, không để lại tensor', async () => {
    const goi = await goiChuan();
    const moc = thongTinBoNho().soTensor;
    const tuDien = docJson(goi.tep['doc.json'])['tuDien'] as string[];
    const SAI: Array<[string, GoiMoHinh]> = [
      ['thiếu weights.bin', boTep(goi, 'weights.bin')],
      ['thiếu model.json', boTep(goi, 'model.json')],
      ['doc.json không phải JSON', { ...goi, tep: { ...goi.tep, 'doc.json': new TextEncoder().encode('{') } }],
      ['doc.json không phải UTF-8', { ...goi, tep: { ...goi.tep, 'doc.json': new Uint8Array([0xff, 0xfe]) } }],
      ['phiên bản gói lạ', voiDoc(goi, (d) => ({ ...d, phienBan: 2 }))],
      ['trường lạ', voiDoc(goi, (d) => ({ ...d, laTruongLa: 1 }))],
      ['từ điển trùng mục', voiDoc(goi, (d) => ({ ...d, tuDien: [...tuDien.slice(0, -1), tuDien[0]] }))],
      ['từ điển có mục rỗng', voiDoc(goi, (d) => ({ ...d, tuDien: ['', ...tuDien.slice(1)] }))],
      ['từ điển quá dài', voiDoc(goi, (d) => ({ ...d, tuDien: Array.from({ length: CAU_HINH.doc.tuDienToiDa + 1 }, (_, i) => `t${i}`) }))],
      ['từ điển dài khác trọng số', voiDoc(goi, (d) => ({ ...d, tuDien: tuDien.slice(1) }))],
      ['tên lớp ít hơn trọng số', voiDoc(goi, (d) => ({ ...d, tenLop: ['Thể thao', 'Thời tiết'] }))],
      ['tên lớp trùng', voiDoc(goi, (d) => ({ ...d, tenLop: ['A', 'A', 'B'] }))],
      ['tên lớp khác manifest', { ...goi, tenLop: ['X', 'Y', 'Z'] }],
      ['trọng số hỏng', { ...goi, tep: { ...goi.tep, 'weights.bin': new Uint8Array(8) } }],
      // JSON hợp lệ, chỉ dài quá hạn: thêm dấu cách vào cuối.
      ['doc.json quá lớn', { ...goi, tep: { ...goi.tep, 'doc.json': new TextEncoder().encode(new TextDecoder().decode(goi.tep['doc.json']).padEnd(CAU_HINH.doc.goiToiDa + 1)) } }],
    ];
    for (const [ten, g] of SAI) {
      const loi = await loiCua(moduleDoc.moGoiMoHinh(g));
      expect(loi.ma, ten).toBe('BR-X06');
    }
    expect(thongTinBoNho().soTensor).toBe(moc);
  });
});
