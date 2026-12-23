import * as tf from '@tensorflow/tfjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../src/chung/loi.js';
import type { TienTrien } from '../../src/chung/khuon-module.js';
import { taoNgauNhien } from '../../src/chung/ngau-nhien.js';
import { datLaiLopMl, khoiDongBackend, thongTinBoNho, type TenBackend } from '../../src/ml/backend.js';
import {
  duDoanBoPhanLoai,
  giaiPhongBoPhanLoai,
  huanLuyenBoPhanLoai,
  type DuLieuBoPhanLoai,
  type TuyChonHuanLuyenBoPhanLoai,
} from '../../src/ml/bo-phan-loai.js';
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

const SO_DAU_VAO = 20;

/** `soLop` lớp × `moiLop` mẫu: lớp c bật vài ô trong khoảng 5c..5c+4, thêm nhiễu ở ô khác. */
function duLieuMau(soLop = 3, moiLop = 5, hatGiong = 7): DuLieuBoPhanLoai {
  const ngau = taoNgauNhien(hatGiong);
  const vecto: Float32Array[] = [];
  const nhan: number[] = [];
  for (let c = 0; c < soLop; c++) {
    for (let m = 0; m < moiLop; m++) {
      const v = new Float32Array(SO_DAU_VAO);
      for (let k = 0; k < 5; k++) if (ngau() < 0.7 || k === m % 5) v[c * 5 + k] = 1;
      if (ngau() < 0.5) v[15 + Math.floor(ngau() * 5)] = 1;
      vecto.push(v);
      nhan.push(c);
    }
  }
  return { vecto, nhan, soLop };
}

const tuyChon = (them: Partial<TuyChonHuanLuyenBoPhanLoai> = {}): TuyChonHuanLuyenBoPhanLoai => ({
  taoNgauNhien: () => taoNgauNhien(42),
  ...them,
});

const lonNhat = (p: Float32Array): number => p.indexOf(Math.max(...p));

async function hocDung(du: DuLieuBoPhanLoai, tc = tuyChon()): Promise<void> {
  const kq = await huanLuyenBoPhanLoai(du, tc);
  try {
    const xs = await duDoanBoPhanLoai(kq.boPhanLoai, du.vecto);
    expect(xs.map(lonNhat)).toEqual(du.nhan);
  } finally {
    giaiPhongBoPhanLoai(kq.boPhanLoai);
  }
}

function loiCua(p: Promise<unknown>): Promise<LoiHuanLuyenMay> {
  return p.then(
    () => {
      throw new Error('Lẽ ra phải ném lỗi');
    },
    (loi: unknown) => {
      if (loi instanceof LoiHuanLuyenMay) return loi;
      throw loi;
    },
  );
}

describe('UC-V3: huấn luyện và dự đoán', () => {
  it('UC-V3, V.4: 3 lớp × 5 mẫu học thuộc dữ liệu, % từng lớp cộng lại bằng 1', async () => {
    const du = duLieuMau();
    const kq = await huanLuyenBoPhanLoai(du, tuyChon());
    try {
      expect(kq.backend).toBe('wasm');
      expect(kq.doChinhXac).toBe(1);
      expect(kq.matMat).toHaveLength(CAU_HINH.boPhanLoai.soEpoch);
      expect(kq.matMat.at(-1)).toBeLessThan(kq.matMat[0] ?? 0);
      expect(kq.boPhanLoai).toMatchObject({ soDauVao: SO_DAU_VAO, soLop: 3 });
      const xs = await duDoanBoPhanLoai(kq.boPhanLoai, du.vecto);
      expect(xs.map(lonNhat)).toEqual(du.nhan);
      for (const p of xs) {
        expect(p).toHaveLength(3);
        expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
      }
    } finally {
      giaiPhongBoPhanLoai(kq.boPhanLoai);
    }
  });

  it('báo tiến độ mỗi epoch, kèm độ mất mát', async () => {
    const tienTrien: TienTrien[] = [];
    const kq = await huanLuyenBoPhanLoai(duLieuMau(), tuyChon({ thamSo: { soEpoch: 5 }, khiTienTrien: (t) => tienTrien.push(t) }));
    giaiPhongBoPhanLoai(kq.boPhanLoai);
    expect(tienTrien.map((t) => [t.buoc, t.tongBuoc])).toEqual([1, 2, 3, 4, 5].map((b) => [b, 5]));
    expect(tienTrien[0]?.soLieu?.['matMat']).toBeGreaterThan(0);
  });

  it('quy tắc 3: cùng hạt giống thì ra cùng kết quả, khác hạt giống thì khác', async () => {
    const du = duLieuMau();
    const chay = async (hat: number): Promise<number[]> => {
      const kq = await huanLuyenBoPhanLoai(du, tuyChon({ taoNgauNhien: () => taoNgauNhien(hat), thamSo: { soEpoch: 5 } }));
      try {
        return [...((await duDoanBoPhanLoai(kq.boPhanLoai, du.vecto.slice(0, 1)))[0] ?? [])];
      } finally {
        giaiPhongBoPhanLoai(kq.boPhanLoai);
      }
    };
    const a = await chay(1);
    expect(await chay(1)).toEqual(a);
    expect(await chay(2)).not.toEqual(a);
  });

  it('không gọi Math.random: mọi ngẫu nhiên lấy từ hàm được truyền vào (quy tắc 3)', async () => {
    const random = vi.spyOn(Math, 'random');
    const kq = await huanLuyenBoPhanLoai(duLieuMau(), tuyChon({ thamSo: { soEpoch: 3 } }));
    giaiPhongBoPhanLoai(kq.boPhanLoai);
    expect(random).not.toHaveBeenCalled();
  });

  it('NFR-04: nhả luồng ít nhất một lần mỗi epoch', async () => {
    const nhuongLuot = vi.fn(() => Promise.resolve());
    const kq = await huanLuyenBoPhanLoai(duLieuMau(), tuyChon({ thamSo: { soEpoch: 4 }, nhuongLuot }));
    giaiPhongBoPhanLoai(kq.boPhanLoai);
    expect(nhuongLuot.mock.calls.length).toBeGreaterThanOrEqual(4);
  });

  it('dự đoán nhiều hơn một lô (loDuDoan) vẫn trả đủ, đúng thứ tự', async () => {
    const du = duLieuMau();
    const kq = await huanLuyenBoPhanLoai(du, tuyChon());
    try {
      const nhieu = Array.from({ length: CAU_HINH.boPhanLoai.loDuDoan + 3 }, (_, i) => du.vecto[i % du.vecto.length] ?? new Float32Array());
      const xs = await duDoanBoPhanLoai(kq.boPhanLoai, nhieu);
      expect(xs).toHaveLength(nhieu.length);
      expect(xs.map(lonNhat)).toEqual(nhieu.map((_, i) => du.nhan[i % du.nhan.length]));
      expect(await duDoanBoPhanLoai(kq.boPhanLoai, [])).toEqual([]);
    } finally {
      giaiPhongBoPhanLoai(kq.boPhanLoai);
    }
  });
});

describe('V.4, NFR-02: chạy trên cả 3 backend', () => {
  it.each<TenBackend>(['webgpu', 'webgl', 'wasm'])('V.4: huấn luyện 3 lớp × 5 mẫu chạy xong trên %s', async (ten) => {
    if (ten !== 'wasm') dangKyBackendGia(ten, 'dung');
    await khoiDongBackend({ thuTu: [ten] });
    const du = duLieuMau();
    const kq = await huanLuyenBoPhanLoai(du, tuyChon());
    try {
      expect(kq.backend).toBe(ten);
      expect(kq.doChinhXac).toBe(1);
    } finally {
      giaiPhongBoPhanLoai(kq.boPhanLoai);
    }
  });

  it('NFR-02, luồng 3c: backend hỏng giữa chừng thì chuyển backend và huấn luyện lại từ đầu', async () => {
    dangKyBackendGia('webgl', 'dung');
    await khoiDongBackend({ thuTu: ['webgl', 'wasm'] });
    const chuyen: string[] = [];
    const buoc: number[] = [];
    const du = duLieuMau();
    const kq = await huanLuyenBoPhanLoai(
      du,
      tuyChon({
        khiChuyenBackend: (tu, sang) => chuyen.push(`${tu}→${sang}`),
        khiTienTrien: (t) => {
          buoc.push(t.buoc);
          // Lần đầu tới epoch 2 trên webgl: gỡ phép nhân ma trận để phép tính sau ném lỗi như GPU hỏng.
          if (t.buoc === 2 && tf.getBackend() === 'webgl') {
            for (const k of tf.getKernelsForBackend('webgl')) {
              if (/MatMul/.test(k.kernelName)) tf.unregisterKernel(k.kernelName, 'webgl');
            }
          }
        },
      }),
    );
    try {
      expect(chuyen).toEqual(['webgl→wasm']);
      expect(kq.backend).toBe('wasm');
      expect(buoc.slice(0, 3)).toEqual([1, 2, 1]);
      expect(kq.doChinhXac).toBe(1);
    } finally {
      giaiPhongBoPhanLoai(kq.boPhanLoai);
    }
  });
});

describe('NFR-03: số tensor không tăng', () => {
  it('NFR-03: huấn luyện, dự đoán, giải phóng nhiều lần thì số tensor về đúng mốc', async () => {
    const du = duLieuMau();
    await hocDung(du); // lần đầu khởi động backend
    const moc = thongTinBoNho().soTensor;
    for (let i = 0; i < 3; i++) {
      await hocDung(du, tuyChon({ thamSo: { soEpoch: 20, kichThuocLo: 4 } })); // nhiều lô mỗi epoch
      expect(thongTinBoNho().soTensor).toBe(moc);
    }
  });

  it('V.4: dự đoán liên tục 500 mẫu không làm tăng số tensor', async () => {
    const du = duLieuMau();
    const kq = await huanLuyenBoPhanLoai(du, tuyChon({ thamSo: { soEpoch: 5 } }));
    try {
      const moc = thongTinBoNho().soTensor;
      for (let i = 0; i < 500; i++) await duDoanBoPhanLoai(kq.boPhanLoai, [du.vecto[i % du.vecto.length] ?? new Float32Array()]);
      expect(thongTinBoNho().soTensor).toBe(moc);
    } finally {
      giaiPhongBoPhanLoai(kq.boPhanLoai);
    }
  });

  it('giải phóng hai lần không lỗi; dùng sau khi giải phóng báo lỗi có mã', async () => {
    const du = duLieuMau();
    const kq = await huanLuyenBoPhanLoai(du, tuyChon({ thamSo: { soEpoch: 2 } }));
    giaiPhongBoPhanLoai(kq.boPhanLoai);
    giaiPhongBoPhanLoai(kq.boPhanLoai);
    expect((await loiCua(duDoanBoPhanLoai(kq.boPhanLoai, du.vecto))).ma).toBe('NOI-BO');
  });

  it('Kết thúc buổi (datLaiLopMl) thì mô hình cũ không dùng được nữa, báo DA-DUNG', async () => {
    const du = duLieuMau();
    const kq = await huanLuyenBoPhanLoai(du, tuyChon({ thamSo: { soEpoch: 2 } }));
    datLaiLopMl();
    expect((await loiCua(duDoanBoPhanLoai(kq.boPhanLoai, du.vecto))).ma).toBe('DA-DUNG');
    giaiPhongBoPhanLoai(kq.boPhanLoai);
  });
});

describe('Luồng 3c: bấm Dừng', () => {
  it('3c: Dừng giữa chừng báo DA-DUNG, dọn hết tensor của lần học dở', async () => {
    const du = duLieuMau();
    giaiPhongBoPhanLoai((await huanLuyenBoPhanLoai(du, tuyChon({ thamSo: { soEpoch: 2 } }))).boPhanLoai);
    const moc = thongTinBoNho().soTensor;
    const dk = new AbortController();
    const buoc: number[] = [];
    const loi = await loiCua(
      huanLuyenBoPhanLoai(
        du,
        tuyChon({
          tinHieuDung: dk.signal,
          khiTienTrien: (t) => {
            buoc.push(t.buoc);
            if (t.buoc === 2) dk.abort();
          },
        }),
      ),
    );
    expect(loi.ma).toBe('DA-DUNG');
    expect(buoc).toEqual([1, 2]);
    expect(thongTinBoNho().soTensor).toBe(moc);
  });

  it('3c: đã bấm Dừng trước khi bắt đầu thì không học gì', async () => {
    const dk = new AbortController();
    dk.abort();
    const khiTienTrien = vi.fn();
    expect((await loiCua(huanLuyenBoPhanLoai(duLieuMau(), tuyChon({ tinHieuDung: dk.signal, khiTienTrien })))).ma).toBe('DA-DUNG');
    expect(khiTienTrien).not.toHaveBeenCalled();
  });

  it('3c: Dừng lần học mới thì mô hình lần trước vẫn dùng được', async () => {
    const du = duLieuMau();
    const cu = await huanLuyenBoPhanLoai(du, tuyChon());
    try {
      const dk = new AbortController();
      await loiCua(huanLuyenBoPhanLoai(du, tuyChon({ tinHieuDung: dk.signal, khiTienTrien: () => dk.abort() })));
      expect((await duDoanBoPhanLoai(cu.boPhanLoai, du.vecto)).map(lonNhat)).toEqual(du.nhan);
    } finally {
      giaiPhongBoPhanLoai(cu.boPhanLoai);
    }
  });
});

describe('Dữ liệu vào sai thì báo lỗi có mã, không học', () => {
  const SAI: Array<[string, () => DuLieuBoPhanLoai]> = [
    ['ít hơn 2 lớp', () => ({ ...duLieuMau(), soLop: 1 })],
    ['không có mẫu', () => ({ vecto: [], nhan: [], soLop: 2 })],
    ['số mẫu và số nhãn lệch nhau', () => ({ ...duLieuMau(), nhan: [0, 1] })],
    ['vectơ dài ngắn khác nhau', () => {
      const d = duLieuMau();
      return { ...d, vecto: [...d.vecto.slice(1), new Float32Array(SO_DAU_VAO + 1)] };
    }],
    ['nhãn ngoài khoảng', () => ({ ...duLieuMau(), nhan: duLieuMau().nhan.map((n) => n + 1) })],
    ['nhãn không phải số nguyên', () => ({ ...duLieuMau(), nhan: duLieuMau().nhan.map((n) => n + 0.5) })],
    ['có số NaN', () => {
      const d = duLieuMau();
      const v = new Float32Array(SO_DAU_VAO);
      v[3] = NaN;
      return { ...d, vecto: [v, ...d.vecto.slice(1)] };
    }],
    ['quá số đầu vào tối đa', () => ({ vecto: [new Float32Array(5001), new Float32Array(5001)], nhan: [0, 1], soLop: 2 })],
    ['quá số lớp tối đa', () => ({ ...duLieuMau(), soLop: CAU_HINH.fileHlm.soLopToiDa + 1 })],
  ];
  it.each(SAI)('NOI-BO: %s', async (_, du) => {
    expect((await loiCua(huanLuyenBoPhanLoai(du(), tuyChon()))).ma).toBe('NOI-BO');
  });

  it('NOI-BO: tham số học sai (epoch 0, tỉ lệ bỏ qua 1)', async () => {
    for (const thamSo of [{ soEpoch: 0 }, { tiLeBoQua: 1 }, { kichThuocLo: 0 }, { soNoRon: 1.5 }, { tocDoHoc: -1 }]) {
      expect((await loiCua(huanLuyenBoPhanLoai(duLieuMau(), tuyChon({ thamSo })))).ma).toBe('NOI-BO');
    }
  });

  it('NOI-BO: dự đoán với vectơ sai chiều', async () => {
    const kq = await huanLuyenBoPhanLoai(duLieuMau(), tuyChon({ thamSo: { soEpoch: 2 } }));
    try {
      expect((await loiCua(duDoanBoPhanLoai(kq.boPhanLoai, [new Float32Array(3)]))).ma).toBe('NOI-BO');
    } finally {
      giaiPhongBoPhanLoai(kq.boPhanLoai);
    }
  });
});
