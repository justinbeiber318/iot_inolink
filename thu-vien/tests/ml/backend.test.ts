import { readFileSync } from 'node:fs';
import * as tf from '@tensorflow/tfjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoiHuanLuyenMay } from '../../src/chung/loi.js';
import {
  backendDangDung,
  chayCoDuPhong,
  datLaiLopMl,
  khoiDongBackend,
  laDuongDanCungMay,
  lichSuThuBackend,
  thongTinBoNho,
  THU_TU_BACKEND,
  type TenBackend,
} from '../../src/ml/backend.js';
import { dangKyBackendGia, donBackendGia } from './backend-gia.js';

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  datLaiLopMl();
});

afterEach(() => {
  datLaiLopMl();
  donBackendGia();
  vi.restoreAllMocks();
});

describe('NFR-12: khóa một phiên bản TF.js', () => {
  it('NFR-12: ba gói TF.js khai đúng 4.22.0, không có ^ hay ~', () => {
    const goi = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    for (const ten of ['@tensorflow/tfjs', '@tensorflow/tfjs-backend-webgpu', '@tensorflow/tfjs-backend-wasm']) {
      expect(goi.dependencies[ten], ten).toBe('4.22.0');
    }
  });

  it('NFR-12: TF.js đang chạy là 4.22.0', () => {
    expect(tf.version_core).toBe('4.22.0');
  });
});

describe('NFR-02: chọn backend theo thứ tự WebGPU → WebGL → WASM', () => {
  it('NFR-02: thứ tự thử là WebGPU, WebGL, WASM; không dùng CPU thuần', () => {
    expect(THU_TU_BACKEND).toEqual(['webgpu', 'webgl', 'wasm']);
  });

  it('NFR-02: máy không có WebGPU, WebGL thì chạy WASM, ghi lại lý do từng cái', async () => {
    const kq = await khoiDongBackend();
    expect(kq.ten).toBe('wasm');
    expect(kq.coGpu).toBe(false);
    expect(tf.getBackend()).toBe('wasm');
    expect(backendDangDung()).toBe('wasm');
    expect(kq.daThu).toEqual([
      { ten: 'webgpu', dungDuoc: false, lyDo: 'khong-co' },
      { ten: 'webgl', dungDuoc: false, lyDo: 'khong-co' },
      { ten: 'wasm', dungDuoc: true },
    ]);
  });

  it('NFR-02: có WebGPU chạy đúng thì dùng WebGPU, không thử tiếp', async () => {
    dangKyBackendGia('webgpu', 'dung');
    const kq = await khoiDongBackend();
    expect(kq.ten).toBe('webgpu');
    expect(kq.coGpu).toBe(true);
    expect(kq.daThu).toEqual([{ ten: 'webgpu', dungDuoc: true }]);
  });

  it('NFR-02: backend khởi tạo lỗi thì bỏ qua', async () => {
    dangKyBackendGia('webgpu', 'khoi-tao-loi');
    dangKyBackendGia('webgl', 'dung');
    const kq = await khoiDongBackend();
    expect(kq.ten).toBe('webgl');
    expect(kq.daThu[0]).toEqual({ ten: 'webgpu', dungDuoc: false, lyDo: 'khoi-tao-loi' });
  });

  it('NFR-02: khởi tạo được nhưng phép tính thật ra số sai thì không dùng', async () => {
    dangKyBackendGia('webgpu', 'tinh-sai');
    const kq = await khoiDongBackend();
    expect(kq.ten).toBe('wasm');
    expect(kq.daThu[0]).toEqual({ ten: 'webgpu', dungDuoc: false, lyDo: 'tinh-sai' });
  });

  it('NFR-02: khởi tạo được nhưng phép tính ném lỗi thì không dùng', async () => {
    dangKyBackendGia('webgl', 'tinh-loi');
    const kq = await khoiDongBackend();
    expect(kq.ten).toBe('wasm');
    expect(kq.daThu[1]).toEqual({ ten: 'webgl', dungDuoc: false, lyDo: 'tinh-loi' });
  });

  it('NFR-02: phép tính thử treo quá thời gian thì bỏ qua', async () => {
    dangKyBackendGia('webgpu', 'treo');
    // Hạn rộng: backend treo luôn quá giờ, còn WASM cần đủ thời gian khởi động khi cả bộ test chạy song song.
    const kq = await khoiDongBackend({ thoiGianThuMs: 1000 });
    expect(kq.ten).toBe('wasm');
    expect(kq.daThu[0]).toEqual({ ten: 'webgpu', dungDuoc: false, lyDo: 'qua-thoi-gian' });
    expect(thongTinBoNho().soTensor).toBe(0);
  });

  it('NFR-02: WebGPU khởi tạo quá giờ thì WebGL vẫn dùng được, WebGPU xong muộn không giành lại chỗ', async () => {
    dangKyBackendGia('webgpu', 'khoi-tao-cham');
    dangKyBackendGia('webgl', 'dung');
    const kq = await khoiDongBackend({ thoiGianThuMs: 50 });
    expect(kq.ten).toBe('webgl');
    expect(kq.daThu[0]).toEqual({ ten: 'webgpu', dungDuoc: false, lyDo: 'qua-thoi-gian' });
    await new Promise((xong) => setTimeout(xong, 250));
    expect(tf.getBackend()).toBe('webgl');
    expect(tf.backend()).toBe(tf.engine().findBackend('webgl'));
    expect(await khoiDongBackend()).toBe(kq);
  });

  it('NFR-02: gọi khởi động nhiều lần cùng lúc chỉ thử một lần', async () => {
    const [a, b] = await Promise.all([khoiDongBackend(), khoiDongBackend()]);
    expect(a).toBe(b);
    expect(lichSuThuBackend()).toHaveLength(3);
    expect(await khoiDongBackend()).toBe(a);
  });

  it('NFR-02: chỉ thử các backend được chọn, vẫn giữ thứ tự chuẩn', async () => {
    dangKyBackendGia('webgpu', 'dung');
    const kq = await khoiDongBackend({ thuTu: ['wasm', 'webgl'] });
    // WebGPU chạy được nhưng không nằm trong danh sách; WebGL chưa có trong Node.
    expect(kq.ten).toBe('wasm');
    expect(kq.daThu.map((l) => l.ten)).toEqual(['webgl', 'wasm']);
  });

  it('NFR-05: không backend nào chạy được thì báo lỗi tiếng Việt, không sập', async () => {
    const loi = await khoiDongBackend({ thuTu: ['webgpu', 'webgl'] }).catch((e: unknown) => e);
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
    expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-05');
    expect((loi as LoiHuanLuyenMay).thongBao).toMatch(/Chrome|Edge|Firefox/);
    expect(backendDangDung()).toBeNull();
    expect(lichSuThuBackend()).toHaveLength(2);
  });

  it('Quy tắc 7: đường dẫn file WASM ở trang ngoài thì từ chối trước khi tải', async () => {
    const loi = await khoiDongBackend({ duongDanWasm: 'https://cdn.jsdelivr.net/npm/@tensorflow/' }).catch(
      (e: unknown) => e,
    );
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
    expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-11');
    expect(backendDangDung()).toBeNull();
  });
});

describe('Quy tắc 7: file WASM chỉ lấy từ server của trang', () => {
  const goc = 'https://hoc.vi-du.vn';
  it.each([
    ['/tfjs/wasm/', true],
    ['./wasm/', true],
    ['https://hoc.vi-du.vn/wasm/', true],
    ['https://cdn.jsdelivr.net/wasm/', false],
    ['//cdn.jsdelivr.net/wasm/', false],
    ['/\\cdn.jsdelivr.net/wasm/', false],
    ['data:application/wasm;base64,AA==', false],
    ['http://hoc.vi-du.vn/wasm/', false],
  ])('%s → %s', (duongDan, mongDoi) => {
    expect(laDuongDanCungMay(duongDan, goc)).toBe(mongDoi);
  });

  it('không có địa chỉ trang (chạy ngoài trình duyệt) thì chỉ nhận đường dẫn tương đối', () => {
    expect(laDuongDanCungMay('/wasm/', undefined)).toBe(true);
    expect(laDuongDanCungMay('https://hoc.vi-du.vn/wasm/', undefined)).toBe(false);
  });
});

describe('NFR-02: lỗi giữa chừng thì chuyển backend và chạy lại từ đầu', () => {
  it('NFR-02: backend đang chạy lỗi thì chuyển xuống backend sau, chạy lại việc từ đầu', async () => {
    dangKyBackendGia('webgpu', 'dung');
    const daChay: TenBackend[] = [];
    const chuyen: Array<[TenBackend, TenBackend]> = [];
    const kq = await chayCoDuPhong(
      (ten) => {
        daChay.push(ten);
        if (ten === 'webgpu') return Promise.reject(new Error('giả: mất ngữ cảnh GPU'));
        return Promise.resolve(42);
      },
      { khiChuyenBackend: (tu, sang) => chuyen.push([tu, sang]) },
    );
    expect(kq).toBe(42);
    expect(daChay).toEqual(['webgpu', 'wasm']);
    expect(chuyen).toEqual([['webgpu', 'wasm']]);
    expect(backendDangDung()).toBe('wasm');
    expect(lichSuThuBackend()).toContainEqual({ ten: 'webgpu', dungDuoc: false, lyDo: 'loi-giua-chung' });
  });

  it('NFR-03: backend hỏng giữa chừng được gỡ khỏi bộ nhớ, lần đặt lại sau vẫn thử lại được', async () => {
    dangKyBackendGia('webgpu', 'dung');
    await chayCoDuPhong((ten) => (ten === 'webgpu' ? Promise.reject(new Error('giả')) : Promise.resolve(1)));
    expect(tf.engine().registry).not.toHaveProperty('webgpu');
    datLaiLopMl();
    expect((await khoiDongBackend()).ten).toBe('webgpu');
  });

  it('NFR-02: backend đã hỏng không được chọn lại ở lần khởi động sau', async () => {
    dangKyBackendGia('webgpu', 'dung');
    await chayCoDuPhong((ten) => (ten === 'webgpu' ? Promise.reject(new Error('giả')) : Promise.resolve(1)));
    expect((await khoiDongBackend()).ten).toBe('wasm');
  });

  it('NFR-02: hỏng hết các backend thì báo lỗi NFR-02 tiếng Việt', async () => {
    dangKyBackendGia('webgpu', 'dung');
    const viec = vi.fn<(ten: TenBackend) => Promise<never>>(() => Promise.reject(new Error('giả: lỗi lạ')));
    const chuyen: Array<[TenBackend, TenBackend]> = [];
    const loi = await chayCoDuPhong(viec, { khiChuyenBackend: (tu, sang) => chuyen.push([tu, sang]) }).catch(
      (e: unknown) => e,
    );
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
    expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-02');
    expect(viec.mock.calls.map(([ten]) => ten)).toEqual(['webgpu', 'wasm']);
    expect(chuyen).toEqual([['webgpu', 'wasm']]);
    expect(backendDangDung()).toBeNull();
  });

  it('Kết thúc buổi giữa lúc đang chạy thì dừng hẳn, không tự chạy lại, không cấm backend ở buổi sau', async () => {
    dangKyBackendGia('webgpu', 'dung');
    const viec = vi.fn(() => {
      datLaiLopMl();
      return Promise.reject(new Error('giả: Tensor is disposed'));
    });
    const loi = await chayCoDuPhong(viec).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    expect(viec).toHaveBeenCalledTimes(1);
    expect(lichSuThuBackend()).toEqual([]);
    expect((await khoiDongBackend()).ten).toBe('webgpu');
  });

  it('Kết thúc buổi giữa lúc đang chọn backend thì báo DA-DUNG, không báo nhầm máy không chạy được', async () => {
    dangKyBackendGia('webgpu', 'khoi-tao-cham');
    const dangChon = khoiDongBackend({ thoiGianThuMs: 1000 });
    datLaiLopMl();
    const loi = await dangChon.catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    expect(backendDangDung()).toBeNull();
  });

  it('NFR-02: tùy chọn lần đầu được giữ khi chọn lại backend, lời gọi sau với {} không xóa được', async () => {
    dangKyBackendGia('webgpu', 'dung');
    expect((await khoiDongBackend({ thuTu: ['webgl', 'wasm'] })).ten).toBe('wasm');
    const loi = await chayCoDuPhong(() => Promise.reject(new Error('giả: WASM hỏng'))).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('NFR-02');
    // kiemTraCauHinhMay() luôn truyền {}: không được mở lại WebGPU mà web thật đã loại ra.
    const loiSau = await khoiDongBackend({}).catch((e: unknown) => e);
    expect((loiSau as LoiHuanLuyenMay).ma).toBe('NFR-05');
    expect(lichSuThuBackend().some((l) => l.ten === 'webgpu')).toBe(false);
  });

  it('Lỗi dữ liệu (LoiHuanLuyenMay) không phải lỗi backend: ném ra ngay, không chuyển', async () => {
    const loiDuLieu = new LoiHuanLuyenMay({ ma: 'BR-N03', thongBao: 'Lớp Vỗ tay còn thiếu 3 mẫu' });
    const viec = vi.fn(() => Promise.reject(loiDuLieu));
    await expect(chayCoDuPhong(viec)).rejects.toBe(loiDuLieu);
    expect(viec).toHaveBeenCalledTimes(1);
    expect(backendDangDung()).toBe('wasm');
  });

  it('DA-DUNG: đã bấm Dừng thì không chạy lại trên backend khác', async () => {
    dangKyBackendGia('webgpu', 'dung');
    const dieuKhien = new AbortController();
    const viec = vi.fn(() => {
      dieuKhien.abort();
      return Promise.reject(new Error('giả: lỗi khi đang dừng'));
    });
    const loi = await chayCoDuPhong(viec, { tinHieuDung: dieuKhien.signal }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    expect(viec).toHaveBeenCalledTimes(1);
  });

  it('DA-DUNG: bấm Dừng trước khi bắt đầu thì không chạy', async () => {
    const dieuKhien = new AbortController();
    dieuKhien.abort();
    const viec = vi.fn(() => Promise.resolve(1));
    const loi = await chayCoDuPhong(viec, { tinHieuDung: dieuKhien.signal }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    expect(viec).not.toHaveBeenCalled();
  });
});

describe('NFR-03: dọn tensor, không rò bộ nhớ', () => {
  it('NFR-03: chưa khởi động thì đọc bộ nhớ không tự bật backend CPU', () => {
    expect(thongTinBoNho()).toEqual({ soTensor: 0, soByte: 0 });
    expect(backendDangDung()).toBeNull();
  });

  it('NFR-03: phép tính thử khi chọn backend không để lại tensor', async () => {
    dangKyBackendGia('webgpu', 'tinh-sai');
    await khoiDongBackend();
    expect(thongTinBoNho().soTensor).toBe(0);
  });

  it('NFR-03: số tensor không tăng sau 20 lần chạy việc', async () => {
    await khoiDongBackend();
    const truoc = thongTinBoNho().soTensor;
    for (let i = 0; i < 20; i++) {
      await chayCoDuPhong(async () => {
        const t = tf.tidy(() => tf.ones([8, 8]).matMul(tf.ones([8, 8])));
        try {
          return (await t.data())[0];
        } finally {
          t.dispose();
        }
      });
    }
    expect(thongTinBoNho().soTensor).toBe(truoc);
  });

  it('NFR-03: đặt lại lớp ML xóa hết tensor còn giữ, sau đó khởi động lại được', async () => {
    await khoiDongBackend();
    tf.ones([100, 100]);
    expect(thongTinBoNho().soTensor).toBe(1);
    datLaiLopMl();
    expect(backendDangDung()).toBeNull();
    expect(lichSuThuBackend()).toEqual([]);
    const kq = await khoiDongBackend();
    expect(kq.ten).toBe('wasm');
    expect(thongTinBoNho()).toEqual({ soTensor: 0, soByte: 0 });
  });
});
