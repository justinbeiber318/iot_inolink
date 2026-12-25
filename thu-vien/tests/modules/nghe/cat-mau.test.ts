import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { catMau, doiTanSo, songAm, taoBoDoiTanSo, ve16kMono, veMono } from '../../../src/modules/nghe/cat-mau.js';
import { rms, songSin } from './am-mau.js';

const TAN_SO = CAU_HINH.nghe.tanSoLayMau;

/** Biên độ thành phần tần số `tan` (phép chiếu lên sin và cos), bỏ `bien` điểm ở hai đầu. */
function bienDoTai(am: Float32Array, tan: number, tanSo: number, bien = 200): number {
  let s = 0;
  let c = 0;
  for (let i = bien; i < am.length - bien; i++) {
    const g = (2 * Math.PI * tan * i) / tanSo;
    s += am[i]! * Math.sin(g);
    c += am[i]! * Math.cos(g);
  }
  return (2 * Math.hypot(s, c)) / (am.length - 2 * bien);
}

describe('veMono (BR-N05)', () => {
  it('BR-N05: lấy trung bình các kênh, một kênh thì chép ra mảng mới', () => {
    const trai = new Float32Array([0.2, 0.4, -0.6]);
    const phai = new Float32Array([0.4, 0, 0.2]);
    const mono = veMono([trai, phai]);
    expect([...mono].map((x) => +x.toFixed(6))).toEqual([0.3, 0.2, -0.2]);
    const mot = veMono([trai]);
    expect(mot).not.toBe(trai);
    expect([...mot]).toEqual([...trai]);
  });

  it('P60: số không hữu hạn thành 0, số vượt [-1, 1] bị chặn lại', () => {
    const mono = veMono([new Float32Array([Number.NaN, Infinity, -Infinity, 3, -2, 0.5])]);
    expect([...mono]).toEqual([0, 0, 0, 1, -1, 0.5]);
  });

  it('P60: kênh dài khác nhau thì lấy theo kênh ngắn nhất; không có kênh thì rỗng', () => {
    expect(veMono([new Float32Array(5), new Float32Array(3)])).toHaveLength(3);
    expect(veMono([])).toHaveLength(0);
  });
});

describe('doiTanSo: đổi tần số lấy mẫu (BR-N05, P60)', () => {
  it('BR-N05: cùng tần số thì chép nguyên, không dùng chung mảng', () => {
    const am = songSin(440, TAN_SO, 1000);
    const ra = doiTanSo(am, TAN_SO, TAN_SO);
    expect(ra).not.toBe(am);
    expect([...ra]).toEqual([...am]);
  });

  it('BR-N05: 1 giây ở 48 kHz, 44,1 kHz, 22,05 kHz, 8 kHz ra đúng 16.000 điểm', () => {
    for (const tanSo of [48_000, 44_100, 22_050, 8_000, 96_000]) {
      expect(doiTanSo(new Float32Array(tanSo), tanSo, TAN_SO)).toHaveLength(TAN_SO);
    }
  });

  it('BR-N05: tiếng 1 kHz giữ nguyên tần số và độ lớn khi hạ 48 kHz về 16 kHz và nâng 8 kHz lên 16 kHz', () => {
    for (const tanSo of [48_000, 44_100, 8_000]) {
      const ra = doiTanSo(songSin(1000, tanSo, tanSo, 0.5), tanSo, TAN_SO);
      expect(bienDoTai(ra, 1000, TAN_SO)).toBeCloseTo(0.5, 2);
      // So với sóng 1 kHz dựng thẳng ở 16 kHz.
      const dich = songSin(1000, TAN_SO, TAN_SO, 0.5);
      let lech = 0;
      for (let i = 200; i < TAN_SO - 200; i++) lech = Math.max(lech, Math.abs(ra[i]! - dich[i]!));
      expect(lech).toBeLessThan(0.01);
    }
  });

  it('P60: tiếng cao hơn 8 kHz bị lọc khi hạ về 16 kHz, không dội thành tiếng giả', () => {
    // 12 kHz ở 48 kHz: lấy mẫu thẳng mỗi 3 điểm sẽ thành tiếng 4 kHz to như cũ.
    const ra = doiTanSo(songSin(12_000, 48_000, 48_000, 0.5), 48_000, TAN_SO);
    expect(rms(ra, 200, ra.length - 200)).toBeLessThan(0.005);
    const ra2 = doiTanSo(songSin(9_000, 44_100, 44_100, 0.5), 44_100, TAN_SO);
    expect(rms(ra2, 200, ra2.length - 200)).toBeLessThan(0.005);
  });

  it('P60: tiếng một chiều (số không đổi) giữ đúng tuyệt đối giá trị ở giữa đoạn', () => {
    for (const tanSo of [44_100, 48_000, 8_000]) {
      const ra = doiTanSo(new Float32Array(tanSo).fill(0.25), tanSo, TAN_SO);
      for (let i = 200; i < ra.length - 200; i += 97) expect(ra[i]).toBe(0.25);
    }
  });

  it('P60: tần số lẻ có chu kỳ pha dài (8.001 Hz, 44.099 Hz) tính trực tiếp, vẫn đúng tần số và lọc tiếng cao', () => {
    for (const tanSo of [8_001, 44_099]) {
      const ra = doiTanSo(songSin(1000, tanSo, tanSo, 0.5), tanSo, TAN_SO);
      expect(ra).toHaveLength(TAN_SO);
      expect(bienDoTai(ra, 1000, TAN_SO)).toBeCloseTo(0.5, 2);
    }
    const cao = doiTanSo(songSin(12_000, 44_099, 44_099, 0.5), 44_099, TAN_SO);
    expect(rms(cao, 200, cao.length - 200)).toBeLessThan(0.005);
    const motChieu = doiTanSo(new Float32Array(44_099).fill(0.25), 44_099, TAN_SO);
    for (let i = 200; i < motChieu.length - 200; i += 97) expect(motChieu[i]).toBe(0.25);
  });

  it('P60: bảng theo pha và cách tính trực tiếp ra gần như cùng số', () => {
    const am = songSin(700, 48_000, 48_000);
    am.set(songSin(5_000, 48_000, 24_000, 0.2), 12_000);
    // 48.000 Hz dùng bảng theo pha; 48.000,5 Hz buộc tính trực tiếp, lệch vị trí rất ít.
    const theoPha = doiTanSo(am, 48_000, TAN_SO);
    const trucTiep = doiTanSo(am, 48_000.0000001, TAN_SO);
    let lech = 0;
    for (let i = 0; i < TAN_SO; i++) lech = Math.max(lech, Math.abs(theoPha[i]! - trucTiep[i]!));
    expect(lech).toBeLessThan(1e-4);
  });

  it('P60, P39: đổi từng đoạn 1.600 điểm ra, làm theo thứ tự nào cũng ra cùng số với một lượt', () => {
    for (const tanSo of [44_100, 44_099]) {
      const am = songSin(700, tanSo, tanSo * 2);
      const bo = taoBoDoiTanSo(am, tanSo, TAN_SO);
      expect(bo.soDoan).toBe(20);
      for (let i = bo.soDoan - 1; i >= 0; i--) bo.lamDoan(i);
      expect([...bo.ra]).toEqual([...doiTanSo(am, tanSo, TAN_SO)]);
    }
    expect(taoBoDoiTanSo(new Float32Array(10), TAN_SO, TAN_SO).soDoan).toBe(0);
  });

  it('P60: cùng số vào thì cùng số ra (P8)', () => {
    const am = songSin(700, 44_100, 44_100);
    expect([...doiTanSo(am, 44_100, TAN_SO)]).toEqual([...doiTanSo(am, 44_100, TAN_SO)]);
  });

  it('P60: tần số không hợp lệ thì báo NOI-BO; mảng rỗng ra rỗng', () => {
    expect(() => doiTanSo(new Float32Array(10), 0, TAN_SO)).toThrow(expect.objectContaining({ ma: 'NOI-BO' }));
    expect(() => doiTanSo(new Float32Array(10), Number.NaN, TAN_SO)).toThrow(expect.objectContaining({ ma: 'NOI-BO' }));
    expect(doiTanSo(new Float32Array(0), 48_000, TAN_SO)).toHaveLength(0);
  });
});

describe('ve16kMono: hàm duy nhất đưa âm thanh về 16 kHz một kênh (BR-N05)', () => {
  it('BR-N05: hai kênh 48 kHz ra một kênh 16 kHz là trung bình hai kênh', () => {
    const trai = songSin(500, 48_000, 48_000, 0.4);
    const phai = songSin(500, 48_000, 48_000, 0.2);
    const ra = ve16kMono({ kenh: [trai, phai], tanSo: 48_000 });
    expect(ra).toHaveLength(TAN_SO);
    expect(bienDoTai(ra, 500, TAN_SO)).toBeCloseTo(0.3, 2);
  });
});

describe('catMau: cắt mẫu 1 giây (BR-N04, P11)', () => {
  const giay = (s: number): Float32Array => {
    const am = new Float32Array(Math.round(s * TAN_SO));
    for (let i = 0; i < am.length; i++) am[i] = ((i % 100) + 1) / 1000;
    return am;
  };

  it('BR-N04: đúng 1 giây ra 1 mẫu 16.000 điểm', () => {
    const mau = catMau(giay(1));
    expect(mau).toHaveLength(1);
    expect(mau[0]).toHaveLength(TAN_SO);
  });

  it('BR-N04, P11: 2,5 giây ra 3 mẫu, mẫu cuối chèn im lặng cho đủ 1 giây', () => {
    const am = giay(2.5);
    const mau = catMau(am);
    expect(mau).toHaveLength(3);
    expect(mau[1]![0]).toBe(am[TAN_SO]);
    expect(mau[2]![0]).toBe(am[2 * TAN_SO]);
    expect(mau[2]![TAN_SO / 2 - 1]).toBe(am[am.length - 1]);
    expect(mau[2]!.subarray(TAN_SO / 2).every((x) => x === 0)).toBe(true);
  });

  it('P11: phần thừa đúng 0,5 giây thì giữ, ngắn hơn một điểm thì bỏ', () => {
    expect(catMau(giay(1.5))).toHaveLength(2);
    expect(catMau(new Float32Array(TAN_SO + TAN_SO / 2 - 1))).toHaveLength(1);
    expect(catMau(new Float32Array(TAN_SO / 2))).toHaveLength(1);
    expect(catMau(new Float32Array(TAN_SO / 2 - 1))).toHaveLength(0);
    expect(catMau(new Float32Array(0))).toHaveLength(0);
  });

  it('BR-N04: mỗi mẫu là mảng riêng đúng 16.000 điểm, không giữ cả file trong bộ nhớ', () => {
    for (const mau of catMau(giay(3.7))) {
      expect(mau).toHaveLength(TAN_SO);
      expect(mau.buffer.byteLength).toBe(TAN_SO * 4);
    }
  });
});

describe('songAm: số liệu vẽ hình sóng âm (UC-N2)', () => {
  it('UC-N2: mỗi cột có điểm thấp nhất và cao nhất của phần âm thanh ứng với cột đó', () => {
    const am = new Float32Array([0.1, -0.5, 0.3, 0.9, -0.2, 0]);
    expect(songAm(am, 3)).toEqual({
      thap: [-0.5, 0.3, -0.2].map((x) => Math.fround(x)),
      cao: [0.1, 0.9, 0].map((x) => Math.fround(x)),
    });
  });

  it('UC-N2: nhiều cột hơn số điểm thì mỗi điểm một cột; rỗng hay 0 cột ra rỗng', () => {
    expect(songAm(new Float32Array([0.5, -0.5]), 10).cao).toHaveLength(2);
    expect(songAm(new Float32Array(0), 10)).toEqual({ thap: [], cao: [] });
    expect(songAm(new Float32Array(5), 0)).toEqual({ thap: [], cao: [] });
  });
});
