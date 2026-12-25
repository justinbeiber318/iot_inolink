import { readFileSync } from 'node:fs';
import * as tf from '@tensorflow/tfjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import type { TienTrien } from '../../../src/chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import { datLaiLopMl, thongTinBoNho } from '../../../src/ml/backend.js';
import { duDoanBoPhanLoai } from '../../../src/ml/bo-phan-loai.js';
import { MO_HINH_NEN_AM, rutDacTrungAm } from '../../../src/ml/dac-trung-am.js';
import { caiDatMoHinhNen, layMoHinhNen, napMoHinhNen } from '../../../src/ml/mo-hinh-nen.js';
import { taoDuLieuNghe, themLopAm, themMauAm, type DuLieuNghe } from '../../../src/modules/nghe/du-lieu.js';
import {
  batDauNgheThu,
  giaiPhongMoHinhNghe,
  huanLuyenNghe,
  ngheThu,
  type KetQuaNgheThu,
  type MoHinhNghe,
} from '../../../src/modules/nghe/nghe-thu.js';
import type { MoiTruongAm } from '../../../src/modules/nghe/thu-am.js';
import { dangKyBackendGia, donBackendGia } from '../../ml/backend-gia.js';

const THU_MUC = new URL('../../../../public-models/', import.meta.url);
const GOC = '/mo-hinh-nen/';
const SO_DIEM = CAU_HINH.nghe.tanSoLayMau;

function taiTep(url: string): Promise<ArrayBuffer> {
  const b = readFileSync(new URL(url.slice(GOC.length), THU_MUC));
  return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

/** Mẫu 1 giây: 0 tiếng ồn nhỏ, 1 tiếng trầm 150 Hz, 2 tiếng cao 2 kHz; nhiễu và tần số lệch theo hạt giống. */
function mauAm(loai: 0 | 1 | 2, hat: number): { diem: Float32Array } {
  const diem = new Float32Array(SO_DIEM);
  let s = (hat * 2654435761 + loai * 97) >>> 0;
  const tan = loai === 1 ? 150 + hat * 3 : 2000 + hat * 20;
  for (let i = 0; i < SO_DIEM; i++) {
    s = (s * 1103515245 + 12345) >>> 0;
    const nhieu = (s / 2 ** 32 - 0.5) * 0.02;
    diem[i] = loai === 0 ? nhieu : 0.5 * Math.sin((2 * Math.PI * tan * i) / SO_DIEM) + nhieu;
  }
  return { diem };
}

/** Lớp nền có sẵn, thêm Trầm và Cao, mỗi lớp `soMau` mẫu. */
function duLieuBaLop(soMau = 8): DuLieuNghe {
  let d = taoDuLieuNghe();
  d = themLopAm(d, 'Trầm');
  d = themLopAm(d, 'Cao');
  for (const loai of [0, 1, 2] as const) {
    d = themMauAm(
      d,
      loai,
      Array.from({ length: soMau }, (_, k) => mauAm(loai, k + 1)),
    );
  }
  return d;
}

/** Đếm số lần YAMNet chạy. */
async function demSoLanChay(): Promise<() => number> {
  const moHinh = await layMoHinhNen(MO_HINH_NEN_AM);
  const goc = moHinh.execute.bind(moHinh);
  let soLan = 0;
  vi.spyOn(moHinh, 'execute').mockImplementation((vao, ra) => {
    soLan++;
    return goc(vao, ra);
  });
  return () => soLan;
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  datLaiLopMl();
  caiDatMoHinhNen({ duongDanGoc: GOC, taiTep, boDem: null });
});

/** Vòng nghe thử còn chạy (test hỏng giữa chừng) bị dừng trước khi đặt lại lớp ML, để không làm hỏng test sau. */
const dangNghe: Array<{ dung(): Promise<void> }> = [];
async function batDau(...thamSo: Parameters<typeof batDauNgheThu>): ReturnType<typeof batDauNgheThu> {
  const tay = await batDauNgheThu(...thamSo);
  dangNghe.push(tay);
  return tay;
}

afterEach(async () => {
  await Promise.all(dangNghe.splice(0).map((t) => t.dung()));
  datLaiLopMl();
  donBackendGia();
  caiDatMoHinhNen({});
  vi.restoreAllMocks();
});

function hoc(d = duLieuBaLop(), soEpoch?: number): Promise<MoHinhNghe> {
  return huanLuyenNghe(d, { hatGiong: 7, ...(soEpoch === undefined ? {} : { thamSo: { soEpoch } }) });
}

describe('UC-N3: huấn luyện mô hình âm thanh (YAMNet + bộ phân loại chung)', () => {
  it('UC-N3: 3 lớp × 8 mẫu (có lớp nền) học xong trên WASM, nhận đúng mẫu đã học', async () => {
    const m = await hoc();
    expect(m.tenLop).toEqual(['Tiếng ồn nền', 'Trầm', 'Cao']);
    expect(m.backend).toBe('wasm');
    expect(m.doChinhXac).toBe(1);
    expect(m.matMat).toHaveLength(CAU_HINH.boPhanLoai.soEpoch);
    expect(m.matMat.at(-1)!).toBeLessThan(m.matMat[0]!);
    expect(Object.isFrozen(m)).toBe(true);
    expect(Object.isFrozen(m.tenLop)).toBe(true);
    // Mẫu mới mỗi lớp được bộ phân loại xếp đúng lớp, theo thứ tự tenLop.
    const thu = await rutDacTrungAm([mauAm(0, 50), mauAm(1, 50), mauAm(2, 50)]);
    const p = await duDoanBoPhanLoai(m.boPhanLoai, thu);
    expect(p.map((x) => x.indexOf(Math.max(...x)))).toEqual([0, 1, 2]);
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('UC-K1: thiếu mẫu hay thiếu lớp thì báo lỗi đầu tiên trước khi nạp YAMNet', async () => {
    const taiGia = vi.fn(taiTep);
    caiDatMoHinhNen({ duongDanGoc: GOC, taiTep: taiGia, boDem: null });
    const thieuMau = await huanLuyenNghe(duLieuBaLop(7), { hatGiong: 1 }).catch((e: unknown) => e);
    expect((thieuMau as LoiHuanLuyenMay).ma).toBe('BR-N03');
    expect((thieuMau as LoiHuanLuyenMay).thongBao).toBe('Lớp Tiếng ồn nền còn thiếu 1 mẫu.');
    const motLop = await huanLuyenNghe(taoDuLieuNghe(), { hatGiong: 1 }).catch((e: unknown) => e);
    expect((motLop as LoiHuanLuyenMay).ma).toBe('BR-N02');
    const khongNen = await huanLuyenNghe(duLieuBaLop().slice(1), { hatGiong: 1 }).catch((e: unknown) => e);
    expect((khongNen as LoiHuanLuyenMay).ma).toBe('BR-N01');
    expect(taiGia).not.toHaveBeenCalled();
  });

  it('NFR-04: báo tiến độ hai giai đoạn: rút đặc trưng theo mẫu rồi học theo epoch', async () => {
    const tienTrien: TienTrien[] = [];
    const m = await huanLuyenNghe(duLieuBaLop(), {
      hatGiong: 7,
      thamSo: { soEpoch: 3 },
      khiTienTrien: (p) => tienTrien.push(p),
    });
    giaiPhongMoHinhNghe(m);
    const moTa = tienTrien.map((p) => p.moTa);
    expect(moTa[0]).toBe('Bước 1/2: rút đặc trưng âm thanh (1/24)');
    expect(moTa.at(-1)).toMatch(/^Bước 2\/2: học, Epoch 3\/3/);
    const cuoiBuoc1 = tienTrien.filter((p) => p.moTa.startsWith('Bước 1/2')).at(-1);
    expect(cuoiBuoc1).toMatchObject({ buoc: 24, tongBuoc: 24 });
  }, 120_000);

  it('quy tắc 4: học lại (thêm mẫu) không chạy YAMNet lại cho mẫu đã rút', async () => {
    const d = duLieuBaLop();
    giaiPhongMoHinhNghe(await hoc(d, 2));
    const dem = await demSoLanChay();
    giaiPhongMoHinhNghe(await hoc(themMauAm(d, 1, [mauAm(1, 99)]), 2));
    expect(dem()).toBe(1);
  }, 120_000);

  it('quy tắc 3: cùng dữ liệu, cùng hạt giống thì ra cùng mô hình', async () => {
    const d = duLieuBaLop();
    const a = await hoc(d, 5);
    const b = await hoc(d, 5);
    expect(a.matMat).toEqual(b.matMat);
    const c = await huanLuyenNghe(d, { hatGiong: 8, thamSo: { soEpoch: 5 } });
    expect(c.matMat).not.toEqual(a.matMat);
    giaiPhongMoHinhNghe(a);
    giaiPhongMoHinhNghe(b);
    giaiPhongMoHinhNghe(c);
  }, 120_000);

  it('luồng 4a: bấm Dừng thì báo DA-DUNG, không trả mô hình, không rò tensor', async () => {
    giaiPhongMoHinhNghe(await hoc(duLieuBaLop(), 1));
    const truoc = thongTinBoNho().soTensor;
    for (const buocDung of [1, 30]) {
      const dung = new AbortController();
      let lan = 0;
      const loi = await huanLuyenNghe(duLieuBaLop(), {
        hatGiong: 1,
        tinHieuDung: dung.signal,
        khiTienTrien: () => {
          if (++lan === buocDung) dung.abort();
        },
      }).catch((e: unknown) => e);
      expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    }
    expect(thongTinBoNho().soTensor).toBe(truoc);
  }, 120_000);

  it('quy tắc 4: học rồi giải phóng nhiều lần không làm tăng số tensor', async () => {
    const d = duLieuBaLop();
    giaiPhongMoHinhNghe(await hoc(d, 2));
    const truoc = thongTinBoNho().soTensor;
    for (let lan = 0; lan < 3; lan++) giaiPhongMoHinhNghe(await hoc(d, 2));
    expect(thongTinBoNho().soTensor).toBe(truoc);
  }, 120_000);

  it('UC-N3: học được trên WebGPU, WebGL (giả bằng kernel CPU trong Node) như trên WASM', async () => {
    for (const ten of ['webgpu', 'webgl'] as const) {
      datLaiLopMl();
      donBackendGia();
      caiDatMoHinhNen({ duongDanGoc: GOC, taiTep, boDem: null });
      dangKyBackendGia(ten, 'dung');
      const m = await hoc(duLieuBaLop(), 20);
      expect(m.backend).toBe(ten);
      expect(m.doChinhXac).toBe(1);
      giaiPhongMoHinhNghe(m);
    }
  }, 240_000);

  it('NFR-02, BA 4b: backend hỏng lúc rút đặc trưng thì chuyển backend, học lại từ đầu và vẫn xong', async () => {
    dangKyBackendGia('webgpu', 'dung');
    await napMoHinhNen(MO_HINH_NEN_AM);
    expect(tf.getBackend()).toBe('webgpu');
    const executeGoc = Reflect.get(tf.GraphModel.prototype, 'execute') as (
      this: tf.GraphModel,
      ...a: Parameters<tf.GraphModel['execute']>
    ) => tf.Tensor | tf.Tensor[];
    vi.spyOn(tf.GraphModel.prototype, 'execute').mockImplementation(function (this: tf.GraphModel, vao, ra) {
      if (tf.getBackend() === 'webgpu') throw new Error('giả: mất GPU');
      return executeGoc.call(this, vao, ra);
    });
    const khiChuyen = vi.fn();
    const m = await huanLuyenNghe(duLieuBaLop(), { hatGiong: 7, khiChuyenBackend: khiChuyen });
    expect(khiChuyen).toHaveBeenCalledWith('webgpu', 'wasm');
    expect(m.backend).toBe('wasm');
    expect(m.doChinhXac).toBe(1);
    giaiPhongMoHinhNghe(m);
  }, 240_000);

  it('NFR-03: giải phóng hai lần không lỗi', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    giaiPhongMoHinhNghe(m);
    expect(() => giaiPhongMoHinhNghe(m)).not.toThrow();
  }, 120_000);
});

describe('UC-N4: nghe thử một mẫu (BR-N06)', () => {
  it('UC-N4: mẫu mới nhận đúng lớp, % từng lớp cộng lại 100, cùng thứ tự tên lớp', async () => {
    const m = await hoc();
    const kq = await ngheThu(m, mauAm(2, 70));
    expect(kq.tenLopDungDau).toBe('Cao');
    expect(kq.lopDungDau).toBe(2);
    expect(kq.phanTram).toHaveLength(3);
    expect(kq.phanTram.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 3);
    expect(kq.phanTram[2]).toBe(Math.max(...kq.phanTram));
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('BA 6.4: phòng im lặng (chỉ tiếng ồn nhỏ) thì máy báo Tiếng ồn nền', async () => {
    const m = await hoc();
    const kq = await ngheThu(m, mauAm(0, 71));
    expect(kq.tenLopDungDau).toBe('Tiếng ồn nền');
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('BR-N06: ngưỡng mặc định 80%, chỉnh được; vuotNguong theo % lớp đứng đầu', async () => {
    const m = await hoc();
    const mau = mauAm(1, 72);
    const macDinh = await ngheThu(m, mau);
    expect(macDinh.nguongTinCay).toBe(0.8);
    const dau = macDinh.phanTram[macDinh.lopDungDau]! / 100;
    expect(macDinh.vuotNguong).toBe(dau >= 0.8);
    expect((await ngheThu(m, mau, dau)).vuotNguong).toBe(true);
    expect((await ngheThu(m, mau, Math.min(1, dau + 1e-6))).vuotNguong).toBe(dau + 1e-6 <= 1 ? false : true);
    expect((await ngheThu(m, mau, 0)).vuotNguong).toBe(true);
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('BR-N06: ngưỡng ngoài 0–100% báo lỗi, chưa chạy YAMNet', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    const dem = await demSoLanChay();
    for (const sai of [-0.01, 1.01, Number.NaN, Number.POSITIVE_INFINITY]) {
      const loi = await ngheThu(m, mauAm(1, 1), sai).catch((e: unknown) => e);
      expect((loi as LoiHuanLuyenMay).ma).toBe('BR-N06');
    }
    expect(dem()).toBe(0);
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('BR-N04: mẫu không đúng 1 giây báo lỗi', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    const loi = await ngheThu(m, { diem: new Float32Array(8000) }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('BR-N04');
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('NFR-03: mô hình đã giải phóng thì báo lỗi có mã, không lỗi thô', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    giaiPhongMoHinhNghe(m);
    const loi = await ngheThu(m, mauAm(1, 1)).catch((e: unknown) => e);
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
  }, 120_000);
});

const LUONG = {} as MediaStream;

/**
 * Micro và đồng hồ giả: mỗi lần vòng chờ `ms`, đồng hồ tiến `ms` và micro gửi đúng `ms` tiếng (lấy từ
 * `tieng(tuDiem, soDiem)`; trả null là micro im, không gửi gì).
 */
function micGia(tieng: (tuDiem: number, soDiem: number) => Float32Array | null, tanSo = 48_000) {
  let khiCoKhoi: ((kenh: Float32Array[]) => void) | undefined;
  let gio = 0;
  let daGui = 0;
  const dong = vi.fn(() => Promise.resolve());
  const moThuAm = vi.fn<MoiTruongAm['moThuAm']>((_l, nhan) => {
    khiCoKhoi = nhan;
    return Promise.resolve({ tanSo, dong });
  });
  const moiTruong: MoiTruongAm = { giaiMaNen: () => Promise.reject(new Error('không dùng')), moThuAm };
  const cho = vi.fn(async (ms: number) => {
    const n = Math.round((ms * tanSo) / 1000);
    const khoi = tieng(daGui, n);
    if (khoi !== null) {
      khiCoKhoi?.([khoi]);
      daGui += khoi.length;
    }
    gio += ms;
    // Nhả một nhịp thật như setTimeout: chỉ nhả microtask thì vòng chạy mãi, timer của test không bao giờ chạy.
    await new Promise((r) => setTimeout(r, 0));
  });
  return { moiTruong, moThuAm, dong, cho, bayGio: () => gio, gio: () => gio };
}

/** Tiếng cao 2 kHz liên tục như lớp Cao, có nhiễu nhỏ. */
function tiengCao(tanSo: number) {
  return (tu: number, n: number): Float32Array => {
    const ra = new Float32Array(n);
    let s = tu >>> 0;
    for (let i = 0; i < n; i++) {
      s = (s * 1103515245 + 12345) >>> 0;
      ra[i] = 0.5 * Math.sin((2 * Math.PI * 2000 * (tu + i)) / tanSo) + (s / 2 ** 32 - 0.5) * 0.02;
    }
    return ra;
  };
}

/** Chờ tới khi `dieuKien` đúng (vòng chạy trong nền), tối đa vài chục giây. */
async function choDen(dieuKien: () => boolean): Promise<void> {
  await vi.waitFor(() => expect(dieuKien()).toBe(true), { timeout: 60_000, interval: 5 });
}

describe('UC-N4: nghe thử liên tục bằng micro (BR-N06, P65)', () => {
  it('UC-N4: micro gửi tiếng cao thì báo lớp Cao, 2 lần mỗi giây tiếng; chưa đủ 1 giây thì chưa báo', async () => {
    const m = await hoc();
    const mic = micGia(tiengCao(48_000));
    const ketQua: Array<{ gio: number; kq: KetQuaNgheThu }> = [];
    const tay = await batDau(m, LUONG, {
      khiCoKetQua: (kq) => ketQua.push({ gio: mic.gio(), kq }),
      moiTruong: mic.moiTruong,
      cho: mic.cho,
      bayGio: mic.bayGio,
    });
    await choDen(() => ketQua.length >= 4);
    await tay.dung();
    expect(ketQua[0]!.gio).toBe(1000);
    expect(ketQua.slice(0, 4).map((k) => k.gio)).toEqual([1000, 1500, 2000, 2500]);
    expect(ketQua.every((k) => k.kq.tenLopDungDau === 'Cao' && k.kq.nguongTinCay === 0.8)).toBe(true);
    expect(mic.cho.mock.calls.every(([ms]) => ms === CAU_HINH.nghe.buocNgheThuMs)).toBe(true);
    expect(mic.dong).toHaveBeenCalledTimes(1);
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('UC-N4: máy chậm (một lượt lâu hơn 500 ms) thì không chờ thêm, không chồng lượt', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    const mic = micGia(tiengCao(48_000));
    let gioThem = 0;
    let dangNghe = 0;
    let chong = false;
    const moHinh = await layMoHinhNen(MO_HINH_NEN_AM);
    const goc = moHinh.execute.bind(moHinh);
    vi.spyOn(moHinh, 'execute').mockImplementation((vao, ra) => {
      if (++dangNghe > 1) chong = true;
      gioThem += 700;
      const kq = goc(vao, ra);
      dangNghe--;
      return kq;
    });
    let soKq = 0;
    const tay = await batDau(m, LUONG, {
      khiCoKetQua: () => soKq++,
      moiTruong: mic.moiTruong,
      cho: mic.cho,
      bayGio: () => mic.bayGio() + gioThem,
    });
    await choDen(() => soKq >= 3);
    await tay.dung();
    expect(chong).toBe(false);
    // Lượt có nghe thì đã quá 500 ms: chờ 0; lượt chưa đủ tiếng thì chờ đủ 500 ms.
    expect(mic.cho.mock.calls.map(([ms]) => ms)).toContain(0);
    expect(mic.cho.mock.calls.every(([ms]) => ms === 0 || ms === 500)).toBe(true);
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('P65: không có tiếng mới thì không nghe lại cửa sổ cũ', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    // Gửi đúng 1,5 giây tiếng rồi im.
    const mic = micGia((tu, n) => (tu >= 72_000 ? null : tiengCao(48_000)(tu, Math.min(n, 72_000 - tu))));
    let soKq = 0;
    const tay = await batDau(m, LUONG, {
      khiCoKetQua: () => soKq++,
      moiTruong: mic.moiTruong,
      cho: mic.cho,
      bayGio: mic.bayGio,
    });
    await choDen(() => mic.gio() >= 3000);
    await tay.dung();
    expect(soKq).toBe(2);
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('UC-N2: đang nghe mà micro ngừng gửi tiếng quá choMicroToiDaMs thì đóng micro rồi báo lỗi, không báo thêm', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    const mic = micGia((tu, n) => (tu >= 96_000 ? null : tiengCao(48_000)(tu, n)));
    let soKq = 0;
    const loi: LoiHuanLuyenMay[] = [];
    let micDaDongKhiBaoLoi = false;
    await batDau(m, LUONG, {
      khiCoKetQua: () => soKq++,
      khiLoi: (l) => {
        micDaDongKhiBaoLoi = mic.dong.mock.calls.length > 0;
        loi.push(l);
      },
      moiTruong: mic.moiTruong,
      cho: mic.cho,
      bayGio: mic.bayGio,
    });
    await choDen(() => loi.length > 0);
    expect(loi[0]!.ma).toBe('UC-N2');
    expect(micDaDongKhiBaoLoi).toBe(true);
    // Tiếng cuối đến lúc 2.000 ms; lỗi khi đã im quá 3.000 ms.
    expect(mic.gio()).toBeGreaterThan(2000 + CAU_HINH.nghe.choMicroToiDaMs);
    expect(mic.gio()).toBeLessThanOrEqual(2000 + CAU_HINH.nghe.choMicroToiDaMs + CAU_HINH.nghe.buocNgheThuMs);
    const sau = soKq;
    const lanCho = mic.cho.mock.calls.length;
    await new Promise((r) => setTimeout(r, 50));
    expect(soKq).toBe(sau);
    expect(mic.cho.mock.calls.length).toBe(lanCho);
    expect(loi).toHaveLength(1);
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('UC-N2: micro không gửi tiếng nào sau 1 giây cộng choMicroToiDaMs thì báo lỗi', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    const mic = micGia(() => null);
    const loi: LoiHuanLuyenMay[] = [];
    await batDau(m, LUONG, {
      khiCoKetQua: () => undefined,
      khiLoi: (l) => loi.push(l),
      moiTruong: mic.moiTruong,
      cho: mic.cho,
      bayGio: mic.bayGio,
    });
    await choDen(() => loi.length > 0);
    expect(loi[0]!.ma).toBe('UC-N2');
    const han = 1000 + CAU_HINH.nghe.choMicroToiDaMs;
    expect(mic.gio()).toBeGreaterThan(han);
    expect(mic.gio()).toBeLessThanOrEqual(han + CAU_HINH.nghe.buocNgheThuMs);
    expect(mic.dong).toHaveBeenCalled();
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('BR-N06: ngưỡng sai báo lỗi trước khi mở micro; ngưỡng chỉnh được dùng cho mọi lượt', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    const mic = micGia(tiengCao(48_000));
    const loi = await batDau(m, LUONG, {
      khiCoKetQua: () => undefined,
      nguongTinCay: 1.5,
      moiTruong: mic.moiTruong,
    }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('BR-N06');
    expect(mic.moThuAm).not.toHaveBeenCalled();
    const kq: KetQuaNgheThu[] = [];
    const tay = await batDau(m, LUONG, {
      khiCoKetQua: (k) => kq.push(k),
      nguongTinCay: 0.3,
      moiTruong: mic.moiTruong,
      cho: mic.cho,
      bayGio: mic.bayGio,
    });
    await choDen(() => kq.length >= 2);
    await tay.dung();
    expect(kq.every((k) => k.nguongTinCay === 0.3)).toBe(true);
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('UC-N4: dừng thì đóng micro, không báo thêm kết quả hay lỗi; hàm báo kết quả lỗi không làm dừng vòng', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    const mic = micGia(tiengCao(48_000));
    let soKq = 0;
    const khiLoi = vi.fn();
    const tay = await batDau(m, LUONG, {
      khiCoKetQua: () => {
        soKq++;
        throw new TypeError('giao diện thiếu phần tử');
      },
      khiLoi,
      moiTruong: mic.moiTruong,
      cho: mic.cho,
      bayGio: mic.bayGio,
    });
    await choDen(() => soKq >= 3);
    await tay.dung();
    expect(mic.dong).toHaveBeenCalledTimes(1);
    const sau = soKq;
    await new Promise((r) => setTimeout(r, 50));
    expect(soKq).toBe(sau);
    expect(khiLoi).not.toHaveBeenCalled();
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('UC-N4: bấm dừng lúc đang nghe dở một lượt thì không báo kết quả của lượt đó', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    const mic = micGia(tiengCao(48_000));
    const moHinh = await layMoHinhNen(MO_HINH_NEN_AM);
    const goc = moHinh.execute.bind(moHinh);
    const giu: { tay?: { dung(): Promise<void> } } = {};
    let choDung: Promise<void> | undefined;
    vi.spyOn(moHinh, 'execute').mockImplementation((vao, ra) => {
      choDung ??= giu.tay?.dung();
      return goc(vao, ra);
    });
    const khiCoKetQua = vi.fn();
    giu.tay = await batDau(m, LUONG, { khiCoKetQua, moiTruong: mic.moiTruong, cho: mic.cho, bayGio: mic.bayGio });
    await choDen(() => choDung !== undefined);
    await choDung;
    expect(khiCoKetQua).not.toHaveBeenCalled();
    expect(mic.dong).toHaveBeenCalledTimes(1);
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('UC-N4: dừng rồi giải phóng mô hình ngay (như Xóa hết) lúc đang nghe dở thì không gọi khiLoi', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    const mic = micGia(tiengCao(48_000));
    const moHinh = await layMoHinhNen(MO_HINH_NEN_AM);
    const goc = moHinh.execute.bind(moHinh);
    const giu: { tay?: { dung(): Promise<void> } } = {};
    let choDung: Promise<void> | undefined;
    vi.spyOn(moHinh, 'execute').mockImplementation((vao, ra) => {
      if (choDung === undefined && giu.tay !== undefined) {
        choDung = giu.tay.dung();
        giaiPhongMoHinhNghe(m);
      }
      return goc(vao, ra);
    });
    const khiLoi = vi.fn();
    const khiCoKetQua = vi.fn();
    giu.tay = await batDau(m, LUONG, { khiCoKetQua, khiLoi, moiTruong: mic.moiTruong, cho: mic.cho, bayGio: mic.bayGio });
    await choDen(() => choDung !== undefined);
    await choDung;
    expect(khiLoi).not.toHaveBeenCalled();
    expect(khiCoKetQua).not.toHaveBeenCalled();
    expect(mic.dong).toHaveBeenCalledTimes(1);
  }, 120_000);

  it('NFR-03: giải phóng mô hình lúc đang nghe thì vòng tự dừng, đóng micro và báo lỗi có mã', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    const mic = micGia(tiengCao(48_000));
    const loi: LoiHuanLuyenMay[] = [];
    let soKq = 0;
    let micDaDong = false;
    await batDau(m, LUONG, {
      khiCoKetQua: () => {
        if (++soKq === 2) giaiPhongMoHinhNghe(m);
      },
      khiLoi: (l) => {
        micDaDong = mic.dong.mock.calls.length > 0;
        loi.push(l);
      },
      moiTruong: mic.moiTruong,
      cho: mic.cho,
      bayGio: mic.bayGio,
    });
    await choDen(() => loi.length > 0);
    expect(loi[0]).toBeInstanceOf(LoiHuanLuyenMay);
    expect(micDaDong).toBe(true);
  }, 120_000);

  it('UC-N2: không mở được micro thì batDauNgheThu ném lỗi, không gọi khiLoi', async () => {
    const m = await hoc(duLieuBaLop(), 1);
    const mic = micGia(tiengCao(48_000), 4_000);
    const khiLoi = vi.fn();
    const loi = await batDau(m, LUONG, { khiCoKetQua: () => undefined, khiLoi, moiTruong: mic.moiTruong }).catch(
      (e: unknown) => e,
    );
    expect((loi as LoiHuanLuyenMay).ma).toBe('UC-N2');
    expect(khiLoi).not.toHaveBeenCalled();
    giaiPhongMoHinhNghe(m);
  }, 120_000);

  it('BA 6.4: nghe thử liên tục 10 phút (1.200 lượt) không làm tăng số tensor', async () => {
    const m = await hoc(duLieuBaLop(), 2);
    const chay = async (soLuot: number): Promise<void> => {
      const mic = micGia(tiengCao(16_000), 16_000);
      let soKq = 0;
      const tay = await batDau(m, LUONG, {
        khiCoKetQua: () => soKq++,
        moiTruong: mic.moiTruong,
        cho: mic.cho,
        bayGio: mic.bayGio,
      });
      await choDen(() => soKq >= soLuot);
      await tay.dung();
    };
    await chay(2);
    const truoc = thongTinBoNho().soTensor;
    await chay((10 * 60 * 1000) / CAU_HINH.nghe.buocNgheThuMs);
    expect(thongTinBoNho().soTensor).toBe(truoc);
    giaiPhongMoHinhNghe(m);
  }, 300_000);
});
