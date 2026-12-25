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
import { giaiPhongMoHinhNghe, huanLuyenNghe, type MoHinhNghe } from '../../../src/modules/nghe/nghe-thu.js';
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

afterEach(() => {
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
