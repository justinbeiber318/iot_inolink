import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { docFileHlm, taoFileHlm } from '../../../src/chung/hlm/index.js';
import type { GoiMoHinh, TienTrien } from '../../../src/chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import { datLaiLopMl, thongTinBoNho } from '../../../src/ml/backend.js';
import { MO_HINH_NEN_ANH } from '../../../src/ml/dac-trung.js';
import { caiDatMoHinhNen } from '../../../src/ml/mo-hinh-nen.js';
import { moduleNhin, TIEN_XU_LY_ANH, type DuLieuModuleNhin } from '../../../src/modules/nhin/module.js';
import type { MoHinhNhin } from '../../../src/modules/nhin/nhin-thu.js';
import { anhMau, duLieuBaLop, GOC, taiTep } from './mau.js';

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  datLaiLopMl();
  caiDatMoHinhNen({ duongDanGoc: GOC, taiTep, boDem: null });
});

const dangMo: MoHinhNhin[] = [];
afterEach(() => {
  for (const m of dangMo.splice(0)) moduleNhin.giaiPhong(m);
  datLaiLopMl();
  caiDatMoHinhNen({});
  vi.restoreAllMocks();
});

const DU_LIEU: DuLieuModuleNhin = { duLieu: duLieuBaLop(), hatGiong: 2026 };
const khongDung = new AbortController().signal;

async function hoc(du: DuLieuModuleNhin = DU_LIEU): Promise<MoHinhNhin> {
  const m = await moduleNhin.huanLuyen(du, () => undefined, khongDung);
  dangMo.push(m);
  return m;
}
async function mo(goi: GoiMoHinh): Promise<MoHinhNhin> {
  const m = await moduleNhin.moGoiMoHinh(goi);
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

/** Ảnh nhìn thử khác ảnh học (hạt giống khác). */
const ANH_THU = [anhMau(0, 101), anhMau(1, 102), anhMau(2, 103), anhMau(0, 104)];

describe('moduleNhin theo khuôn chung (NFR-14)', () => {
  it('id là nhin', () => {
    expect(moduleNhin.id).toBe('nhin');
  });

  it('UC-K1: kiểm tra dữ liệu trả mọi lỗi có mã, không ném', () => {
    expect(moduleNhin.kiemTraDuLieu(DU_LIEU)).toEqual({ hopLe: true, loi: [] });
    const kq = moduleNhin.kiemTraDuLieu({ duLieu: duLieuBaLop(2).slice(0, 1), hatGiong: -1 });
    expect(kq.hopLe).toBe(false);
    expect(kq.loi.map((l) => l.ma)).toEqual(['BR-H01', 'BR-H02', 'UC-H3']);
  });

  it('UC-H3: huấn luyện báo tiến độ hai bước; dữ liệu sai thì từ chối bằng lỗi có mã', async () => {
    const tienTrien: TienTrien[] = [];
    dangMo.push(await moduleNhin.huanLuyen(DU_LIEU, (t) => tienTrien.push(t), khongDung));
    expect(tienTrien.some((t) => t.moTa.startsWith('Bước 1/2'))).toBe(true);
    expect(tienTrien.at(-1)?.moTa.startsWith('Bước 2/2')).toBe(true);
    expect((await loiCua(moduleNhin.huanLuyen({ duLieu: DU_LIEU.duLieu.slice(0, 1), hatGiong: 1 }, () => undefined, khongDung))).ma).toBe(
      'BR-H01',
    );
    expect((await loiCua(moduleNhin.huanLuyen({ ...DU_LIEU, hatGiong: 1.5 }, () => undefined, khongDung))).ma).toBe('UC-H3');
  }, 120_000);

  it('luồng 4a: Dừng thì từ chối DA-DUNG; đã dừng từ trước thì không chạy gì, kể cả kiểm dữ liệu', async () => {
    const dk = new AbortController();
    dk.abort();
    expect((await loiCua(moduleNhin.huanLuyen(DU_LIEU, () => undefined, dk.signal))).ma).toBe('DA-DUNG');
    expect((await loiCua(moduleNhin.huanLuyen({ duLieu: [], hatGiong: 1 }, () => undefined, dk.signal))).ma).toBe('DA-DUNG');
  });

  it('UC-H4: duDoan là nhìn thử một ảnh, ngưỡng mặc định 80%', async () => {
    const m = await hoc();
    const kq = await moduleNhin.duDoan(m, anhMau(1, 55));
    expect(kq).toMatchObject({ tenLopDungDau: 'Lục', nguongTinCay: CAU_HINH.nhin.nguongTinCay });
  }, 120_000);
});

describe('H.3, BR-X02, BR-H06: đóng gói kèm thông số tiền xử lý, không kèm ảnh', () => {
  it('H.3: model/ có model.json, weights.bin, nhin.json (tên lớp, tiền xử lý); mô hình nền mobilenet, không kèm MobileNet', async () => {
    const m = await hoc();
    const goi = await moduleNhin.dongGoiMoHinh(m);
    expect(Object.keys(goi.tep).sort()).toEqual(['model.json', 'nhin.json', 'weights.bin']);
    expect(goi.tenLop).toEqual(['Đỏ', 'Lục', 'Lam']);
    expect(goi.moHinhNen).toBe(MO_HINH_NEN_ANH);
    expect(docJson(goi.tep['nhin.json'])).toMatchObject({
      phienBan: 1,
      tenLop: ['Đỏ', 'Lục', 'Lam'],
      tienXuLy: { canh: 224, catAnh: 'vuong-giua', nenAnhTrong: 'trang', diemAnh: 'rgb-chia-255', soDacTrung: 1280 },
    });
    expect(TIEN_XU_LY_ANH).toEqual(docJson(goi.tep['nhin.json'])['tienXuLy']);
    // Chỉ có bộ phân loại nhỏ: 1.280 × 64 + 64 + 64 × 3 + 3 số float32, không có MobileNet (khoảng 14 MB).
    expect(goi.tep['weights.bin']?.length).toBeLessThan(400_000);
  }, 120_000);

  it('BR-H06: file xuất mặc định không chứa ảnh nào của học sinh', async () => {
    const m = await hoc();
    const file = await taoFileHlm({ chucNang: 'nhin', goi: await moduleNhin.dongGoiMoHinh(m) });
    const { goi, manifest } = await docFileHlm(file, { chucNang: 'nhin' });
    expect(manifest.hasSamples).toBe(false);
    expect(Object.keys(goi.tep).every((t) => !t.startsWith('samples'))).toBe(true);
    // Không tệp nào đủ lớn để chứa dù một ảnh 224×224×3 (150.528 byte) chưa nén... trừ trọng số, đã kiểm cỡ ở trên.
    const anhDau = DU_LIEU.duLieu[0]!.anh[0]!.diem;
    const doanAnh = anhDau.subarray(1000, 1064);
    for (const [ten, noiDung] of Object.entries(goi.tep)) {
      expect(Buffer.from(noiDung).includes(Buffer.from(doanAnh)), ten).toBe(false);
    }
  }, 120_000);

  it('P8, H.4: xuất ra .hlm rồi nhập lại cho cùng lớp đứng đầu, % lệch tối đa 1 điểm', async () => {
    const m = await hoc();
    const file = await taoFileHlm({ chucNang: 'nhin', goi: await moduleNhin.dongGoiMoHinh(m) });
    const { goi } = await docFileHlm(file, { chucNang: 'nhin' });
    const m2 = await mo(goi);
    expect(m2.tenLop).toEqual(m.tenLop);
    expect(m2.doChinhXac).toBe(m.doChinhXac);
    for (const anh of ANH_THU) {
      const a = await moduleNhin.duDoan(m, anh);
      const b = await moduleNhin.duDoan(m2, anh);
      expect(b.lopDungDau).toBe(a.lopDungDau);
      b.phanTram.forEach((p, i) => expect(Math.abs(p - (a.phanTram[i] ?? NaN))).toBeLessThanOrEqual(1));
    }
  }, 120_000);

  it('bài tự xuất luôn mở lại được: độ mất mát NaN', async () => {
    const m = await hoc();
    const m2 = await mo(await moduleNhin.dongGoiMoHinh({ ...m, matMat: [0.5, NaN] }));
    expect(m2.matMat).toEqual([0.5, NaN]);
  }, 120_000);

  it('BR-X07: file của chức năng khác bị từ chối khi mở trong Nhìn', async () => {
    const m = await hoc();
    const file = await taoFileHlm({ chucNang: 'nghe', goi: { ...(await moduleNhin.dongGoiMoHinh(m)), moHinhNen: 'yamnet-v1' } });
    expect((await loiCua(docFileHlm(file, { chucNang: 'nhin' }))).ma).toBe('BR-X07');
  }, 120_000);

  it('NFR-03: đóng gói, mở, giải phóng nhiều lần không làm tăng số tensor', async () => {
    const m = await hoc();
    const goi = await moduleNhin.dongGoiMoHinh(m);
    moduleNhin.giaiPhong(await moduleNhin.moGoiMoHinh(goi));
    const moc = thongTinBoNho().soTensor;
    for (let i = 0; i < 3; i++) {
      await moduleNhin.dongGoiMoHinh(m);
      moduleNhin.giaiPhong(await moduleNhin.moGoiMoHinh(goi));
    }
    expect(thongTinBoNho().soTensor).toBe(moc);
  }, 120_000);
});

describe('BR-X02, BR-X06: mở gói không đáng tin', () => {
  let goiChuan: GoiMoHinh;
  beforeEach(async () => {
    goiChuan = await moduleNhin.dongGoiMoHinh(await hoc());
  }, 120_000);

  const voiNhin = (goi: GoiMoHinh, doi: (d: Record<string, unknown>) => unknown): GoiMoHinh => ({
    ...goi,
    tep: { ...goi.tep, 'nhin.json': ghiJson(doi(docJson(goi.tep['nhin.json']))) },
  });
  const boTep = (goi: GoiMoHinh, ten: string): GoiMoHinh => ({
    ...goi,
    tep: Object.fromEntries(Object.entries(goi.tep).filter(([k]) => k !== ten)),
  });

  it('BR-X02: thiếu thông số tiền xử lý thì từ chối, không đoán', async () => {
    expect((await loiCua(moduleNhin.moGoiMoHinh(boTep(goiChuan, 'nhin.json')))).ma).toBe('BR-X02');
    const khong = docJson(goiChuan.tep['nhin.json']);
    delete khong['tienXuLy'];
    expect((await loiCua(moduleNhin.moGoiMoHinh(voiNhin(goiChuan, () => khong)))).ma).toBe('BR-X02');
    for (const k of Object.keys(TIEN_XU_LY_ANH)) {
      const thieuMot = voiNhin(goiChuan, (d) => {
        const txl = { ...(d['tienXuLy'] as Record<string, unknown>) };
        delete txl[k];
        return { ...d, tienXuLy: txl };
      });
      expect((await loiCua(moduleNhin.moGoiMoHinh(thieuMot))).ma, k).toBe('BR-X02');
    }
    expect((await loiCua(moduleNhin.moGoiMoHinh(voiNhin(goiChuan, (d) => ({ ...d, tienXuLy: null }))))).ma).toBe('BR-X02');
  });

  it('BR-X02: tiền xử lý khác bản đang chạy (cỡ ảnh, cách cắt, nền, đổi điểm ảnh, số đặc trưng) thì từ chối', async () => {
    const KHAC: Array<Record<string, unknown>> = [
      { canh: 192 },
      { catAnh: 'keo-gian' },
      { nenAnhTrong: 'den' },
      { diemAnh: 'rgb-tru-1-1' },
      { soDacTrung: 1024 },
    ];
    for (const doi of KHAC) {
      const g = voiNhin(goiChuan, (d) => ({ ...d, tienXuLy: { ...(d['tienXuLy'] as object), ...doi } }));
      expect((await loiCua(moduleNhin.moGoiMoHinh(g))).ma, JSON.stringify(doi)).toBe('BR-X02');
    }
  });

  it('BR-X01: mô hình nền khác mobilenet thì từ chối', async () => {
    for (const moHinhNen of [null, 'yamnet-v1', 'mobilenet-v3']) {
      expect((await loiCua(moduleNhin.moGoiMoHinh({ ...goiChuan, moHinhNen }))).ma).toBe('BR-X01');
    }
  });

  it('BR-X06: nhin.json, trọng số sai cấu trúc thì từ chối, không để lại tensor', async () => {
    const goi = goiChuan;
    const moc = thongTinBoNho().soTensor;
    const SAI: Array<[string, GoiMoHinh]> = [
      ['thiếu weights.bin', boTep(goi, 'weights.bin')],
      ['thiếu model.json', boTep(goi, 'model.json')],
      ['nhin.json không phải JSON', { ...goi, tep: { ...goi.tep, 'nhin.json': new TextEncoder().encode('{') } }],
      ['nhin.json không phải UTF-8', { ...goi, tep: { ...goi.tep, 'nhin.json': new Uint8Array([0xff, 0xfe]) } }],
      ['nhin.json là mảng', voiNhin(goi, () => [])],
      ['phiên bản gói lạ', voiNhin(goi, (d) => ({ ...d, phienBan: 2 }))],
      ['trường lạ', voiNhin(goi, (d) => ({ ...d, laTruongLa: 1 }))],
      ['trường lạ trong tiền xử lý', voiNhin(goi, (d) => ({ ...d, tienXuLy: { ...(d['tienXuLy'] as object), x: 1 } }))],
      ['tên lớp ít hơn trọng số', voiNhin(goi, (d) => ({ ...d, tenLop: ['Đỏ', 'Lục'] }))],
      ['tên lớp trùng', voiNhin(goi, (d) => ({ ...d, tenLop: ['A', 'A', 'B'] }))],
      ['tên lớp khác manifest', { ...goi, tenLop: ['X', 'Y', 'Z'] }],
      ['độ chính xác quá 1', voiNhin(goi, (d) => ({ ...d, doChinhXac: 2 }))],
      ['trọng số hỏng', { ...goi, tep: { ...goi.tep, 'weights.bin': new Uint8Array(8) } }],
      [
        'nhin.json quá lớn',
        {
          ...goi,
          tep: {
            ...goi.tep,
            'nhin.json': new TextEncoder().encode(new TextDecoder().decode(goi.tep['nhin.json']).padEnd(CAU_HINH.nhin.goiToiDa + 1)),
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
            'model.json': new TextEncoder().encode(new TextDecoder().decode(goi.tep['model.json']).padEnd(CAU_HINH.nhin.goiToiDa + 1)),
          },
        },
      ],
    ];
    for (const [ten, g] of SAI) {
      const loi = await loiCua(moduleNhin.moGoiMoHinh(g));
      expect(loi.ma, ten).toBe('BR-X06');
    }
    expect(thongTinBoNho().soTensor).toBe(moc);
  });
});
