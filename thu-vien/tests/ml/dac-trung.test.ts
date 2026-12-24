import { readFileSync } from 'node:fs';
import * as tf from '@tensorflow/tfjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../src/chung/cau-hinh.js';
import type { TienTrien } from '../../src/chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../src/chung/loi.js';
import { backendDangDung, datLaiLopMl, thongTinBoNho } from '../../src/ml/backend.js';
import { MO_HINH_NEN_ANH, rutDacTrungAnh, SO_DAC_TRUNG_ANH } from '../../src/ml/dac-trung.js';
import { caiDatMoHinhNen, layMoHinhNen, napMoHinhNen } from '../../src/ml/mo-hinh-nen.js';
import { dangKyBackendGia, donBackendGia } from './backend-gia.js';

const THU_MUC = new URL('../../../public-models/', import.meta.url);
const GOC = '/mo-hinh-nen/';
const CANH = CAU_HINH.nhin.canhAnh;
const SO_DIEM = CANH * CANH * 3;

function taiTep(url: string): Promise<ArrayBuffer> {
  const b = readFileSync(new URL(url.slice(GOC.length), THU_MUC));
  return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

/** Ảnh 224×224 RGB có hoa văn theo hạt giống, để mỗi ảnh khác nhau. */
function taoAnh(hat: number): { canh: number; diem: Uint8Array } {
  const diem = new Uint8Array(SO_DIEM);
  for (let i = 0; i < SO_DIEM; i++) diem[i] = (i * (hat + 3) + hat * 37 + ((i / 3) | 0) % (hat + 5)) % 256;
  return { canh: CANH, diem };
}

/** Đặc trưng tính thẳng bằng MobileNet, điểm ảnh chia 255 (P36): để so với hàm của thư viện. */
async function dacTrungThang(diem: Uint8Array): Promise<Float32Array> {
  const moHinh = await layMoHinhNen(MO_HINH_NEN_ANH);
  const ra = tf.tidy(() => {
    const vao = tf.tensor4d(Float32Array.from(diem, (v) => v / 255), [1, CANH, CANH, 3]);
    return moHinh.predict(vao) as tf.Tensor;
  });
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

/** Đếm số ảnh MobileNet đã chạy (cộng cỡ lô của mọi lần predict). */
async function demSoAnhChay(): Promise<{ soAnh: () => number }> {
  const moHinh = await layMoHinhNen(MO_HINH_NEN_ANH);
  const goc = moHinh.predict.bind(moHinh);
  let soAnh = 0;
  vi.spyOn(moHinh, 'predict').mockImplementation((vao, cauHinh) => {
    soAnh += (vao as tf.Tensor).shape[0] ?? 0;
    return goc(vao, cauHinh);
  });
  return { soAnh: () => soAnh };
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

describe('rutDacTrungAnh: MobileNet rút 1.280 số mỗi ảnh, dùng chung Nhìn và Chia nhóm (P18, P53)', () => {
  it('P18: mỗi ảnh 224×224 ra đúng 1.280 số hữu hạn, mã mô hình nền mobilenet-v2-1.0-224', async () => {
    expect(MO_HINH_NEN_ANH).toBe('mobilenet-v2-1.0-224');
    expect(SO_DAC_TRUNG_ANH).toBe(1280);
    const [dt] = await rutDacTrungAnh([taoAnh(1)]);
    expect(dt).toBeInstanceOf(Float32Array);
    expect(dt!.length).toBe(1280);
    expect(dt!.every(Number.isFinite)).toBe(true);
  }, 60_000);

  it('BR-H03, P36: điểm ảnh 0–255 đổi về 0–1 trước khi vào MobileNet, khớp cách tính thẳng', async () => {
    const anh = taoAnh(2);
    const [dt] = await rutDacTrungAnh([anh]);
    expect(lechLonNhat(dt!, await dacTrungThang(anh.diem))).toBeLessThan(1e-4);
  }, 60_000);

  it('P53: chia lô không đổi kết quả, giữ đúng thứ tự ảnh', async () => {
    const anh = [1, 2, 3, 4, 5, 6].map(taoAnh);
    const caLo = await rutDacTrungAnh(anh);
    expect(caLo).toHaveLength(6);
    for (const [i, a] of anh.entries()) {
      expect(lechLonNhat(caLo[i]!, await dacTrungThang(a.diem)), `ảnh ${i}`).toBeLessThan(1e-4);
    }
    expect(lechLonNhat(caLo[0]!, caLo[1]!)).toBeGreaterThan(1e-3);
  }, 120_000);

  it('quy tắc 4: mỗi ảnh chỉ rút đặc trưng một lần, lần sau lấy lại số đã lưu', async () => {
    const anh = [taoAnh(1), taoAnh(2)];
    const lan1 = await rutDacTrungAnh(anh);
    const dem = await demSoAnhChay();
    const lan2 = await rutDacTrungAnh(anh);
    expect(dem.soAnh()).toBe(0);
    expect(lan2).toEqual(lan1);
    // Thêm ảnh mới: chỉ chạy ảnh mới.
    const lan3 = await rutDacTrungAnh([anh[0]!, taoAnh(3), anh[1]!]);
    expect(dem.soAnh()).toBe(1);
    expect(lan3[0]).toEqual(lan1[0]);
    expect(lan3[2]).toEqual(lan1[1]);
  }, 60_000);

  it('quy tắc 4: sửa mảng trả về không làm hỏng số đã lưu', async () => {
    const anh = taoAnh(4);
    const [dt] = await rutDacTrungAnh([anh]);
    const banSao = dt!.slice();
    dt!.fill(0);
    const [lai] = await rutDacTrungAnh([anh]);
    expect(lai).toEqual(banSao);
  }, 60_000);

  it('quy tắc 1.4: đặt lại lớp ML (Kết thúc) thì quên mọi đặc trưng đã lưu', async () => {
    const anh = taoAnh(5);
    await rutDacTrungAnh([anh]);
    datLaiLopMl();
    const dem = await demSoAnhChay();
    await rutDacTrungAnh([anh]);
    expect(dem.soAnh()).toBe(1);
  }, 60_000);

  it('không có ảnh thì trả mảng rỗng, không nạp MobileNet', async () => {
    const taiGia = vi.fn(taiTep);
    caiDatMoHinhNen({ duongDanGoc: GOC, taiTep: taiGia, boDem: null });
    expect(await rutDacTrungAnh([])).toEqual([]);
    expect(taiGia).not.toHaveBeenCalled();
  });

  it('BR-H03: ảnh chưa cắt về 224×224 báo lỗi kèm số thứ tự, không chạy gì', async () => {
    const taiGia = vi.fn(taiTep);
    caiDatMoHinhNen({ duongDanGoc: GOC, taiTep: taiGia, boDem: null });
    const loi = await rutDacTrungAnh([taoAnh(1), { canh: 100, diem: new Uint8Array(100 * 100 * 3) }]).catch((e: unknown) => e);
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
    expect((loi as LoiHuanLuyenMay).ma).toBe('BR-H03');
    expect((loi as LoiHuanLuyenMay).viTri).toEqual({ mau: 1 });
    expect(taiGia).not.toHaveBeenCalled();
  });

  it('NFR-04: báo tiến độ theo số ảnh xong, nhả luồng giữa các lô', async () => {
    const tienTrien: number[] = [];
    const nhuongLuot = vi.fn(() => Promise.resolve());
    await rutDacTrungAnh([1, 2, 3, 4, 5, 6].map(taoAnh), {
      khiTienTrien: (p: TienTrien) => {
        expect(p.tongBuoc).toBe(6);
        tienTrien.push(p.buoc);
      },
      nhuongLuot,
    });
    expect(tienTrien).toEqual([4, 6]);
    expect(nhuongLuot).toHaveBeenCalledTimes(2);
  }, 60_000);

  it('NFR-04: bấm Dừng giữa chừng báo DA-DUNG, không lưu kết quả dở', async () => {
    const anh = [1, 2, 3, 4, 5, 6].map(taoAnh);
    const dung = new AbortController();
    const dem = await demSoAnhChay();
    const loi = await rutDacTrungAnh(anh, {
      tinHieuDung: dung.signal,
      khiTienTrien: () => dung.abort(),
    }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    // Dừng ngay sau lô đầu, không chạy lô sau.
    expect(dem.soAnh()).toBe(4);
    await rutDacTrungAnh(anh);
    expect(dem.soAnh()).toBe(4 + 6);
  }, 60_000);

  it('quy tắc 6: Kết thúc (đặt lại lớp ML) giữa chừng báo DA-DUNG, không chạy lô sau', async () => {
    const dem = await demSoAnhChay();
    const loi = await rutDacTrungAnh([1, 2, 3, 4, 5, 6].map(taoAnh), {
      khiTienTrien: () => datLaiLopMl(),
    }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    expect(dem.soAnh()).toBe(4);
  }, 60_000);

  it('quy tắc 1.4: Kết thúc lúc lô cuối vừa xong thì không nhớ đặc trưng của ảnh học sinh', async () => {
    const anh = [taoAnh(1), taoAnh(2)];
    const loi = await rutDacTrungAnh(anh, { khiTienTrien: () => datLaiLopMl() }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    const dem = await demSoAnhChay();
    await rutDacTrungAnh(anh);
    expect(dem.soAnh()).toBe(2);
  }, 60_000);

  it('quy tắc 4: chạy nhiều lần không làm tăng số tensor', async () => {
    await rutDacTrungAnh([taoAnh(1)]);
    const truoc = thongTinBoNho().soTensor;
    // Mỗi lần ảnh mới (mảng mới) nên lần nào cũng chạy MobileNet thật. Không đặt lại lớp ML ở đây:
    // đặt lại xóa mọi tensor, sẽ che mất chỗ rò.
    for (let lan = 0; lan < 5; lan++) {
      await rutDacTrungAnh([taoAnh(lan), taoAnh(lan + 10), taoAnh(lan + 20), taoAnh(lan + 30), taoAnh(lan + 40)]);
    }
    expect(thongTinBoNho().soTensor).toBe(truoc);
  }, 120_000);

  it('NFR-02, BA 4b: backend hỏng giữa chừng thì chuyển backend và rút lại từ đầu, kết quả đúng', async () => {
    dangKyBackendGia('webgpu', 'dung');
    await napMoHinhNen(MO_HINH_NEN_ANH);
    expect(tf.getBackend()).toBe('webgpu');
    // Lấy hàm gốc qua Reflect để gọi lại với đúng `this` của từng mô hình.
    const nguyenBan = Reflect.get(tf.GraphModel.prototype, 'predict') as (
      this: tf.GraphModel,
      ...a: Parameters<tf.GraphModel['predict']>
    ) => tf.Tensor;
    vi.spyOn(tf.GraphModel.prototype, 'predict').mockImplementation(function (this: tf.GraphModel, vao, cauHinh) {
      if (tf.getBackend() === 'webgpu') throw new Error('giả: mất GPU');
      return nguyenBan.call(this, vao, cauHinh);
    });
    const khiChuyen = vi.fn();
    const anh = taoAnh(7);
    const [dt] = await rutDacTrungAnh([anh], { khiChuyenBackend: khiChuyen });
    expect(khiChuyen).toHaveBeenCalledWith('webgpu', 'wasm');
    vi.restoreAllMocks();
    expect(lechLonNhat(dt!, await dacTrungThang(anh.diem))).toBeLessThan(1e-4);
  }, 180_000);

  it('NFR-02: MobileNet ra số không hữu hạn thì coi là backend hỏng, không trả số sai', async () => {
    await napMoHinhNen(MO_HINH_NEN_ANH);
    vi.spyOn(tf.GraphModel.prototype, 'predict').mockImplementation(() => tf.fill([1, 1280], Number.NaN));
    const loi = await rutDacTrungAnh([taoAnh(8)]).catch((e: unknown) => e);
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
    expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-02');
  }, 60_000);

  it('NFR-02: MobileNet ra sai kích thước thì coi là backend hỏng, không trả số sai', async () => {
    await napMoHinhNen(MO_HINH_NEN_ANH);
    vi.spyOn(tf.GraphModel.prototype, 'predict').mockImplementation(() => tf.zeros([1, 1000]));
    const loi = await rutDacTrungAnh([taoAnh(8)]).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-02');
  }, 60_000);

  it('NFR-02: hàm báo tiến độ của giao diện ném lỗi không làm hỏng backend, vẫn ra kết quả', async () => {
    const kq = await rutDacTrungAnh([taoAnh(1)], {
      khiTienTrien: () => {
        throw new TypeError('giao diện thiếu phần tử');
      },
    });
    expect(kq[0]!.length).toBe(SO_DAC_TRUNG_ANH);
    expect(backendDangDung()).toBe('wasm');
  }, 60_000);

  it('NFR-02: hàm nhả luồng ném lỗi thì báo NOI-BO, không làm hỏng backend', async () => {
    const loi = await rutDacTrungAnh([taoAnh(1)], { nhuongLuot: () => Promise.reject(new TypeError('lỗi lạ')) }).catch(
      (e: unknown) => e,
    );
    expect((loi as LoiHuanLuyenMay).ma).toBe('NOI-BO');
    expect(backendDangDung()).toBe('wasm');
  }, 60_000);

  it('quy tắc 4: cùng một ảnh đưa hai lần trong một lượt chỉ chạy MobileNet một lần', async () => {
    const dem = await demSoAnhChay();
    const a = taoAnh(9);
    const [x, y] = await rutDacTrungAnh([a, a]);
    expect(dem.soAnh()).toBe(1);
    expect(x).toEqual(y);
  }, 60_000);

  it('NFR-04: bấm Dừng ở lô cuối (một ảnh) vẫn báo DA-DUNG, không nhớ kết quả', async () => {
    const dung = new AbortController();
    const a = taoAnh(10);
    const loi = await rutDacTrungAnh([a], { tinHieuDung: dung.signal, khiTienTrien: () => dung.abort() }).catch(
      (e: unknown) => e,
    );
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    const dem = await demSoAnhChay();
    await rutDacTrungAnh([a]);
    expect(dem.soAnh()).toBe(1);
  }, 60_000);

  it('NFR-04: đã bấm Dừng từ trước thì báo DA-DUNG, kể cả khi mọi ảnh đã rút rồi', async () => {
    const a = taoAnh(11);
    await rutDacTrungAnh([a]);
    const dung = new AbortController();
    dung.abort();
    const loi = await rutDacTrungAnh([a], { tinHieuDung: dung.signal }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
  }, 60_000);
});
