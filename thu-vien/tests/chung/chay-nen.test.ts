import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  chayTheoBuoc,
  chayTungPhan,
  dieuTietTienTrien,
  nhuongLuot,
  taoPhienHuanLuyen,
  type ModuleHuanLuyen,
} from '../../src/chung/chay-nen.js';
import { CAU_HINH } from '../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../src/chung/loi.js';
import type { TienTrien } from '../../src/chung/khuon-module.js';

/** Đồng hồ giả: chỉ chạy khi test bảo. */
function dongHoGia(): { bayGio: () => number; toi: (ms: number) => void } {
  let t = 0;
  return { bayGio: () => t, toi: (ms) => (t += ms) };
}

async function loiCua(hua: Promise<unknown>): Promise<unknown> {
  try {
    await hua;
  } catch (loi) {
    return loi;
  }
  throw new Error('Lẽ ra phải bị từ chối');
}

const maLoi = async (hua: Promise<unknown>): Promise<string | undefined> => {
  const loi = await loiCua(hua);
  return loi instanceof LoiHuanLuyenMay ? loi.ma : undefined;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('NFR-04: nhuongLuot cho trình duyệt vẽ lại', () => {
  it('nhả luồng: việc hẹn giờ đã xếp trước được chạy trước khi nhuongLuot xong nếu dùng setTimeout', async () => {
    vi.stubGlobal('MessageChannel', undefined);
    const thuTu: string[] = [];
    setTimeout(() => thuTu.push('hen-gio'), 0);
    await nhuongLuot();
    thuTu.push('sau-nhuong');
    expect(thuTu).toEqual(['hen-gio', 'sau-nhuong']);
  });

  it('dùng MessageChannel khi có (không bị trình duyệt làm chậm khi tab chạy nền)', async () => {
    const MC = globalThis.MessageChannel;
    let soLanTao = 0;
    vi.stubGlobal(
      'MessageChannel',
      class extends MC {
        constructor() {
          super();
          soLanTao++;
        }
      },
    );
    await nhuongLuot();
    await nhuongLuot();
    expect(soLanTao).toBe(2);
  });

  it('nhả sau mọi việc đã xếp trong hàng microtask', async () => {
    const thuTu: string[] = [];
    void Promise.resolve().then(() => thuTu.push('microtask'));
    await nhuongLuot();
    thuTu.push('sau-nhuong');
    expect(thuTu).toEqual(['microtask', 'sau-nhuong']);
  });
});

describe('NFR-04: chayTungPhan chia việc đồng bộ thành từng phần nhỏ', () => {
  it('chạy đủ mọi bước theo thứ tự', async () => {
    const daChay: number[] = [];
    await chayTungPhan(5, (i) => daChay.push(i));
    expect(daChay).toEqual([0, 1, 2, 3, 4]);
  });

  it(`nhả luồng mỗi khi một phần đã dùng hết ${CAU_HINH.chayNen.thoiGianMoiPhanMs} ms`, async () => {
    const dongHo = dongHoGia();
    const nhuong = vi.fn(() => Promise.resolve());
    // Mỗi bước 5 ms, mỗi phần 12 ms: nhả sau bước thứ 3, 6, 9 (không nhả sau bước cuối).
    await chayTungPhan(10, () => dongHo.toi(5), { bayGio: dongHo.bayGio, nhuong });
    expect(nhuong).toHaveBeenCalledTimes(3);
  });

  it('việc nhanh thì không nhả luồng lần nào', async () => {
    const nhuong = vi.fn(() => Promise.resolve());
    await chayTungPhan(1000, () => undefined, { bayGio: () => 0, nhuong });
    expect(nhuong).not.toHaveBeenCalled();
  });

  it('một bước tốn hơn cả phần vẫn nhả ngay sau bước đó', async () => {
    const dongHo = dongHoGia();
    const nhuong = vi.fn(() => Promise.resolve());
    await chayTungPhan(3, () => dongHo.toi(50), { bayGio: dongHo.bayGio, nhuong });
    expect(nhuong).toHaveBeenCalledTimes(2);
  });

  it('BA 6a: bấm Dừng lúc đang nhả luồng thì báo DA-DUNG, không chạy bước sau', async () => {
    const dongHo = dongHoGia();
    const dieuKhien = new AbortController();
    const daChay: number[] = [];
    const nhuong = (): Promise<void> => {
      dieuKhien.abort();
      return Promise.resolve();
    };
    const hua = chayTungPhan(
      10,
      (i) => {
        daChay.push(i);
        dongHo.toi(20);
      },
      { bayGio: dongHo.bayGio, nhuong, tinHieuDung: dieuKhien.signal },
    );
    expect(await maLoi(hua)).toBe('DA-DUNG');
    expect(daChay).toEqual([0]);
  });

  it('BA 6a: đã bấm Dừng từ trước thì không chạy bước nào', async () => {
    const dieuKhien = new AbortController();
    dieuKhien.abort();
    const motBuoc = vi.fn();
    expect(await maLoi(chayTungPhan(3, motBuoc, { tinHieuDung: dieuKhien.signal }))).toBe('DA-DUNG');
    expect(motBuoc).not.toHaveBeenCalled();
  });

  it('bước ném lỗi thì dừng và ném nguyên lỗi đó', async () => {
    const loi = new Error('hỏng');
    const motBuoc = vi.fn((i: number) => {
      if (i === 2) throw loi;
    });
    expect(await loiCua(chayTungPhan(5, motBuoc))).toBe(loi);
    expect(motBuoc).toHaveBeenCalledTimes(3);
  });

  it('NFR-04: trang không đơ: việc hẹn giờ vẫn chạy được trong lúc việc dài đang chạy (đồng hồ thật)', async () => {
    let soLanHenGio = 0;
    let dangChay = true;
    const henGio = (): void => {
      soLanHenGio++;
      if (dangChay) setTimeout(henGio, 0);
    };
    setTimeout(henGio, 0);
    const ketThucBuoc = (): void => {
      const den = performance.now() + 1;
      while (performance.now() < den) {
        /* bận 1 ms */
      }
    };
    await chayTungPhan(150, ketThucBuoc);
    dangChay = false;
    // 150 ms bận chia thành phần 12 ms: việc hẹn giờ phải xen vào được nhiều lần.
    expect(soLanHenGio).toBeGreaterThanOrEqual(3);
  });
});

describe('NFR-04, P45: chayTheoBuoc chạy generator khi không biết trước số bước', () => {
  function* dem(n: number, dongHo?: { toi: (ms: number) => void }): Generator<number, string, void> {
    for (let i = 0; i < n; i++) {
      dongHo?.toi(5);
      yield i;
    }
    return 'xong';
  }

  it('chạy tới hết, trả giá trị cuối, đưa từng giá trị nhả ra cho hàm nghe', async () => {
    const nghe: number[] = [];
    await expect(chayTheoBuoc(dem(4), { khiNhaGiaTri: (v) => nghe.push(v) })).resolves.toBe('xong');
    expect(nghe).toEqual([0, 1, 2, 3]);
  });

  it('nhả luồng mỗi khi một phần đã dùng hết thời gian', async () => {
    const dongHo = dongHoGia();
    const nhuong = vi.fn(() => Promise.resolve());
    // Mỗi bước 5 ms, mỗi phần 12 ms: nhả sau bước thứ 3, 6, 9.
    await chayTheoBuoc(dem(10, dongHo), { bayGio: dongHo.bayGio, nhuong });
    expect(nhuong).toHaveBeenCalledTimes(3);
  });

  it('bấm Dừng thì từ chối DA-DUNG ở lần nhả luồng kế tiếp, không chạy tiếp', async () => {
    const dung = new AbortController();
    const nghe: number[] = [];
    const hua = chayTheoBuoc(dem(100), {
      tinHieuDung: dung.signal,
      thoiGianMoiPhanMs: 0,
      nhuong: () => (dung.abort(), Promise.resolve()),
      khiNhaGiaTri: (v) => nghe.push(v),
    });
    await expect(hua).rejects.toMatchObject({ ma: 'DA-DUNG' });
    expect(nghe).toEqual([0]);
  });
});

describe('NFR-04: dieuTietTienTrien báo tiến độ vừa đủ cho thanh tiến độ', () => {
  const p = (buoc: number, tongBuoc = 100): TienTrien => ({ buoc, tongBuoc, moTa: 'Đang học' });

  it(`luôn báo lần đầu và lần cuối, ở giữa tối đa một lần mỗi ${CAU_HINH.chayNen.khoangBaoTienTrienMs} ms`, () => {
    const dongHo = dongHoGia();
    const daBao: number[] = [];
    const bao = dieuTietTienTrien((x) => daBao.push(x.buoc), { bayGio: dongHo.bayGio });
    for (let i = 1; i <= 100; i++) {
      bao(p(i));
      dongHo.toi(30);
    }
    // t=0 báo bước 1; rồi mỗi 100 ms (bước 5, 9, ...) ; bước 100 luôn báo.
    expect(daBao[0]).toBe(1);
    expect(daBao.at(-1)).toBe(100);
    expect(daBao.length).toBeLessThanOrEqual(1 + Math.ceil((99 * 30) / 100) + 1);
    for (let k = 1; k < daBao.length - 1; k++) {
      expect(((daBao[k] ?? 0) - (daBao[k - 1] ?? 0)) * 30).toBeGreaterThanOrEqual(100);
    }
  });

  it('báo ngay khi đổi bước mô tả (ví dụ từ "Rút đặc trưng" sang "Đang học")', () => {
    const daBao: string[] = [];
    const bao = dieuTietTienTrien((x) => daBao.push(x.moTa), { bayGio: () => 0 });
    bao({ buoc: 1, tongBuoc: 10, moTa: 'Rút đặc trưng' });
    bao({ buoc: 2, tongBuoc: 10, moTa: 'Rút đặc trưng' });
    bao({ buoc: 1, tongBuoc: 5, moTa: 'Đang học' });
    expect(daBao).toEqual(['Rút đặc trưng', 'Đang học']);
  });
});

/** Module giả: mỗi lần huấn luyện tạo một mô hình có số thứ tự, chờ tới khi test cho xong. */
function moduleGia(): {
  module: ModuleHuanLuyen<number, { so: number }>;
  daGiaiPhong: number[];
  dangChayCungLuc: () => number;
  choXong: (ketQua?: Error) => void;
  tienTrien: () => ((p: TienTrien) => void) | undefined;
} {
  const daGiaiPhong: number[] = [];
  const cho: Array<(loi?: Error) => void> = [];
  let dem = 0;
  let dangChay = 0;
  let maxCungLuc = 0;
  let baoTienTrien: ((p: TienTrien) => void) | undefined;
  return {
    module: {
      async huanLuyen(duLieu, khiCoTienTrien, tinHieuDung) {
        dangChay++;
        maxCungLuc = Math.max(maxCungLuc, dangChay);
        baoTienTrien = khiCoTienTrien;
        const so = ++dem;
        try {
          await new Promise<void>((xong, loi) => {
            cho.push((e) => (e ? loi(e) : xong()));
            // Module thật kiểm tín hiệu giữa các bước; ở đây coi như chỉ kiểm khi được cho xong.
            void tinHieuDung;
          });
          return { so: so * 100 + duLieu };
        } finally {
          dangChay--;
        }
      },
      giaiPhong(m) {
        daGiaiPhong.push(m.so);
      },
    },
    daGiaiPhong,
    dangChayCungLuc: () => maxCungLuc,
    choXong: (loi) => {
      const x = cho.shift();
      if (!x) throw new Error('Không có lần huấn luyện nào đang chờ');
      x(loi);
    },
    tienTrien: () => baoTienTrien,
  };
}

const choChut = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('NFR-04, BA 6a: taoPhienHuanLuyen', () => {
  it('huấn luyện xong thì giữ mô hình mới làm mô hình hiện tại', async () => {
    const g = moduleGia();
    const phien = taoPhienHuanLuyen(g.module);
    expect(phien.trangThai()).toBe('nghi');
    const hua = phien.huanLuyen(7);
    await choChut();
    expect(phien.trangThai()).toBe('dang-chay');
    g.choXong();
    expect(await hua).toEqual({ so: 107 });
    expect(phien.moHinh()).toEqual({ so: 107 });
    await choChut();
    expect(phien.trangThai()).toBe('nghi');
  });

  it('huấn luyện lại thành công thì giải phóng mô hình cũ đúng một lần', async () => {
    const g = moduleGia();
    const phien = taoPhienHuanLuyen(g.module);
    const a = phien.huanLuyen(1);
    await choChut();
    g.choXong();
    await a;
    const b = phien.huanLuyen(2);
    await choChut();
    g.choXong();
    expect(await b).toEqual({ so: 202 });
    expect(g.daGiaiPhong).toEqual([101]);
  });

  it('BA 6a: bấm Dừng thì báo DA-DUNG ngay dù module chưa kịp dừng, mô hình cũ giữ nguyên', async () => {
    const g = moduleGia();
    const phien = taoPhienHuanLuyen(g.module);
    const a = phien.huanLuyen(1);
    await choChut();
    g.choXong();
    await a;
    const b = phien.huanLuyen(2);
    await choChut();
    phien.dung();
    expect(await maLoi(b)).toBe('DA-DUNG');
    expect(phien.moHinh()).toEqual({ so: 101 });
    expect(phien.trangThai()).toBe('dang-dung');
    // Module về muộn với mô hình mới: bị bỏ và giải phóng, không thay mô hình cũ.
    g.choXong();
    await choChut();
    expect(phien.moHinh()).toEqual({ so: 101 });
    expect(g.daGiaiPhong).toEqual([202]);
    expect(phien.trangThai()).toBe('nghi');
  });

  it('BA 6a: module tự ném DA-DUNG thì mô hình cũ giữ nguyên', async () => {
    const g = moduleGia();
    const phien = taoPhienHuanLuyen(g.module);
    const a = phien.huanLuyen(1);
    await choChut();
    g.choXong();
    await a;
    const b = phien.huanLuyen(2);
    await choChut();
    g.choXong(new LoiHuanLuyenMay({ ma: 'DA-DUNG', thongBao: 'x' }));
    expect(await maLoi(b)).toBe('DA-DUNG');
    expect(phien.moHinh()).toEqual({ so: 101 });
    expect(g.daGiaiPhong).toEqual([]);
  });

  it('lỗi khác thì ném nguyên lỗi, mô hình cũ giữ nguyên', async () => {
    const g = moduleGia();
    const phien = taoPhienHuanLuyen(g.module);
    const a = phien.huanLuyen(1);
    await choChut();
    g.choXong();
    await a;
    const loi = new LoiHuanLuyenMay({ ma: 'BR-N02', thongBao: 'Cần ít nhất 2 lớp' });
    const b = phien.huanLuyen(2);
    await choChut();
    g.choXong(loi);
    expect(await loiCua(b)).toBe(loi);
    expect(phien.moHinh()).toEqual({ so: 101 });
  });

  it('module ném lỗi ngay (không qua Promise) thì vẫn thành lời từ chối', async () => {
    const phien = taoPhienHuanLuyen<number, { so: number }>({
      huanLuyen: () => {
        throw new LoiHuanLuyenMay({ ma: 'UC-K1', thongBao: 'Dữ liệu sai' });
      },
      giaiPhong: () => undefined,
    });
    expect(await maLoi(phien.huanLuyen(1))).toBe('UC-K1');
    expect(phien.trangThai()).toBe('nghi');
  });

  it('huấn luyện lần mới thì hủy lần cũ và chờ lần cũ dừng hẳn mới bắt đầu (không chạy hai lần cùng lúc)', async () => {
    const g = moduleGia();
    const phien = taoPhienHuanLuyen(g.module);
    const a = phien.huanLuyen(1);
    await choChut();
    const b = phien.huanLuyen(2);
    expect(await maLoi(a)).toBe('DA-DUNG');
    await choChut();
    expect(g.dangChayCungLuc()).toBe(1);
    g.choXong(); // lần cũ về muộn
    await choChut();
    expect(g.daGiaiPhong).toEqual([101]);
    g.choXong(); // lần mới
    expect(await b).toEqual({ so: 202 });
    expect(g.dangChayCungLuc()).toBe(1);
    expect(phien.moHinh()).toEqual({ so: 202 });
  });

  it('bấm Huấn luyện nhiều lần liền: chỉ lần cuối chạy, các lần giữa không gọi module', async () => {
    const g = moduleGia();
    const huanLuyen = vi.spyOn(g.module, 'huanLuyen');
    const phien = taoPhienHuanLuyen(g.module);
    const a = phien.huanLuyen(1);
    await choChut();
    const b = phien.huanLuyen(2);
    const c = phien.huanLuyen(3);
    expect(await maLoi(b)).toBe('DA-DUNG');
    g.choXong();
    await choChut();
    g.choXong();
    expect(await c).toEqual({ so: 203 });
    expect(await maLoi(a)).toBe('DA-DUNG');
    expect(huanLuyen).toHaveBeenCalledTimes(2);
  });

  it('NFR-04: tiến độ được điều tiết, và không báo nữa sau khi bấm Dừng', async () => {
    const g = moduleGia();
    const dongHo = dongHoGia();
    const phien = taoPhienHuanLuyen(g.module, { bayGio: dongHo.bayGio });
    const daBao: number[] = [];
    const hua = phien.huanLuyen(1, (p) => daBao.push(p.buoc));
    await choChut();
    const bao = g.tienTrien();
    if (!bao) throw new Error('module chưa nhận hàm báo tiến độ');
    bao({ buoc: 1, tongBuoc: 10, moTa: 'Đang học' });
    bao({ buoc: 2, tongBuoc: 10, moTa: 'Đang học' }); // cùng lúc: bị gộp
    dongHo.toi(200);
    bao({ buoc: 3, tongBuoc: 10, moTa: 'Đang học' });
    phien.dung();
    bao({ buoc: 10, tongBuoc: 10, moTa: 'Đang học' });
    expect(daBao).toEqual([1, 3]);
    await loiCua(hua);
  });

  it('datMoHinh (sau khi mở file): hủy lần đang chạy, giải phóng mô hình cũ, kết quả về muộn không đè lên', async () => {
    const g = moduleGia();
    const phien = taoPhienHuanLuyen(g.module);
    const a = phien.huanLuyen(1);
    await choChut();
    g.choXong();
    await a;
    const b = phien.huanLuyen(2);
    await choChut();
    phien.datMoHinh({ so: 999 });
    expect(await maLoi(b)).toBe('DA-DUNG');
    expect(g.daGiaiPhong).toEqual([101]);
    g.choXong();
    await choChut();
    expect(phien.moHinh()).toEqual({ so: 999 });
    expect(g.daGiaiPhong).toEqual([101, 202]);
  });

  it('dong (Kết thúc bài): dừng và giải phóng mô hình ngay, không chờ module; mô hình về muộn cũng bị giải phóng', async () => {
    const g = moduleGia();
    const phien = taoPhienHuanLuyen(g.module);
    const a = phien.huanLuyen(1);
    await choChut();
    g.choXong();
    await a;
    const b = phien.huanLuyen(2);
    await choChut();
    let daDong = false;
    const dong = phien.dong().then(() => (daDong = true));
    // Ngay lúc gọi: mô hình đã giải phóng, chưa cần module trả luồng.
    expect(phien.moHinh()).toBeUndefined();
    expect(g.daGiaiPhong).toEqual([101]);
    expect(await maLoi(b)).toBe('DA-DUNG');
    await choChut();
    expect(daDong).toBe(false); // còn chờ module
    g.choXong();
    await dong;
    expect(phien.moHinh()).toBeUndefined();
    expect(phien.trangThai()).toBe('nghi');
    expect(g.daGiaiPhong).toEqual([101, 202]);
  });

  it('dong: bấm Huấn luyện trong lúc đang đóng thì lần đó cũng bị dừng, không có mô hình nào sống lại sau Kết thúc', async () => {
    const g = moduleGia();
    const huanLuyen = vi.spyOn(g.module, 'huanLuyen');
    const phien = taoPhienHuanLuyen(g.module);
    const a = phien.huanLuyen(1);
    await choChut();
    const dong = phien.dong();
    const b = phien.huanLuyen(2); // bấm trong lúc đóng: xếp hàng chờ lần a
    g.choXong(); // lần a về muộn
    await dong;
    expect(await maLoi(a)).toBe('DA-DUNG');
    expect(await maLoi(b)).toBe('DA-DUNG');
    expect(huanLuyen).toHaveBeenCalledTimes(1); // lần b không kịp gọi module
    expect(phien.moHinh()).toBeUndefined();
    expect(phien.trangThai()).toBe('nghi');
    expect(g.daGiaiPhong).toEqual([101]);
  });

  it('datMoHinh với chính mô hình đang dùng thì không giải phóng nó', async () => {
    const g = moduleGia();
    const phien = taoPhienHuanLuyen(g.module);
    const a = phien.huanLuyen(1);
    await choChut();
    g.choXong();
    await a;
    phien.datMoHinh(phien.moHinh());
    expect(g.daGiaiPhong).toEqual([]);
    expect(phien.moHinh()).toEqual({ so: 101 });
  });

  it('khiDoiTrangThai báo đủ: Đang chạy → Đang dừng → Nghỉ khi module đã trả luồng', async () => {
    const g = moduleGia();
    const daBao: string[] = [];
    const phien = taoPhienHuanLuyen(g.module, { khiDoiTrangThai: (t) => daBao.push(t) });
    const a = phien.huanLuyen(1);
    phien.dung();
    await loiCua(a);
    expect(daBao).toEqual(['dang-chay', 'dang-dung']);
    await choChut();
    g.choXong();
    await choChut();
    expect(daBao).toEqual(['dang-chay', 'dang-dung', 'nghi']);
    const b = phien.huanLuyen(2);
    await choChut();
    g.choXong();
    await b;
    await choChut();
    expect(daBao).toEqual(['dang-chay', 'dang-dung', 'nghi', 'dang-chay', 'nghi']);
  });

  it('giải phóng mô hình lỗi thì không làm hỏng phiên', async () => {
    let lan = 0;
    const phien = taoPhienHuanLuyen<number, number>({
      huanLuyen: (d) => Promise.resolve(d),
      giaiPhong: () => {
        lan++;
        throw new Error('dọn lỗi');
      },
    });
    await phien.huanLuyen(1);
    expect(await phien.huanLuyen(2)).toBe(2);
    expect(phien.moHinh()).toBe(2);
    expect(lan).toBe(1);
  });
});
