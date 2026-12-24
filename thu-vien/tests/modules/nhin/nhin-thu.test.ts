import { readFileSync } from 'node:fs';
import * as tf from '@tensorflow/tfjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import type { TienTrien } from '../../../src/chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import type { AnhVuong } from '../../../src/chung/nhan-anh.js';
import { datLaiLopMl, thongTinBoNho } from '../../../src/ml/backend.js';
import { MO_HINH_NEN_ANH } from '../../../src/ml/dac-trung.js';
import { caiDatMoHinhNen, layMoHinhNen } from '../../../src/ml/mo-hinh-nen.js';
import { themAnh, themLopAnh, type DuLieuNhin } from '../../../src/modules/nhin/du-lieu.js';
import {
  batDauNhinThu,
  giaiPhongMoHinhNhin,
  huanLuyenNhin,
  nhinThu,
  type KetQuaNhinThu,
  type MoHinhNhin,
} from '../../../src/modules/nhin/nhin-thu.js';

const THU_MUC = new URL('../../../../public-models/', import.meta.url);
const GOC = '/mo-hinh-nen/';
const CANH = CAU_HINH.nhin.canhAnh;

function taiTep(url: string): Promise<ArrayBuffer> {
  const b = readFileSync(new URL(url.slice(GOC.length), THU_MUC));
  return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

/** Ảnh một màu chủ đạo (0 đỏ, 1 lục, 2 lam) có nhiễu theo hạt giống, để ba lớp khác nhau rõ. */
function anhMau(mau: 0 | 1 | 2, hat: number): AnhVuong {
  const diem = new Uint8Array(CANH * CANH * 3);
  let s = hat * 2654435761 + mau * 97;
  for (let i = 0; i < diem.length; i++) {
    s = (s * 1103515245 + 12345) >>> 0;
    const nhieu = s % 60;
    diem[i] = i % 3 === mau ? 180 + (nhieu % 60) : nhieu;
  }
  return { canh: CANH, diem };
}

function duLieuBaLop(soAnh = 8): DuLieuNhin {
  let d: DuLieuNhin = [];
  (['Đỏ', 'Lục', 'Lam'] as const).forEach((ten, mau) => {
    d = themLopAnh(d, ten);
    d = themAnh(
      d,
      mau,
      Array.from({ length: soAnh }, (_, k) => anhMau(mau as 0 | 1 | 2, k + 1)),
    );
  });
  return d;
}

/** Đếm số ảnh MobileNet đã chạy. */
async function demSoAnhChay(): Promise<() => number> {
  const moHinh = await layMoHinhNen(MO_HINH_NEN_ANH);
  const goc = moHinh.predict.bind(moHinh);
  let soAnh = 0;
  vi.spyOn(moHinh, 'predict').mockImplementation((vao, cauHinh) => {
    soAnh += (vao as tf.Tensor).shape[0] ?? 0;
    return goc(vao, cauHinh);
  });
  return () => soAnh;
}

const ganBang = (a: readonly number[], b: readonly number[]) => a.every((x, i) => Math.abs(x - (b[i] ?? NaN)) < 1e-4);

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  datLaiLopMl();
  caiDatMoHinhNen({ duongDanGoc: GOC, taiTep, boDem: null });
});

afterEach(() => {
  datLaiLopMl();
  caiDatMoHinhNen({});
  vi.restoreAllMocks();
});

/** Học 3 lớp × 8 ảnh. Đặt lại lớp ML ở beforeEach nên mỗi test học lại. */
function hoc(d = duLieuBaLop()): Promise<MoHinhNhin> {
  return huanLuyenNhin(d, { hatGiong: 7 });
}

describe('UC-H3: huấn luyện mô hình ảnh', () => {
  it('H.4: 3 lớp × 8 ảnh học xong trên WASM, nhận đúng ảnh mẫu', async () => {
    const m = await hoc();
    expect(m.tenLop).toEqual(['Đỏ', 'Lục', 'Lam']);
    expect(m.backend).toBe('wasm');
    expect(m.doChinhXac).toBe(1);
    expect(m.matMat).toHaveLength(CAU_HINH.boPhanLoai.soEpoch);
    expect(Object.isFrozen(m)).toBe(true);
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('UC-K1, luồng 3a: thiếu ảnh hay thiếu lớp thì báo lỗi trước khi nạp MobileNet', async () => {
    const taiGia = vi.fn(taiTep);
    caiDatMoHinhNen({ duongDanGoc: GOC, taiTep: taiGia, boDem: null });
    const thieuAnh = await huanLuyenNhin(duLieuBaLop(7), { hatGiong: 1 }).catch((e: unknown) => e);
    expect((thieuAnh as LoiHuanLuyenMay).ma).toBe('BR-H02');
    expect((thieuAnh as LoiHuanLuyenMay).thongBao).toBe('Lớp Đỏ còn thiếu 1 ảnh.');
    const motLop = await huanLuyenNhin(duLieuBaLop().slice(0, 1), { hatGiong: 1 }).catch((e: unknown) => e);
    expect((motLop as LoiHuanLuyenMay).ma).toBe('BR-H01');
    expect(taiGia).not.toHaveBeenCalled();
  });

  it('NFR-04: báo tiến độ hai giai đoạn: rút đặc trưng rồi học theo epoch', async () => {
    const tienTrien: TienTrien[] = [];
    const m = await huanLuyenNhin(duLieuBaLop(), { hatGiong: 7, thamSo: { soEpoch: 3 }, khiTienTrien: (p) => tienTrien.push(p) });
    giaiPhongMoHinhNhin(m);
    const moTa = tienTrien.map((p) => p.moTa);
    expect(moTa[0]).toMatch(/^Bước 1\/2: rút đặc trưng ảnh/);
    expect(moTa.at(-1)).toMatch(/^Bước 2\/2: học, Epoch 3\/3/);
    const cuoiBuoc1 = tienTrien.filter((p) => p.moTa.startsWith('Bước 1/2')).at(-1);
    expect(cuoiBuoc1).toMatchObject({ buoc: 24, tongBuoc: 24 });
  }, 120_000);

  it('quy tắc 4: học lại (thêm lớp, thêm ảnh) không chạy MobileNet lại cho ảnh đã rút', async () => {
    const d = duLieuBaLop();
    giaiPhongMoHinhNhin(await huanLuyenNhin(d, { hatGiong: 7, thamSo: { soEpoch: 2 } }));
    const dem = await demSoAnhChay();
    const them = themAnh(d, 0, [anhMau(0, 99)]);
    giaiPhongMoHinhNhin(await huanLuyenNhin(them, { hatGiong: 7, thamSo: { soEpoch: 2 } }));
    expect(dem()).toBe(1);
  }, 120_000);

  it('quy tắc 3: cùng dữ liệu, cùng hạt giống thì ra cùng mô hình', async () => {
    const d = duLieuBaLop();
    const a = await huanLuyenNhin(d, { hatGiong: 3, thamSo: { soEpoch: 5 } });
    const b = await huanLuyenNhin(d, { hatGiong: 3, thamSo: { soEpoch: 5 } });
    expect(a.matMat).toEqual(b.matMat);
    const thu = anhMau(1, 50);
    expect(ganBang((await nhinThu(a, thu)).phanTram, (await nhinThu(b, thu)).phanTram)).toBe(true);
    giaiPhongMoHinhNhin(a);
    giaiPhongMoHinhNhin(b);
  }, 120_000);

  it('luồng 4a: bấm Dừng thì báo DA-DUNG, không trả mô hình', async () => {
    const dung = new AbortController();
    const loi = await huanLuyenNhin(duLieuBaLop(), {
      hatGiong: 1,
      tinHieuDung: dung.signal,
      khiTienTrien: () => dung.abort(),
    }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
  }, 120_000);
});

describe('UC-H4: nhìn thử (BR-H03, BR-H05)', () => {
  it('UC-H4: ảnh mới nhận đúng lớp, % từng lớp cộng lại 100, cùng thứ tự tên lớp', async () => {
    const m = await hoc();
    for (const mau of [0, 1, 2] as const) {
      const kq = await nhinThu(m, anhMau(mau, 500 + mau));
      expect(kq.lopDungDau).toBe(mau);
      expect(kq.tenLopDungDau).toBe(m.tenLop[mau]);
      expect(kq.phanTram).toHaveLength(3);
      expect(kq.phanTram.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 3);
    }
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('BR-H05: ngưỡng mặc định 80%, chỉnh được; vuotNguong theo % lớp đứng đầu', async () => {
    const m = await hoc();
    const thu = anhMau(2, 77);
    const mac = await nhinThu(m, thu);
    expect(mac.nguongTinCay).toBe(0.8);
    expect(mac.vuotNguong).toBe(mac.phanTram[mac.lopDungDau]! >= 80);
    const dau = mac.phanTram[mac.lopDungDau]! / 100;
    expect((await nhinThu(m, thu, dau)).vuotNguong).toBe(true);
    if (dau < 0.999) expect((await nhinThu(m, thu, dau + 1e-3)).vuotNguong).toBe(false);
    expect((await nhinThu(m, thu, 0)).vuotNguong).toBe(true);
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('BR-H05: ngưỡng ngoài 0–100% báo lỗi', async () => {
    const m = await hoc();
    for (const sai of [-0.1, 1.01, Number.NaN]) {
      const loi = await nhinThu(m, anhMau(0, 1), sai).catch((e: unknown) => e);
      expect((loi as LoiHuanLuyenMay).ma).toBe('BR-H05');
    }
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('BR-H03: ảnh chưa cắt về 224×224 báo lỗi', async () => {
    const m = await hoc();
    const loi = await nhinThu(m, { canh: 10, diem: new Uint8Array(300) }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('BR-H03');
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('NFR-03: mô hình đã giải phóng thì báo lỗi có mã, không lỗi thô', async () => {
    const m = await hoc();
    giaiPhongMoHinhNhin(m);
    giaiPhongMoHinhNhin(m);
    const loi = await nhinThu(m, anhMau(0, 1)).catch((e: unknown) => e);
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
  }, 120_000);
});

/** Đồng hồ giả: `cho` chỉ cộng giờ, không chờ thật; ghi lại mỗi lần chờ bao lâu. */
function dongHoGia(moiKhungMs = 0) {
  let gio = 0;
  const daCho: number[] = [];
  return {
    daCho,
    bayGio: () => gio,
    cho: (ms: number) => {
      daCho.push(ms);
      gio += ms;
      return Promise.resolve();
    },
    /** Giả lấy khung mất `moiKhungMs` mili giây (máy yếu). */
    tonGio: () => {
      gio += moiKhungMs;
    },
  };
}

/** Chạy vòng nhìn thử tới khi có đủ `soKetQua` kết quả rồi dừng. */
async function chayToi(
  m: MoHinhNhin,
  soKetQua: number,
  them: Partial<Parameters<typeof batDauNhinThu>[1]> = {},
  dongHo = dongHoGia(),
) {
  const ketQua: KetQuaNhinThu[] = [];
  let k = 0;
  let xong!: () => void;
  const du = new Promise<void>((r) => (xong = r));
  const vong = batDauNhinThu(m, {
    layKhung: () => {
      dongHo.tonGio();
      return anhMau((k++ % 3) as 0 | 1 | 2, 1000 + k);
    },
    khiCoKetQua: (kq) => {
      ketQua.push(kq);
      if (ketQua.length >= soKetQua) xong();
    },
    cho: dongHo.cho,
    bayGio: dongHo.bayGio,
    ...them,
  });
  await du;
  await vong.dung();
  return { ketQua, daCho: dongHo.daCho };
}

describe('UC-H4: nhìn thử liên tục bằng webcam (BR-H07)', () => {
  it('BR-H07: mặc định 10 khung mỗi giây: mỗi lượt cách nhau 100 ms', async () => {
    const m = await hoc();
    const { ketQua, daCho } = await chayToi(m, 5);
    expect(ketQua.map((k) => k.lopDungDau)).toEqual([0, 1, 2, 0, 1]);
    expect(daCho.slice(0, 4)).toEqual([100, 100, 100, 100]);
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('BR-H07: chọn ít khung hơn thì cách xa hơn; quá 10 hay không dương thì báo lỗi', async () => {
    const m = await hoc();
    const { daCho } = await chayToi(m, 3, { khungMoiGiay: 4 });
    expect(daCho.slice(0, 2)).toEqual([250, 250]);
    for (const sai of [11, 0, -1, Number.NaN]) {
      expect(() => batDauNhinThu(m, { layKhung: () => null, khiCoKetQua: () => undefined, khungMoiGiay: sai })).toThrow(
        expect.objectContaining({ ma: 'BR-H07' }) as Error,
      );
    }
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('BR-H07: máy yếu một lượt quá 100 ms thì không chờ thêm, không dồn việc', async () => {
    const m = await hoc();
    const { daCho } = await chayToi(m, 3, {}, dongHoGia(150));
    expect(daCho.slice(0, 2)).toEqual([0, 0]);
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('UC-H2: camera chưa có hình (null hay lỗi UC-H2) thì bỏ lượt, vòng vẫn chạy', async () => {
    const m = await hoc();
    let lan = 0;
    const { ketQua } = await chayToi(m, 2, {
      layKhung: () => {
        lan++;
        if (lan === 1) return null;
        if (lan === 2) throw new LoiHuanLuyenMay({ ma: 'UC-H2', thongBao: 'Camera chưa có hình.' });
        if (lan === 3) throw new TypeError('giao diện lỗi');
        return anhMau(0, lan);
      },
    });
    expect(ketQua).toHaveLength(2);
    expect(lan).toBe(5);
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('quy tắc 3: lỗi có mã khác khi lấy khung thì dừng vòng và báo lỗi', async () => {
    const m = await hoc();
    const khiCoKetQua = vi.fn();
    let daTra = false;
    let xong!: (l: LoiHuanLuyenMay) => void;
    const coLoi = new Promise<LoiHuanLuyenMay>((r) => (xong = r));
    const vong = batDauNhinThu(m, {
      layKhung: () => {
        throw new LoiHuanLuyenMay({ ma: 'BR-H03', thongBao: 'sai' });
      },
      khiCoKetQua,
      khiLoi: (l) => {
        // khiLoi không bao giờ chạy trước khi batDauNhinThu trả tay cầm.
        expect(daTra).toBe(true);
        xong(l);
      },
      cho: () => Promise.resolve(),
    });
    daTra = true;
    expect((await coLoi).ma).toBe('BR-H03');
    await vong.dung();
    expect(khiCoKetQua).not.toHaveBeenCalled();
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('P54: lấy khung lỗi lạ 50 lần liền thì dừng vòng và báo NOI-BO; xen lượt tốt thì đếm lại', async () => {
    const m = await hoc();
    let lan = 0;
    let xong!: (l: LoiHuanLuyenMay) => void;
    const coLoi = new Promise<LoiHuanLuyenMay>((r) => (xong = r));
    const vong = batDauNhinThu(m, {
      layKhung: () => {
        lan++;
        if (lan === 30) return null;
        throw new DOMException('không đọc được điểm ảnh', 'SecurityError');
      },
      khiCoKetQua: () => undefined,
      khiLoi: xong,
      cho: () => Promise.resolve(),
    });
    const loi = await coLoi;
    await vong.dung();
    expect(loi.ma).toBe('NOI-BO');
    expect(loi.thongBao).toMatch(/camera/);
    expect(lan).toBe(30 + CAU_HINH.nhin.soLuotLoiLienToiDa);
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('UC-H4: đã bấm dừng thì không báo lỗi của lượt đang dở', async () => {
    const m = await hoc();
    const khiLoi = vi.fn();
    let lan = 0;
    let choDung: Promise<void> | undefined;
    const vong = batDauNhinThu(m, {
      layKhung: () => {
        lan++;
        if (lan === 1) {
          // Bấm dừng rồi giải phóng mô hình ngay, không chờ: lượt đang dở sẽ lỗi.
          queueMicrotask(() => {
            choDung = vong.dung();
            giaiPhongMoHinhNhin(m);
          });
        }
        return anhMau(0, lan);
      },
      khiCoKetQua: () => undefined,
      khiLoi,
      cho: () => Promise.resolve(),
    });
    await new Promise<void>((r) => {
      const doi = () => (choDung === undefined ? setTimeout(doi, 5) : r());
      doi();
    });
    await choDung;
    expect(khiLoi).not.toHaveBeenCalled();
  }, 120_000);

  it('NFR-03: giải phóng mô hình lúc đang nhìn thử thì vòng tự dừng và báo lỗi có mã', async () => {
    const m = await hoc();
    const khiLoi = vi.fn();
    let lan = 0;
    let xong!: () => void;
    const daLoi = new Promise<void>((r) => (xong = r));
    const vong = batDauNhinThu(m, {
      layKhung: () => anhMau(0, ++lan),
      khiCoKetQua: () => giaiPhongMoHinhNhin(m),
      khiLoi: (l) => {
        khiLoi(l);
        xong();
      },
      cho: () => Promise.resolve(),
    });
    await daLoi;
    await vong.dung();
    expect(khiLoi.mock.calls[0]![0]).toBeInstanceOf(LoiHuanLuyenMay);
    expect(lan).toBe(2);
  }, 120_000);

  it('UC-H4: sau khi dừng không báo thêm kết quả; hàm báo kết quả của giao diện lỗi không làm dừng vòng', async () => {
    const m = await hoc();
    let soLan = 0;
    let xong!: () => void;
    const du = new Promise<void>((r) => (xong = r));
    const vong = batDauNhinThu(m, {
      layKhung: () => anhMau(1, soLan + 1),
      khiCoKetQua: () => {
        soLan++;
        if (soLan === 3) xong();
        throw new TypeError('giao diện lỗi');
      },
      cho: () => Promise.resolve(),
    });
    await du;
    await vong.dung();
    const sauKhiDung = soLan;
    await new Promise((r) => setTimeout(r, 50));
    expect(soLan).toBe(sauKhiDung);
    expect(sauKhiDung).toBeGreaterThanOrEqual(3);
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('UC-H4: bấm dừng lúc đang nhìn dở một khung thì không báo kết quả của khung đó', async () => {
    const m = await hoc();
    const khiCoKetQua = vi.fn();
    let lan = 0;
    let choDung: Promise<void> | undefined;
    const vong = batDauNhinThu(m, {
      layKhung: () => {
        lan++;
        // Lượt 2: bấm dừng ngay sau khi lấy khung, lúc MobileNet đang chạy.
        if (lan === 2) {
          queueMicrotask(() => {
            choDung = vong.dung();
          });
        }
        return anhMau(0, lan);
      },
      khiCoKetQua,
      cho: () => Promise.resolve(),
    });
    await new Promise<void>((r) => {
      const doi = () => (choDung === undefined ? setTimeout(doi, 5) : r());
      doi();
    });
    await choDung;
    expect(lan).toBe(2);
    expect(khiCoKetQua).toHaveBeenCalledTimes(1);
    giaiPhongMoHinhNhin(m);
  }, 120_000);

  it('H.4, quy tắc 4: nhìn thử 300 khung liên tục (30 giây ở 10 khung mỗi giây) không làm tăng số tensor', async () => {
    const m = await hoc();
    await chayToi(m, 3);
    const truoc = thongTinBoNho().soTensor;
    await chayToi(m, 300);
    expect(thongTinBoNho().soTensor).toBe(truoc);
    giaiPhongMoHinhNhin(m);
  }, 300_000);
});
