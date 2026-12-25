import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { docFileHlm, taoFileHlm } from '../../../src/chung/hlm/index.js';
import type { GoiMoHinh, TienTrien } from '../../../src/chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import { datLaiLopMl, thongTinBoNho } from '../../../src/ml/backend.js';
import { MO_HINH_NEN_AM } from '../../../src/ml/dac-trung-am.js';
import { caiDatMoHinhNen } from '../../../src/ml/mo-hinh-nen.js';
import { moduleNghe, TIEN_XU_LY_AM, type DuLieuModuleNghe } from '../../../src/modules/nghe/module.js';
import type { MoHinhNghe } from '../../../src/modules/nghe/nghe-thu.js';
import { duLieuBaLop, GOC, mauAm, taiTep } from './mau-nghe.js';

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  datLaiLopMl();
  caiDatMoHinhNen({ duongDanGoc: GOC, taiTep, boDem: null });
});

const dangMo: MoHinhNghe[] = [];
afterEach(() => {
  for (const m of dangMo.splice(0)) moduleNghe.giaiPhong(m);
  datLaiLopMl();
  caiDatMoHinhNen({});
  vi.restoreAllMocks();
});

const DU_LIEU: DuLieuModuleNghe = { duLieu: duLieuBaLop(), hatGiong: 2026 };
const khongDung = new AbortController().signal;

async function hoc(du: DuLieuModuleNghe = DU_LIEU): Promise<MoHinhNghe> {
  const m = await moduleNghe.huanLuyen(du, () => undefined, khongDung);
  dangMo.push(m);
  return m;
}
async function mo(goi: GoiMoHinh): Promise<MoHinhNghe> {
  const m = await moduleNghe.moGoiMoHinh(goi);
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

/** Mẫu nghe thử khác mẫu học (hạt giống khác). */
const MAU_THU = [mauAm(0, 101), mauAm(1, 102), mauAm(2, 103), mauAm(1, 104)];

describe('moduleNghe theo khuôn chung (NFR-14)', () => {
  it('id là nghe', () => {
    expect(moduleNghe.id).toBe('nghe');
  });

  it('UC-K1: kiểm tra dữ liệu trả mọi lỗi có mã, không ném', () => {
    expect(moduleNghe.kiemTraDuLieu(DU_LIEU)).toEqual({ hopLe: true, loi: [] });
    const kq = moduleNghe.kiemTraDuLieu({ duLieu: duLieuBaLop(2).slice(0, 1), hatGiong: -1 });
    expect(kq.hopLe).toBe(false);
    expect(kq.loi.map((l) => l.ma)).toEqual(['BR-N02', 'BR-N03', 'UC-N3']);
    // Hạt giống là số 32 bit: 2^32 − 1 nhận, 2^32 từ chối.
    expect(moduleNghe.kiemTraDuLieu({ ...DU_LIEU, hatGiong: 2 ** 32 - 1 }).hopLe).toBe(true);
    expect(moduleNghe.kiemTraDuLieu({ ...DU_LIEU, hatGiong: 2 ** 32 }).loi.map((l) => l.ma)).toEqual(['UC-N3']);
  });

  it('UC-N3: huấn luyện báo tiến độ hai bước; dữ liệu sai thì từ chối bằng lỗi có mã', async () => {
    const tienTrien: TienTrien[] = [];
    dangMo.push(await moduleNghe.huanLuyen(DU_LIEU, (t) => tienTrien.push(t), khongDung));
    expect(tienTrien.some((t) => t.moTa.startsWith('Bước 1/2'))).toBe(true);
    expect(tienTrien.at(-1)?.moTa.startsWith('Bước 2/2')).toBe(true);
    expect((await loiCua(moduleNghe.huanLuyen({ duLieu: DU_LIEU.duLieu.slice(0, 1), hatGiong: 1 }, () => undefined, khongDung))).ma).toBe(
      'BR-N02',
    );
    expect((await loiCua(moduleNghe.huanLuyen({ ...DU_LIEU, hatGiong: 1.5 }, () => undefined, khongDung))).ma).toBe('UC-N3');
  }, 120_000);

  it('luồng 4a: Dừng thì từ chối DA-DUNG; đã dừng từ trước thì không chạy gì, kể cả kiểm dữ liệu', async () => {
    const dk = new AbortController();
    dk.abort();
    expect((await loiCua(moduleNghe.huanLuyen(DU_LIEU, () => undefined, dk.signal))).ma).toBe('DA-DUNG');
    expect((await loiCua(moduleNghe.huanLuyen({ duLieu: [], hatGiong: 1 }, () => undefined, dk.signal))).ma).toBe('DA-DUNG');
  });

  it('UC-N4: duDoan là nghe thử một mẫu, ngưỡng mặc định 80%', async () => {
    const m = await hoc();
    const kq = await moduleNghe.duDoan(m, mauAm(2, 55));
    expect(kq).toMatchObject({ tenLopDungDau: 'Cao', nguongTinCay: CAU_HINH.nghe.nguongTinCay });
  }, 120_000);
});

describe('BR-X02, BR-N07: đóng gói kèm thông số tiền xử lý, không kèm tiếng', () => {
  it('BR-X02: model/ có model.json, weights.bin, nghe.json (tên lớp, tiền xử lý); mô hình nền yamnet-v1, không kèm YAMNet', async () => {
    const m = await hoc();
    const goi = await moduleNghe.dongGoiMoHinh(m);
    expect(Object.keys(goi.tep).sort()).toEqual(['model.json', 'nghe.json', 'weights.bin']);
    expect(goi.tenLop).toEqual(['Tiếng ồn nền', 'Trầm', 'Cao']);
    expect(goi.moHinhNen).toBe(MO_HINH_NEN_AM);
    expect(docJson(goi.tep['nghe.json'])).toMatchObject({
      phienBan: 1,
      tenLop: ['Tiếng ồn nền', 'Trầm', 'Cao'],
      tienXuLy: {
        tanSoLayMau: 16_000,
        doDaiMauGiay: 1,
        gopKenh: 'trung-binh',
        doiTanSo: 'sinc-blackman-16-cat-0.9',
        diemAm: 'thuc-chan-1',
        dacTrung: 'yamnet-trung-binh-khung',
        soDacTrung: 1024,
      },
    });
    expect(TIEN_XU_LY_AM).toEqual(docJson(goi.tep['nghe.json'])['tienXuLy']);
    // Chỉ có bộ phân loại nhỏ: 1.024 × 64 + 64 + 64 × 3 + 3 số float32, không có YAMNet (khoảng 16 MB).
    expect(goi.tep['weights.bin']?.length).toBeLessThan(400_000);
  }, 120_000);

  it('BR-N07: file xuất mặc định không chứa tiếng nào của học sinh', async () => {
    const m = await hoc();
    const file = await taoFileHlm({ chucNang: 'nghe', goi: await moduleNghe.dongGoiMoHinh(m) });
    const { goi, manifest } = await docFileHlm(file, { chucNang: 'nghe' });
    expect(manifest.hasSamples).toBe(false);
    expect(Object.keys(goi.tep).every((t) => !t.startsWith('samples'))).toBe(true);
    // Không tệp nào chứa dù một đoạn tiếng của học sinh (so từng byte float32).
    const mauDau = DU_LIEU.duLieu[1]!.mau[0]!.diem;
    const doan = new Uint8Array(mauDau.buffer, mauDau.byteOffset + 4000, 64);
    for (const [ten, noiDung] of Object.entries(goi.tep)) {
      expect(Buffer.from(noiDung).includes(Buffer.from(doan)), ten).toBe(false);
    }
  }, 120_000);

  it('P8: xuất ra .hlm rồi nhập lại cho cùng lớp đứng đầu, % lệch tối đa 1 điểm', async () => {
    const m = await hoc();
    const file = await taoFileHlm({ chucNang: 'nghe', goi: await moduleNghe.dongGoiMoHinh(m) });
    const { goi } = await docFileHlm(file, { chucNang: 'nghe' });
    const m2 = await mo(goi);
    expect(m2.tenLop).toEqual(m.tenLop);
    expect(m2.doChinhXac).toBe(m.doChinhXac);
    for (const mau of MAU_THU) {
      const a = await moduleNghe.duDoan(m, mau);
      const b = await moduleNghe.duDoan(m2, mau);
      expect(b.lopDungDau).toBe(a.lopDungDau);
      b.phanTram.forEach((p, i) => expect(Math.abs(p - (a.phanTram[i] ?? NaN))).toBeLessThanOrEqual(1));
    }
  }, 120_000);

  it('bài tự xuất luôn mở lại được: độ mất mát NaN', async () => {
    const m = await hoc();
    const m2 = await mo(await moduleNghe.dongGoiMoHinh({ ...m, matMat: [0.5, NaN] }));
    expect(m2.matMat).toEqual([0.5, NaN]);
  }, 120_000);

  it('BR-X07: file của chức năng khác bị từ chối khi mở trong Nghe', async () => {
    const m = await hoc();
    const file = await taoFileHlm({ chucNang: 'nhin', goi: { ...(await moduleNghe.dongGoiMoHinh(m)), moHinhNen: 'mobilenet-v2-1.0-224' } });
    expect((await loiCua(docFileHlm(file, { chucNang: 'nghe' }))).ma).toBe('BR-X07');
  }, 120_000);

  it('NFR-03: đóng gói, mở, giải phóng nhiều lần không làm tăng số tensor', async () => {
    const m = await hoc();
    const goi = await moduleNghe.dongGoiMoHinh(m);
    moduleNghe.giaiPhong(await moduleNghe.moGoiMoHinh(goi));
    const moc = thongTinBoNho().soTensor;
    for (let i = 0; i < 3; i++) {
      await moduleNghe.dongGoiMoHinh(m);
      moduleNghe.giaiPhong(await moduleNghe.moGoiMoHinh(goi));
    }
    expect(thongTinBoNho().soTensor).toBe(moc);
  }, 120_000);
});

describe('BR-X02, BR-X06: mở gói không đáng tin', () => {
  let goiChuan: GoiMoHinh;
  beforeEach(async () => {
    goiChuan = await moduleNghe.dongGoiMoHinh(await hoc());
  }, 120_000);

  const voiNghe = (goi: GoiMoHinh, doi: (d: Record<string, unknown>) => unknown): GoiMoHinh => ({
    ...goi,
    tep: { ...goi.tep, 'nghe.json': ghiJson(doi(docJson(goi.tep['nghe.json']))) },
  });
  const boTep = (goi: GoiMoHinh, ten: string): GoiMoHinh => ({
    ...goi,
    tep: Object.fromEntries(Object.entries(goi.tep).filter(([k]) => k !== ten)),
  });

  it('BR-X02: thiếu thông số tiền xử lý thì từ chối, không đoán', async () => {
    expect((await loiCua(moduleNghe.moGoiMoHinh(boTep(goiChuan, 'nghe.json')))).ma).toBe('BR-X02');
    const khong = docJson(goiChuan.tep['nghe.json']);
    delete khong['tienXuLy'];
    expect((await loiCua(moduleNghe.moGoiMoHinh(voiNghe(goiChuan, () => khong)))).ma).toBe('BR-X02');
    for (const k of Object.keys(TIEN_XU_LY_AM)) {
      const thieuMot = voiNghe(goiChuan, (d) => {
        const txl = { ...(d['tienXuLy'] as Record<string, unknown>) };
        delete txl[k];
        return { ...d, tienXuLy: txl };
      });
      expect((await loiCua(moduleNghe.moGoiMoHinh(thieuMot))).ma, k).toBe('BR-X02');
    }
    expect((await loiCua(moduleNghe.moGoiMoHinh(voiNghe(goiChuan, (d) => ({ ...d, tienXuLy: null }))))).ma).toBe('BR-X02');
  });

  it('BR-X02: tiền xử lý khác bản đang chạy (tần số, độ dài, gộp kênh, đổi tần số, điểm âm, đặc trưng, số đặc trưng) thì từ chối', async () => {
    const KHAC: Array<Record<string, unknown>> = [
      { tanSoLayMau: 44_100 },
      { doDaiMauGiay: 0.96 },
      { gopKenh: 'kenh-trai' },
      { doiTanSo: 'tuyen-tinh' },
      { diemAm: 'nguyen-16-bit' },
      { dacTrung: 'yamnet-khung-dau' },
      { soDacTrung: 521 },
    ];
    for (const doi of KHAC) {
      const g = voiNghe(goiChuan, (d) => ({ ...d, tienXuLy: { ...(d['tienXuLy'] as object), ...doi } }));
      expect((await loiCua(moduleNghe.moGoiMoHinh(g))).ma, JSON.stringify(doi)).toBe('BR-X02');
    }
  });

  it('BR-X01: mô hình nền khác yamnet-v1 thì từ chối', async () => {
    for (const moHinhNen of [null, 'mobilenet-v2-1.0-224', 'yamnet-v2']) {
      expect((await loiCua(moduleNghe.moGoiMoHinh({ ...goiChuan, moHinhNen }))).ma).toBe('BR-X01');
    }
  });

  it('BR-X06: nghe.json, trọng số sai cấu trúc thì từ chối, không để lại tensor', async () => {
    const goi = goiChuan;
    const moc = thongTinBoNho().soTensor;
    const SAI: Array<[string, GoiMoHinh]> = [
      ['thiếu weights.bin', boTep(goi, 'weights.bin')],
      ['thiếu model.json', boTep(goi, 'model.json')],
      ['nghe.json không phải JSON', { ...goi, tep: { ...goi.tep, 'nghe.json': new TextEncoder().encode('{') } }],
      ['nghe.json không phải UTF-8', { ...goi, tep: { ...goi.tep, 'nghe.json': new Uint8Array([0xff, 0xfe]) } }],
      ['nghe.json là mảng', voiNghe(goi, () => [])],
      ['phiên bản gói lạ', voiNghe(goi, (d) => ({ ...d, phienBan: 2 }))],
      ['trường lạ', voiNghe(goi, (d) => ({ ...d, laTruongLa: 1 }))],
      ['trường lạ trong tiền xử lý', voiNghe(goi, (d) => ({ ...d, tienXuLy: { ...(d['tienXuLy'] as object), x: 1 } }))],
      ['tên lớp ít hơn trọng số', voiNghe(goi, (d) => ({ ...d, tenLop: ['Tiếng ồn nền', 'Trầm'] }))],
      ['tên lớp trùng', voiNghe(goi, (d) => ({ ...d, tenLop: ['A', 'A', 'B'] }))],
      ['tên lớp khác manifest', { ...goi, tenLop: ['X', 'Y', 'Z'] }],
      // BR-N01: mô hình Nghe luôn có lớp nền, kẻo phòng im lặng bị báo là một lớp khác.
      ['thiếu lớp Tiếng ồn nền', { ...voiNghe(goi, (d) => ({ ...d, tenLop: ['Ồn', 'Trầm', 'Cao'] })), tenLop: ['Ồn', 'Trầm', 'Cao'] }],
      ['độ chính xác quá 1', voiNghe(goi, (d) => ({ ...d, doChinhXac: 2 }))],
      ['trọng số hỏng', { ...goi, tep: { ...goi.tep, 'weights.bin': new Uint8Array(8) } }],
      [
        'nghe.json quá lớn',
        {
          ...goi,
          tep: {
            ...goi.tep,
            'nghe.json': new TextEncoder().encode(new TextDecoder().decode(goi.tep['nghe.json']).padEnd(CAU_HINH.nghe.goiToiDa + 1)),
          },
        },
      ],
      [
        'model.json quá lớn',
        // JSON hợp lệ, chỉ dài quá hạn: thêm dấu cách vào cuối.
        {
          ...goi,
          tep: {
            ...goi.tep,
            'model.json': new TextEncoder().encode(new TextDecoder().decode(goi.tep['model.json']).padEnd(CAU_HINH.nghe.goiToiDa + 1)),
          },
        },
      ],
    ];
    for (const [ten, g] of SAI) {
      const loi = await loiCua(moduleNghe.moGoiMoHinh(g));
      expect(loi.ma, ten).toBe('BR-X06');
    }
    expect(thongTinBoNho().soTensor).toBe(moc);
  });
});
