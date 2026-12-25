import { readFileSync } from 'node:fs';
import * as tf from '@tensorflow/tfjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../src/chung/cau-hinh.js';
import type { TienTrien } from '../../src/chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../src/chung/loi.js';
import { backendDangDung, datLaiLopMl, thongTinBoNho } from '../../src/ml/backend.js';
import { MO_HINH_NEN_AM, rutDacTrungAm, SO_DAC_TRUNG_AM, tienXuLyAm } from '../../src/ml/dac-trung-am.js';
import { caiDatMoHinhNen, layMoHinhNen, napMoHinhNen } from '../../src/ml/mo-hinh-nen.js';
import { dangKyBackendGia, donBackendGia } from './backend-gia.js';

const THU_MUC = new URL('../../../public-models/', import.meta.url);
const GOC = '/mo-hinh-nen/';
const SO_DIEM = CAU_HINH.nghe.tanSoLayMau;

function taiTep(url: string): Promise<ArrayBuffer> {
  const b = readFileSync(new URL(url.slice(GOC.length), THU_MUC));
  return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

/** Mẫu 1 giây 16 kHz: hai sóng sin theo hạt giống, để mỗi mẫu khác nhau. */
function taoMau(hat: number): { diem: Float32Array } {
  const diem = new Float32Array(SO_DIEM);
  const f1 = 200 + hat * 97;
  const f2 = 1500 + hat * 331;
  for (let i = 0; i < SO_DIEM; i++) {
    diem[i] = 0.4 * Math.sin((2 * Math.PI * f1 * i) / SO_DIEM) + 0.2 * Math.sin((2 * Math.PI * f2 * i) / SO_DIEM);
  }
  return { diem };
}

/** Đặc trưng tính thẳng: YAMNet nhận cả mẫu, lấy trung bình nhúng 1.024 số qua các khung (P64). */
async function dacTrungThang(diem: Float32Array): Promise<Float32Array> {
  const moHinh = await layMoHinhNen(MO_HINH_NEN_AM);
  const ra = tf.tidy(() => (moHinh.execute(tf.tensor1d(diem)) as tf.Tensor[])[1]!.mean(0));
  try {
    return (await ra.data()) as Float32Array;
  } finally {
    ra.dispose();
  }
}

function lechLonNhat(a: Float32Array, b: Float32Array): number {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]! - b[i]!));
  return m;
}

type HamExecute = (this: tf.GraphModel, ...a: Parameters<tf.GraphModel['execute']>) => tf.Tensor | tf.Tensor[];
const executeGoc = Reflect.get(tf.GraphModel.prototype, 'execute') as HamExecute;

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

describe('rutDacTrungAm: YAMNet rút 1.024 số mỗi mẫu 1 giây (UC-N3, BR-N05, P64)', () => {
  it('P64: mỗi mẫu 1 giây 16 kHz ra đúng 1.024 số hữu hạn, mã mô hình nền yamnet-v1', async () => {
    expect(MO_HINH_NEN_AM).toBe('yamnet-v1');
    expect(SO_DAC_TRUNG_AM).toBe(1024);
    const [dt] = await rutDacTrungAm([taoMau(1)]);
    expect(dt).toBeInstanceOf(Float32Array);
    expect(dt!.length).toBe(1024);
    expect(dt!.every(Number.isFinite)).toBe(true);
    expect(dt!.some((x) => x !== 0)).toBe(true);
  }, 60_000);

  it('P64: đặc trưng là trung bình nhúng YAMNet qua các khung, khớp cách tính thẳng', async () => {
    const m = taoMau(2);
    const [dt] = await rutDacTrungAm([m]);
    expect(lechLonNhat(dt!, await dacTrungThang(m.diem))).toBeLessThan(1e-5);
  }, 60_000);

  it('quy tắc 4: một hàm tiền xử lý cho học và nghe thử: số lạ thành 0, chặn trong [-1, 1], không sửa mảng gốc', () => {
    const vao = new Float32Array(SO_DIEM);
    vao[0] = Number.NaN;
    vao[1] = Number.POSITIVE_INFINITY;
    vao[2] = 3;
    vao[3] = -2;
    vao[4] = 0.25;
    const ra = tienXuLyAm(vao);
    expect([...ra.subarray(0, 5)]).toEqual([0, 0, 1, -1, 0.25]);
    expect(ra).not.toBe(vao);
    expect(Number.isNaN(vao[0])).toBe(true);
    expect(vao[2]).toBe(3);
  });

  it('quy tắc 4: mẫu có số lạ vẫn ra đặc trưng hữu hạn như mẫu đã làm sạch', async () => {
    const sach = taoMau(3);
    const ban = { diem: sach.diem.slice() };
    ban.diem[100] = Number.NaN;
    const sachHon = { diem: sach.diem.slice() };
    sachHon.diem[100] = 0;
    const [a, b] = await rutDacTrungAm([ban, sachHon]);
    expect(a!.every(Number.isFinite)).toBe(true);
    expect(lechLonNhat(a!, b!)).toBe(0);
  }, 60_000);

  it('nhiều mẫu giữ đúng thứ tự, mỗi mẫu khớp cách tính thẳng', async () => {
    const mau = [taoMau(4), taoMau(5), taoMau(6)];
    const kq = await rutDacTrungAm(mau);
    for (const [i, m] of mau.entries()) expect(lechLonNhat(kq[i]!, await dacTrungThang(m.diem))).toBeLessThan(1e-5);
    expect(lechLonNhat(kq[0]!, kq[1]!)).toBeGreaterThan(1e-3);
  }, 60_000);

  it('quy tắc 4: mỗi mẫu chỉ chạy YAMNet một lần, lần sau lấy lại số đã lưu', async () => {
    const soLan = await demSoLanChay();
    const a = taoMau(1);
    const b = taoMau(2);
    await rutDacTrungAm([a]);
    expect(soLan()).toBe(1);
    const kq = await rutDacTrungAm([a, b, a]);
    expect(soLan()).toBe(2);
    expect(lechLonNhat(kq[0]!, kq[2]!)).toBe(0);
  }, 60_000);

  it('quy tắc 4: cùng một mẫu đưa hai lần trong một lượt chỉ chạy YAMNet một lần', async () => {
    const soLan = await demSoLanChay();
    const a = taoMau(1);
    const kq = await rutDacTrungAm([a, a]);
    expect(soLan()).toBe(1);
    expect(kq[0]).not.toBe(kq[1]);
  }, 60_000);

  it('quy tắc 4: sửa mảng trả về không làm hỏng số đã lưu', async () => {
    const a = taoMau(1);
    const [dau] = await rutDacTrungAm([a]);
    const banSao = dau!.slice();
    dau!.fill(0);
    const [lai] = await rutDacTrungAm([a]);
    expect(lechLonNhat(lai!, banSao)).toBe(0);
  }, 60_000);

  it('quy tắc 1.4: đặt lại lớp ML (Kết thúc) thì quên mọi đặc trưng đã lưu', async () => {
    const a = taoMau(1);
    await rutDacTrungAm([a]);
    datLaiLopMl();
    caiDatMoHinhNen({ duongDanGoc: GOC, taiTep, boDem: null });
    const soLan = await demSoLanChay();
    await rutDacTrungAm([a]);
    expect(soLan()).toBe(1);
  }, 60_000);

  it('không có mẫu thì trả mảng rỗng, không nạp YAMNet', async () => {
    const taiGia = vi.fn(taiTep);
    caiDatMoHinhNen({ duongDanGoc: GOC, taiTep: taiGia, boDem: null });
    expect(await rutDacTrungAm([])).toEqual([]);
    expect(taiGia).not.toHaveBeenCalled();
  });

  it('BR-N04, BR-N05: mẫu không đúng 1 giây 16 kHz (Float32Array 16.000 số) báo lỗi kèm số thứ tự, không chạy gì', async () => {
    const taiGia = vi.fn(taiTep);
    caiDatMoHinhNen({ duongDanGoc: GOC, taiTep: taiGia, boDem: null });
    for (const sai of [new Float32Array(15_999), new Float32Array(16_001), new Float64Array(SO_DIEM)]) {
      const loi = await rutDacTrungAm([taoMau(1), { diem: sai as Float32Array }]).catch((e: unknown) => e);
      expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
      expect((loi as LoiHuanLuyenMay).ma).toBe('BR-N04');
      expect((loi as LoiHuanLuyenMay).thongBao).toBe('Mẫu thứ 2 không dài đúng 1 giây.');
      expect((loi as LoiHuanLuyenMay).viTri).toEqual({ mau: 1 });
    }
    expect(taiGia).not.toHaveBeenCalled();
  });

  it('NFR-04: báo tiến độ theo số mẫu xong (mẫu đã rút tính sẵn), nhả luồng sau mỗi lô', async () => {
    const a = taoMau(1);
    await rutDacTrungAm([a]);
    const tienTrien: TienTrien[] = [];
    const nhuong = vi.fn(() => Promise.resolve());
    await rutDacTrungAm([a, taoMau(2), taoMau(3)], { khiTienTrien: (p) => tienTrien.push(p), nhuongLuot: nhuong });
    const lo = CAU_HINH.nghe.loRutDacTrung;
    expect(lo).toBe(1);
    expect(tienTrien.map((p) => [p.buoc, p.tongBuoc])).toEqual([
      [2, 3],
      [3, 3],
    ]);
    expect(tienTrien[0]!.moTa).toBe('Đang rút đặc trưng âm thanh');
    expect(nhuong).toHaveBeenCalledTimes(2);
  }, 60_000);

  it('NFR-04: bấm Dừng giữa chừng báo DA-DUNG, không chạy mẫu sau, không lưu kết quả dở', async () => {
    const soLan = await demSoLanChay();
    const dung = new AbortController();
    const mau = [taoMau(1), taoMau(2), taoMau(3)];
    const loi = await rutDacTrungAm(mau, {
      tinHieuDung: dung.signal,
      khiTienTrien: () => dung.abort(),
    }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    expect(soLan()).toBe(1);
    await rutDacTrungAm([mau[0]!]);
    expect(soLan()).toBe(2);
  }, 60_000);

  it('NFR-04: đã bấm Dừng từ trước thì báo DA-DUNG, kể cả khi mọi mẫu đã rút rồi', async () => {
    const a = taoMau(1);
    await rutDacTrungAm([a]);
    const dung = new AbortController();
    dung.abort();
    const loi = await rutDacTrungAm([a], { tinHieuDung: dung.signal }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
  }, 60_000);

  it('quy tắc 6: Kết thúc (đặt lại lớp ML) giữa chừng báo DA-DUNG, không chạy mẫu sau, không nhớ đặc trưng', async () => {
    const mau = [taoMau(1), taoMau(2)];
    const soLanTruoc = await demSoLanChay();
    let lan = 0;
    const loi = await rutDacTrungAm(mau, {
      khiTienTrien: () => {
        if (lan++ === 0) datLaiLopMl();
      },
    }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    expect(soLanTruoc()).toBe(1);
    caiDatMoHinhNen({ duongDanGoc: GOC, taiTep, boDem: null });
    const soLan = await demSoLanChay();
    await rutDacTrungAm([mau[0]!]);
    expect(soLan()).toBe(1);
  }, 60_000);

  it('quy tắc 1.4: Kết thúc lúc mẫu cuối vừa xong thì không nhớ đặc trưng', async () => {
    const a = taoMau(1);
    const loi = await rutDacTrungAm([a], { khiTienTrien: () => datLaiLopMl() }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    caiDatMoHinhNen({ duongDanGoc: GOC, taiTep, boDem: null });
    const soLan = await demSoLanChay();
    await rutDacTrungAm([a]);
    expect(soLan()).toBe(1);
  }, 60_000);

  it('quy tắc 4: chạy nhiều lần không làm tăng số tensor', async () => {
    await rutDacTrungAm([taoMau(0)]);
    const truoc = thongTinBoNho().soTensor;
    // Mẫu mới mỗi lần nên YAMNet chạy thật. Không đặt lại lớp ML ở đây: đặt lại xóa mọi tensor, che mất chỗ rò.
    for (let lan = 1; lan <= 5; lan++) await rutDacTrungAm([taoMau(lan), taoMau(lan + 10), taoMau(lan + 20)]);
    expect(thongTinBoNho().soTensor).toBe(truoc);
  }, 120_000);

  it('UC-N3: chạy được trên cả 3 backend: WebGPU, WebGL (giả bằng kernel CPU trong Node) và WASM cho cùng số', async () => {
    const a = taoMau(9);
    const [wasm] = await rutDacTrungAm([a]);
    expect(backendDangDung()).toBe('wasm');
    for (const ten of ['webgpu', 'webgl'] as const) {
      datLaiLopMl();
      donBackendGia();
      caiDatMoHinhNen({ duongDanGoc: GOC, taiTep, boDem: null });
      dangKyBackendGia(ten, 'dung');
      const [gpu] = await rutDacTrungAm([a]);
      expect(backendDangDung()).toBe(ten);
      expect(lechLonNhat(gpu!, wasm!)).toBeLessThan(1e-3);
    }
  }, 180_000);

  it('NFR-02, BA 4b: backend hỏng giữa chừng thì chuyển backend và rút lại từ đầu, kết quả đúng', async () => {
    dangKyBackendGia('webgpu', 'dung');
    await napMoHinhNen(MO_HINH_NEN_AM);
    expect(tf.getBackend()).toBe('webgpu');
    vi.spyOn(tf.GraphModel.prototype, 'execute').mockImplementation(function (this: tf.GraphModel, vao, ra) {
      if (tf.getBackend() === 'webgpu') throw new Error('giả: mất GPU');
      return executeGoc.call(this, vao, ra);
    });
    const khiChuyen = vi.fn();
    const a = taoMau(7);
    const [dt] = await rutDacTrungAm([a], { khiChuyenBackend: khiChuyen });
    expect(khiChuyen).toHaveBeenCalledWith('webgpu', 'wasm');
    vi.restoreAllMocks();
    expect(lechLonNhat(dt!, await dacTrungThang(a.diem))).toBeLessThan(1e-5);
  }, 180_000);

  it('NFR-02: YAMNet ra số không hữu hạn thì coi là backend hỏng, không trả số sai', async () => {
    await napMoHinhNen(MO_HINH_NEN_AM);
    vi.spyOn(tf.GraphModel.prototype, 'execute').mockImplementation(() => [
      tf.zeros([2, 521]),
      tf.fill([2, 1024], Number.NaN),
      tf.zeros([144, 64]),
    ]);
    const loi = await rutDacTrungAm([taoMau(8)]).catch((e: unknown) => e);
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
    expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-02');
  }, 60_000);

  it('NFR-02: YAMNet ra sai kích thước thì coi là backend hỏng, không rò tensor', async () => {
    for (const sai of [
      () => [tf.zeros([2, 521]), tf.zeros([2, 1000]), tf.zeros([144, 64])],
      () => [tf.zeros([2, 521]), tf.zeros([0, 1024]), tf.zeros([144, 64])],
      () => [tf.zeros([2, 521]), tf.zeros([1024]), tf.zeros([144, 64])],
      () => [tf.zeros([2, 521]), tf.zeros([2, 1024, 1]), tf.zeros([144, 64])],
      () => [tf.zeros([2, 521])],
      () => tf.zeros([2, 1024]),
    ]) {
      // Backend bị đánh dấu hỏng sau mỗi lần: đặt lại để lần sau thử lại từ WASM.
      datLaiLopMl();
      caiDatMoHinhNen({ duongDanGoc: GOC, taiTep, boDem: null });
      await napMoHinhNen(MO_HINH_NEN_AM);
      // Backend hỏng thì mô hình bị dọn cả, nên không đếm tổng số tensor được: kiểm từng tensor YAMNet giả trả ra.
      const daTao: tf.Tensor[] = [];
      const gia = vi.spyOn(tf.GraphModel.prototype, 'execute').mockImplementation(() => {
        const ra = sai();
        daTao.push(...(Array.isArray(ra) ? ra : [ra]));
        return ra;
      });
      const loi = await rutDacTrungAm([taoMau(8)]).catch((e: unknown) => e);
      expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-02');
      expect(daTao.length).toBeGreaterThan(0);
      expect(daTao.every((t) => t.isDisposed)).toBe(true);
      gia.mockRestore();
    }
  }, 120_000);

  it('NFR-02: hàm báo tiến độ của giao diện ném lỗi không làm hỏng backend, vẫn ra kết quả', async () => {
    const kq = await rutDacTrungAm([taoMau(1)], {
      khiTienTrien: () => {
        throw new TypeError('giao diện thiếu phần tử');
      },
    });
    expect(kq[0]!.length).toBe(SO_DAC_TRUNG_AM);
    expect(backendDangDung()).toBe('wasm');
  }, 60_000);

  it('NFR-02: hàm nhả luồng ném lỗi thì báo NOI-BO, không làm hỏng backend', async () => {
    const loi = await rutDacTrungAm([taoMau(1)], { nhuongLuot: () => Promise.reject(new TypeError('lỗi lạ')) }).catch(
      (e: unknown) => e,
    );
    expect((loi as LoiHuanLuyenMay).ma).toBe('NOI-BO');
    expect(backendDangDung()).toBe('wasm');
  }, 60_000);
});
