import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import * as tf from '@tensorflow/tfjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TienTrien } from '../../src/chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../src/chung/loi.js';
import { backendDangDung, chayCoDuPhong, datLaiLopMl, khoiDongBackend, thongTinBoNho } from '../../src/ml/backend.js';
import {
  CAC_MO_HINH_NEN,
  caiDatMoHinhNen,
  layMoHinhNen,
  napMoHinhNen,
  type BoDemMoHinh,
  type MaMoHinhNen,
} from '../../src/ml/mo-hinh-nen.js';
import { dangKyBackendGia, donBackendGia } from './backend-gia.js';

const THU_MUC = new URL('../../../public-models/', import.meta.url);
const GOC = '/mo-hinh-nen/';

/** Server giả: đọc file trong public-models/, đếm số lần tải từng file. */
function serverGia() {
  const daTai: string[] = [];
  const taiTep = vi.fn((url: string): Promise<ArrayBuffer> => {
    daTai.push(url);
    if (!url.startsWith(GOC)) return Promise.reject(new Error(`giả: 404 ${url}`));
    const b = readFileSync(new URL(url.slice(GOC.length), THU_MUC));
    return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  });
  return { taiTep, daTai };
}

/** Bộ đệm giả trong bộ nhớ, như Cache Storage. */
function boDemGia(): BoDemMoHinh & { kho: Map<string, ArrayBuffer> } {
  const kho = new Map<string, ArrayBuffer>();
  return {
    kho,
    lay: (url) => Promise.resolve(kho.get(url)?.slice(0)),
    luu: (url, du) => {
      kho.set(url, du.slice(0));
      return Promise.resolve();
    },
    xoa: (url) => {
      kho.delete(url);
      return Promise.resolve();
    },
  };
}

let server: ReturnType<typeof serverGia>;
let boDem: ReturnType<typeof boDemGia>;

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  datLaiLopMl();
  server = serverGia();
  boDem = boDemGia();
  caiDatMoHinhNen({ duongDanGoc: GOC, taiTep: server.taiTep, boDem });
});

afterEach(() => {
  datLaiLopMl();
  donBackendGia();
  caiDatMoHinhNen({});
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('NFR-11: mô hình nền lấy từ server mình, đúng từng byte', () => {
  it.each(Object.keys(CAC_MO_HINH_NEN) as MaMoHinhNen[])(
    'NFR-11: danh sách file và mã SHA-256 của %s khớp file trong public-models/',
    (ma) => {
      const moTa = CAC_MO_HINH_NEN[ma];
      expect(moTa.tep[0]?.ten).toBe('model.json');
      for (const tep of moTa.tep) {
        const duongDan = new URL(`${moTa.thuMuc}/${tep.ten}`, THU_MUC);
        expect(statSync(duongDan).size, tep.ten).toBe(tep.soByte);
        expect(createHash('sha256').update(readFileSync(duongDan)).digest('hex'), tep.ten).toBe(tep.sha256);
      }
      const json = JSON.parse(readFileSync(new URL(`${moTa.thuMuc}/model.json`, THU_MUC), 'utf8')) as {
        weightsManifest: { paths: string[] }[];
      };
      expect(json.weightsManifest.flatMap((g) => g.paths).sort()).toEqual(
        moTa.tep.slice(1).map((t) => t.ten).sort(),
      );
    },
  );

  it('NFR-11: bảng mã băm không sửa được lúc chạy, kể cả từng file', () => {
    const tep = CAC_MO_HINH_NEN['yamnet-v1'].tep[1] as { sha256: string };
    expect(() => {
      tep.sha256 = 'gia';
    }).toThrow(TypeError);
    expect(Object.isFrozen(CAC_MO_HINH_NEN['yamnet-v1'].tep)).toBe(true);
  });

  it('NFR-11, P18: MobileNet v2 nạp được, ảnh 224×224 ra 1.280 số', async () => {
    const tt = await napMoHinhNen('mobilenet-v2-1.0-224');
    expect(tt).toMatchObject({ ma: 'mobilenet-v2-1.0-224', tuBoDem: false, backend: 'wasm' });
    expect(tt.soByte).toBe(CAC_MO_HINH_NEN['mobilenet-v2-1.0-224'].tep.reduce((n, t) => n + t.soByte, 0));
    const moHinh = await layMoHinhNen('mobilenet-v2-1.0-224');
    const ra = tf.tidy(() => moHinh.predict(tf.zeros([2, 224, 224, 3])) as tf.Tensor);
    expect(ra.shape).toEqual([2, 1280]);
    ra.dispose();
    expect(server.daTai.every((u) => u.startsWith(`${GOC}mobilenet-v2-1.0-224/`))).toBe(true);
  });

  it('NFR-11, BA 6: YAMNet nạp được, 1 giây âm thanh 16 kHz ra đặc trưng 1.024 số', async () => {
    await napMoHinhNen('yamnet-v1');
    const moHinh = await layMoHinhNen('yamnet-v1');
    const dacTrung = tf.tidy(() => (moHinh.execute(tf.zeros([16_000])) as tf.Tensor[])[1] as tf.Tensor);
    expect(dacTrung.shape[1]).toBe(1024);
    dacTrung.dispose();
  });

  it('NFR-11: đường dẫn gốc ở trang ngoài thì từ chối, không tải gì', async () => {
    caiDatMoHinhNen({ duongDanGoc: 'https://cdn.jsdelivr.net/models/', taiTep: server.taiTep, boDem });
    const loi = await napMoHinhNen('yamnet-v1').catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-11');
    expect(server.taiTep).not.toHaveBeenCalled();
  });

  it('NFR-11: server trả file sai (bị sửa hay tải dở) thì báo lỗi, không lưu đệm, không tạo mô hình', async () => {
    caiDatMoHinhNen({
      duongDanGoc: GOC,
      boDem,
      taiTep: async (url) => {
        const du = new Uint8Array(await server.taiTep(url));
        if (url.endsWith('shard2of3.bin')) du[100] = (du[100] ?? 0) ^ 0xff;
        return du.buffer;
      },
    });
    const loi = await napMoHinhNen('mobilenet-v2-1.0-224').catch((e: unknown) => e);
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
    expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-11');
    expect((loi as LoiHuanLuyenMay).thongBao).toMatch(/hỏng/);
    expect([...boDem.kho.keys()].some((k) => k.endsWith('shard2of3.bin'))).toBe(false);
    expect(thongTinBoNho().soTensor).toBe(0);
  });

  it('NFR-11: mất mạng hay server báo lỗi thì báo bằng tiếng Việt, gọi lại sau thì thử lại', async () => {
    caiDatMoHinhNen({ duongDanGoc: GOC, boDem, taiTep: () => Promise.reject(new TypeError('Failed to fetch')) });
    const loi = await napMoHinhNen('yamnet-v1').catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-11');
    expect((loi as LoiHuanLuyenMay).thongBao).toMatch(/mạng/);
    caiDatMoHinhNen({ duongDanGoc: GOC, boDem, taiTep: server.taiTep });
    await expect(napMoHinhNen('yamnet-v1')).resolves.toMatchObject({ ma: 'yamnet-v1' });
  });
});

describe('NFR-11: lưu đệm trên máy học sinh', () => {
  it('NFR-11: lần sau (kể cả sau khi đặt lại lớp ML) lấy từ bộ đệm, không tải lại qua mạng', async () => {
    await napMoHinhNen('mobilenet-v2-1.0-224');
    const soLanTai = server.taiTep.mock.calls.length;
    expect(soLanTai).toBe(CAC_MO_HINH_NEN['mobilenet-v2-1.0-224'].tep.length);
    datLaiLopMl();
    const tt = await napMoHinhNen('mobilenet-v2-1.0-224');
    expect(tt.tuBoDem).toBe(true);
    expect(server.taiTep.mock.calls.length).toBe(soLanTai);
  });

  it('NFR-11: bản trong bộ đệm bị hỏng thì bỏ, tải lại đúng file đó và ghi đè', async () => {
    await napMoHinhNen('mobilenet-v2-1.0-224');
    const khoa = [...boDem.kho.keys()].find((k) => k.endsWith('shard1of3.bin')) ?? '';
    const hong = new Uint8Array(boDem.kho.get(khoa)?.slice(0) ?? new ArrayBuffer(0));
    hong[5] = (hong[5] ?? 0) ^ 0xff; // đủ số byte, chỉ sai mã băm
    boDem.kho.set(khoa, hong.buffer);
    datLaiLopMl();
    server.daTai.length = 0;
    const tt = await napMoHinhNen('mobilenet-v2-1.0-224');
    expect(tt.tuBoDem).toBe(false);
    expect(server.daTai).toEqual([khoa]);
    expect(boDem.kho.get(khoa)?.byteLength).toBe(4_194_304);
  });

  it('NFR-11: bộ đệm không dùng được (ẩn danh, đầy) thì vẫn nạp được qua mạng', async () => {
    const hong = new Error('giả: QuotaExceededError');
    caiDatMoHinhNen({
      duongDanGoc: GOC,
      taiTep: server.taiTep,
      boDem: { lay: () => Promise.reject(hong), luu: () => Promise.reject(hong), xoa: () => Promise.reject(hong) },
    });
    await expect(napMoHinhNen('yamnet-v1')).resolves.toMatchObject({ tuBoDem: false });
  });

  it('NFR-11: không có bộ đệm (boDem: null) thì vẫn nạp được', async () => {
    caiDatMoHinhNen({ duongDanGoc: GOC, taiTep: server.taiTep, boDem: null });
    await expect(napMoHinhNen('yamnet-v1')).resolves.toMatchObject({ tuBoDem: false });
  });
});

describe('NFR-04: tiến độ, dừng, gọi nhiều lần', () => {
  it('NFR-04: báo tiến độ theo từng file, kết thúc bằng đủ số file và đủ số byte', async () => {
    const tienTrien: TienTrien[] = [];
    await napMoHinhNen('mobilenet-v2-1.0-224', { khiCoTienTrien: (p) => tienTrien.push(p) });
    // Mỗi file một bước, thêm một bước cuối cho việc tạo và chạy thử mô hình.
    const tong = CAC_MO_HINH_NEN['mobilenet-v2-1.0-224'].tep.length + 1;
    expect(tienTrien.length).toBeGreaterThanOrEqual(tong);
    expect(tienTrien.some((p) => p.buoc === tong - 1 && /chuẩn bị|chạy thử/.test(p.moTa))).toBe(true);
    expect(tienTrien.filter((p) => p.buoc === tong)).toHaveLength(1);
    expect(tienTrien.map((p) => p.buoc)).toEqual([...tienTrien.map((p) => p.buoc)].sort((a, b) => a - b));
    const cuoi = tienTrien.at(-1);
    expect(cuoi?.buoc).toBe(tong);
    expect(cuoi?.tongBuoc).toBe(tong);
    expect(cuoi?.soLieu?.['daCoByte']).toBe(cuoi?.soLieu?.['tongByte']);
    expect(cuoi?.moTa).toMatch(/sẵn sàng/);
  });

  it('NFR-02: gọi cùng lúc nhiều lần chỉ tải và tạo mô hình một lần', async () => {
    const [a, b] = await Promise.all([napMoHinhNen('yamnet-v1'), napMoHinhNen('yamnet-v1')]);
    expect(a.ma).toBe(b.ma);
    expect(server.taiTep.mock.calls.length).toBe(CAC_MO_HINH_NEN['yamnet-v1'].tep.length);
    expect(await layMoHinhNen('yamnet-v1')).toBe(await layMoHinhNen('yamnet-v1'));
  });

  it('DA-DUNG: bấm Dừng giữa lúc đang tải thì thôi chờ ngay; việc tải chạy nốt nên lần sau không tải lại', async () => {
    const dieuKhien = new AbortController();
    const dangNap = napMoHinhNen('mobilenet-v2-1.0-224', {
      tinHieuDung: dieuKhien.signal,
      khiCoTienTrien: (p) => p.buoc === 2 && dieuKhien.abort(),
    });
    await expect(dangNap).rejects.toMatchObject({ ma: 'DA-DUNG' });
    expect(server.taiTep.mock.calls.length).toBeLessThan(CAC_MO_HINH_NEN['mobilenet-v2-1.0-224'].tep.length);
    await expect(napMoHinhNen('mobilenet-v2-1.0-224')).resolves.toMatchObject({ ma: 'mobilenet-v2-1.0-224' });
    expect(server.taiTep.mock.calls.length).toBe(CAC_MO_HINH_NEN['mobilenet-v2-1.0-224'].tep.length);
  });

  it('DA-DUNG: đã bấm Dừng từ trước thì không tải gì', async () => {
    const dieuKhien = new AbortController();
    dieuKhien.abort();
    await expect(napMoHinhNen('yamnet-v1', { tinHieuDung: dieuKhien.signal })).rejects.toMatchObject({ ma: 'DA-DUNG' });
    expect(server.taiTep).not.toHaveBeenCalled();
  });
});

describe('NFR-03, NFR-02: bộ nhớ và đổi backend', () => {
  it('NFR-03: nạp lại nhiều lần không tạo thêm tensor; đặt lại lớp ML thì xóa hết', async () => {
    await napMoHinhNen('yamnet-v1');
    const sau1 = thongTinBoNho().soTensor;
    expect(sau1).toBeGreaterThan(0);
    for (let i = 0; i < 5; i++) await napMoHinhNen('yamnet-v1');
    expect(thongTinBoNho().soTensor).toBe(sau1);
    datLaiLopMl();
    expect(thongTinBoNho().soTensor).toBe(0);
  });

  it('NFR-02: backend đổi sau khi đã nạp thì tạo lại mô hình trên backend mới, lấy từ bộ đệm', async () => {
    dangKyBackendGia('webgpu', 'dung');
    const tt = await napMoHinhNen('yamnet-v1');
    expect(tt.backend).toBe('webgpu');
    const soTensorMotMoHinh = thongTinBoNho().soTensor;
    const cu = await layMoHinhNen('yamnet-v1');
    await chayCoDuPhong((ten) => (ten === 'webgpu' ? Promise.reject(new Error('giả: mất GPU')) : Promise.resolve()));
    expect(backendDangDung()).toBe('wasm');
    const soLanTai = server.taiTep.mock.calls.length;
    const moi = await layMoHinhNen('yamnet-v1');
    expect(moi).not.toBe(cu);
    expect(server.taiTep.mock.calls.length).toBe(soLanTai);
    const ra = tf.tidy(() => (moi.execute(tf.zeros([16_000])) as tf.Tensor[])[1] as tf.Tensor);
    expect(ra.shape[1]).toBe(1024);
    ra.dispose();
    expect((await napMoHinhNen('yamnet-v1')).backend).toBe('wasm');
    // Mô hình cũ trên WebGPU đã được dispose: chỉ còn tensor của một mô hình.
    expect(thongTinBoNho().soTensor).toBe(soTensorMotMoHinh);
  });

  it('NFR-02: backend đổi trong lúc đang nạp thì lời gọi sau dùng chung, không dispose nhầm mô hình của lời gọi trước', async () => {
    dangKyBackendGia('webgpu', 'dung');
    let doiBackend: Promise<unknown> | undefined;
    const a = layMoHinhNen('yamnet-v1', {
      khiCoTienTrien: (p) => {
        if (p.buoc === 1 && doiBackend === undefined) {
          doiBackend = chayCoDuPhong((ten) => (ten === 'webgpu' ? Promise.reject(new Error('giả: mất GPU')) : Promise.resolve()));
        }
      },
    });
    await vi.waitFor(() => expect(doiBackend).toBeDefined());
    await doiBackend;
    expect(backendDangDung()).toBe('wasm');
    const b = layMoHinhNen('yamnet-v1');
    const [moHinhA, moHinhB] = await Promise.all([a, b]);
    expect(moHinhB).toBe(moHinhA);
    await new Promise((xong) => setTimeout(xong, 0));
    const ra = tf.tidy(() => (moHinhA.execute(tf.zeros([16_000])) as tf.Tensor[])[1] as tf.Tensor);
    expect(ra.shape[1]).toBe(1024);
    ra.dispose();
  });

  it('Kết thúc buổi giữa lúc đang tải file thì báo DA-DUNG, không tạo mô hình', async () => {
    const dangNap = napMoHinhNen('yamnet-v1', { khiCoTienTrien: (p) => p.buoc === 2 && datLaiLopMl() });
    await expect(dangNap).rejects.toMatchObject({ ma: 'DA-DUNG' });
    await khoiDongBackend();
    expect(thongTinBoNho().soTensor).toBe(0);
  });

  it('Kết thúc buổi lúc mô hình vừa tạo xong thì báo DA-DUNG, không để lại tensor, TF.js không tự bật backend', async () => {
    const dangNap = napMoHinhNen('yamnet-v1', {
      khiCoTienTrien: (p) => /chạy thử/.test(p.moTa) && datLaiLopMl(),
    });
    await expect(dangNap).rejects.toMatchObject({ ma: 'DA-DUNG' });
    expect(tf.engine().backendName).toBeFalsy(); // TF.js không tự bật backend nào sau khi đặt lại
    await khoiDongBackend();
    expect(thongTinBoNho().soTensor).toBe(0);
  });
});

describe('NFR-11: cách tải và lưu đệm mặc định của trình duyệt', () => {
  /** Cache Storage giả giữ Response như trình duyệt. */
  function cacheStorageGia() {
    const kho = new Map<string, Map<string, ArrayBuffer>>();
    const caches = {
      open: (ten: string) => {
        const k = kho.get(ten) ?? new Map<string, ArrayBuffer>();
        kho.set(ten, k);
        return Promise.resolve({
          match: (url: string) => Promise.resolve(k.has(url) ? new Response(k.get(url)?.slice(0)) : undefined),
          put: async (url: string, tl: Response) => {
            k.set(url, await tl.arrayBuffer());
          },
          delete: (url: string) => Promise.resolve(k.delete(url)),
        });
      },
    };
    return { caches, kho };
  }

  it('NFR-11: không truyền bộ đệm thì lưu vào Cache Storage, lần sau không tải lại', async () => {
    const { caches, kho } = cacheStorageGia();
    vi.stubGlobal('caches', caches);
    caiDatMoHinhNen({ duongDanGoc: GOC, taiTep: server.taiTep });
    await napMoHinhNen('yamnet-v1');
    const tenKho = [...kho.keys()];
    expect(tenKho).toEqual(['huan-luyen-may-mo-hinh-nen-v1']);
    expect(kho.get(tenKho[0] ?? '')?.size).toBe(CAC_MO_HINH_NEN['yamnet-v1'].tep.length);
    datLaiLopMl();
    const soLanTai = server.taiTep.mock.calls.length;
    await expect(napMoHinhNen('yamnet-v1')).resolves.toMatchObject({ tuBoDem: true });
    expect(server.taiTep.mock.calls.length).toBe(soLanTai);
  });

  function fetchGia(sua: (url: string, b: Uint8Array<ArrayBuffer>) => Response = (_u, b) => new Response(b)) {
    return vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url) => {
      if (!url.startsWith(GOC)) return Promise.resolve(new Response(null, { status: 404 }));
      return Promise.resolve(sua(url, new Uint8Array(readFileSync(new URL(url.slice(GOC.length), THU_MUC)))));
    });
  }

  it('NFR-11, quy tắc 7: tải bằng fetch không gửi cookie, không theo chuyển hướng', async () => {
    const f = fetchGia();
    vi.stubGlobal('fetch', f);
    caiDatMoHinhNen({ duongDanGoc: GOC, boDem: null });
    await napMoHinhNen('yamnet-v1');
    expect(f).toHaveBeenCalledTimes(CAC_MO_HINH_NEN['yamnet-v1'].tep.length);
    for (const [, init] of f.mock.calls) expect(init).toMatchObject({ credentials: 'omit', redirect: 'error' });
  });

  it('NFR-11: server chưa có file (404) thì báo hãy báo thầy cô, không bảo kiểm tra mạng', async () => {
    vi.stubGlobal('fetch', fetchGia(() => new Response(null, { status: 404 })));
    caiDatMoHinhNen({ duongDanGoc: GOC, boDem: null });
    const loi = await napMoHinhNen('yamnet-v1').catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-11');
    expect((loi as LoiHuanLuyenMay).thongBao).toMatch(/Server chưa có/);
  });

  it('NFR-11: server trả nhiều byte hơn dự kiến thì dừng đọc và báo lỗi', async () => {
    const thuaByte = (_u: string, b: Uint8Array<ArrayBuffer>) => {
      const lon = new Uint8Array(b.byteLength + 1024);
      lon.set(b);
      return new Response(lon);
    };
    vi.stubGlobal('fetch', fetchGia(thuaByte));
    caiDatMoHinhNen({ duongDanGoc: GOC, boDem: null });
    await expect(napMoHinhNen('yamnet-v1')).rejects.toMatchObject({ ma: 'NFR-11' });
  });
});
