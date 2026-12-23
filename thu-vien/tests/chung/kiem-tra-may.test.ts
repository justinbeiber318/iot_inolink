import * as tf from '@tensorflow/tfjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { kiemTraCauHinhMay, type MoiTruongMay } from '../../src/chung/kiem-tra-may.js';
import { datLaiLopMl } from '../../src/ml/backend.js';

/** Trình duyệt hiện đại, đủ mọi thứ. Từng test bỏ bớt một thứ. */
function mayDayDu(): MoiTruongMay {
  return {
    isSecureContext: true,
    navigator: { deviceMemory: 8, hardwareConcurrency: 4, mediaDevices: { getUserMedia: () => undefined } },
    indexedDB: {},
    Worker: function Worker() {},
    AudioContext: function AudioContext() {},
  };
}

/** Bản sao môi trường thiếu một thứ, như trình duyệt không có nó. */
function bo(moiTruong: MoiTruongMay, ten: keyof MoiTruongMay): MoiTruongMay {
  const banSao = { ...moiTruong };
  delete banSao[ten];
  return banSao;
}

function coCanhBao(kq: { canhBao: readonly { ma: string; thongBao: string }[] }, ma: string, chu: RegExp): boolean {
  return kq.canhBao.some((c) => c.ma === ma && chu.test(c.thongBao));
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  datLaiLopMl();
});
afterEach(() => {
  datLaiLopMl();
  vi.restoreAllMocks();
});

describe('NFR-05: kiểm tra cấu hình máy khi mở trang', () => {
  it('NFR-05: máy chạy được thì đủ điều kiện, trả backend và khả năng của máy', async () => {
    const kq = await kiemTraCauHinhMay({ moiTruong: mayDayDu() });
    expect(kq.duDieuKien).toBe(true);
    expect(kq.backend).toBe('wasm');
    expect(kq.loi).toEqual([]);
    expect(kq.khaNang).toEqual({ gpu: false, camera: true, micro: true, tuLuu: true, chayNen: true });
    expect(kq.ramGB).toBe(8);
    expect(kq.soLoiCpu).toBe(4);
    expect(kq.daThu.map((l) => l.ten)).toEqual(['webgpu', 'webgl', 'wasm']);
  });

  it('NFR-05: không dùng được GPU thì cảnh báo sẽ chậm, vẫn đủ điều kiện', async () => {
    const kq = await kiemTraCauHinhMay({ moiTruong: mayDayDu() });
    expect(coCanhBao(kq, 'NFR-05', /chậm/)).toBe(true);
  });

  it('NFR-05: không backend nào chạy được thì không đủ điều kiện, báo rõ, không ném lỗi', async () => {
    const kq = await kiemTraCauHinhMay({ moiTruong: mayDayDu(), thuTu: ['webgpu', 'webgl'] });
    expect(kq.duDieuKien).toBe(false);
    expect(kq.backend).toBeNull();
    expect(kq.loi).toHaveLength(1);
    expect(kq.loi[0]?.ma).toBe('NFR-05');
    expect(kq.daThu).toHaveLength(2);
  });

  it('NFR-05: lỗi lạ khi khởi động cũng không làm sập, trả NOI-BO, không lộ câu lỗi gốc', async () => {
    vi.spyOn(tf.engine(), 'findBackendFactory').mockImplementation(() => {
      throw new TypeError('bí mật: C:/Users/hoc-sinh/anh.png');
    });
    const kq = await kiemTraCauHinhMay({ moiTruong: mayDayDu() });
    expect(kq.duDieuKien).toBe(false);
    expect(kq.loi).toHaveLength(1);
    expect(kq.loi[0]?.ma).toBe('NOI-BO');
    expect(kq.loi[0]?.thongBao).not.toMatch(/bí mật|hoc-sinh/);
  });

  it('NFR-11: đường dẫn WASM ở trang ngoài thì không đủ điều kiện, báo NFR-11', async () => {
    const kq = await kiemTraCauHinhMay({ moiTruong: mayDayDu(), duongDanWasm: 'https://cdn.jsdelivr.net/' });
    expect(kq.duDieuKien).toBe(false);
    expect(kq.loi[0]?.ma).toBe('NFR-11');
  });

  it('NFR-05: máy ít RAM thì cảnh báo, không chặn', async () => {
    const moiTruong = mayDayDu();
    moiTruong.navigator = { ...moiTruong.navigator, deviceMemory: 2 };
    const kq = await kiemTraCauHinhMay({ moiTruong });
    expect(kq.duDieuKien).toBe(true);
    expect(coCanhBao(kq, 'NFR-05', /2 GB/)).toBe(true);
  });

  it('NFR-05: trình duyệt không cho biết RAM (Firefox, Safari) thì không cảnh báo RAM', async () => {
    const moiTruong = mayDayDu();
    moiTruong.navigator = { hardwareConcurrency: 4, mediaDevices: { getUserMedia: () => undefined } };
    const kq = await kiemTraCauHinhMay({ moiTruong });
    expect(kq.ramGB).toBeNull();
    expect(kq.canhBao.some((c) => /GB/.test(c.thongBao))).toBe(false);
  });

  it('NFR-08: trang không chạy HTTPS thì không có camera, micro và cảnh báo', async () => {
    const kq = await kiemTraCauHinhMay({ moiTruong: { ...mayDayDu(), isSecureContext: false } });
    expect(kq.khaNang.camera).toBe(false);
    expect(kq.khaNang.micro).toBe(false);
    expect(kq.canhBao).toContainEqual(expect.objectContaining({ ma: 'NFR-08' }));
  });

  it('NFR-05: trình duyệt không có mediaDevices thì không có camera, micro', async () => {
    const moiTruong = mayDayDu();
    moiTruong.navigator = { deviceMemory: 8 };
    const kq = await kiemTraCauHinhMay({ moiTruong });
    expect(kq.khaNang.camera).toBe(false);
    expect(kq.khaNang.micro).toBe(false);
    expect(kq.canhBao.some((c) => /camera/.test(c.thongBao))).toBe(true);
  });

  it('NFR-05: không xử lý được âm thanh thì báo riêng chức năng Nghe', async () => {
    const kq = await kiemTraCauHinhMay({ moiTruong: bo(mayDayDu(), 'AudioContext') });
    expect(kq.khaNang.camera).toBe(true);
    expect(kq.khaNang.micro).toBe(false);
    expect(kq.canhBao.some((c) => /Nghe/.test(c.thongBao))).toBe(true);
  });

  it('NFR-05: Safari cũ chỉ có webkitAudioContext vẫn tính là có micro', async () => {
    const moiTruong = { ...bo(mayDayDu(), 'AudioContext'), webkitAudioContext: function W() {} };
    const kq = await kiemTraCauHinhMay({ moiTruong });
    expect(kq.khaNang.micro).toBe(true);
  });

  it('NFR-06: không có IndexedDB (ẩn danh) thì cảnh báo nhớ xuất file', async () => {
    const kq = await kiemTraCauHinhMay({ moiTruong: bo(mayDayDu(), 'indexedDB') });
    expect(kq.khaNang.tuLuu).toBe(false);
    expect(kq.canhBao).toContainEqual(expect.objectContaining({ ma: 'NFR-06' }));
  });

  it('NFR-04, P39: không có Web Worker vẫn đủ điều kiện và không cảnh báo, vì thư viện chia nhỏ việc trên luồng chính', async () => {
    const kq = await kiemTraCauHinhMay({ moiTruong: bo(mayDayDu(), 'Worker') });
    expect(kq.khaNang.chayNen).toBe(false);
    expect(kq.duDieuKien).toBe(true);
    expect(kq.canhBao.map((c) => c.ma)).not.toContain('NFR-04');
  });

  it('NFR-05: mọi câu báo là tiếng Việt có dấu, không lộ chữ kỹ thuật lạ', async () => {
    const kq = await kiemTraCauHinhMay({ moiTruong: { isSecureContext: false }, thuTu: ['webgl'] });
    for (const muc of [...kq.loi, ...kq.canhBao]) {
      expect(muc.thongBao).toMatch(/[ạảãáàâăêôơưđ]/i);
      expect(muc.thongBao).not.toMatch(/undefined|null|NaN|Error/);
    }
  });

  it('NFR-05: chạy hai lần cho cùng kết quả backend, không thử lại từ đầu', async () => {
    const a = await kiemTraCauHinhMay({ moiTruong: mayDayDu() });
    const b = await kiemTraCauHinhMay({ moiTruong: mayDayDu() });
    expect(b.backend).toBe(a.backend);
    expect(b.daThu).toEqual(a.daThu);
  });
});
