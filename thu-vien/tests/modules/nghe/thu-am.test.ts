import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import type { AmNhieuKenh } from '../../../src/modules/nghe/tep-am.js';
import { ghiMauAm, loiMicro, nhanNhieuTepAm, nhanTepAm, type MoiTruongAm } from '../../../src/modules/nghe/thu-am.js';
import { songSin, taoWav, tepCo } from './am-mau.js';

const TAN_SO = CAU_HINH.nghe.tanSoLayMau;
const LUONG = {} as MediaStream;

interface TuyChonGia {
  readonly giaiMa?: AmNhieuKenh | Error;
  readonly tanSoMicro?: number;
  readonly moThuAmLoi?: Error;
}

/**
 * Trình duyệt giả. `giaiMaNen` trả `giaiMa` (mặc định 2 giây im lặng ở 16 kHz). `moThuAm` giữ lại hàm nhận
 * khối tiếng để test tự đẩy tiếng micro vào bằng `day`.
 */
function taoMoiTruongGia(tuyChon: TuyChonGia = {}) {
  let khiCoKhoi: ((kenh: Float32Array[]) => void) | undefined;
  const dong = vi.fn(() => Promise.resolve());
  const giaiMaNen = vi.fn<MoiTruongAm['giaiMaNen']>(() => {
    const kq = tuyChon.giaiMa ?? { tanSo: TAN_SO, kenh: [new Float32Array(2 * TAN_SO)] };
    return kq instanceof Error ? Promise.reject(kq) : Promise.resolve(kq);
  });
  const moThuAm = vi.fn<MoiTruongAm['moThuAm']>((_luong, nhan) => {
    if (tuyChon.moThuAmLoi) return Promise.reject(tuyChon.moThuAmLoi);
    khiCoKhoi = nhan;
    return Promise.resolve({ tanSo: tuyChon.tanSoMicro ?? 48_000, dong });
  });
  const moiTruong: MoiTruongAm = { giaiMaNen, moThuAm };
  return {
    moiTruong,
    giaiMaNen,
    moThuAm,
    dong,
    day(kenh: Float32Array[]): void {
      if (!khiCoKhoi) throw new Error('micro chưa mở');
      khiCoKhoi(kenh);
    },
  };
}

async function choMoMicro(gia: ReturnType<typeof taoMoiTruongGia>): Promise<void> {
  await vi.waitFor(() => expect(gia.moThuAm).toHaveBeenCalled());
  await Promise.resolve();
  await Promise.resolve();
}

async function batLoi(p: Promise<unknown>): Promise<LoiHuanLuyenMay> {
  try {
    await p;
  } catch (loi) {
    if (loi instanceof LoiHuanLuyenMay) return loi;
    throw loi;
  }
  throw new Error('không ném lỗi');
}

/** Blob giả chỉ có cỡ, đếm số lần bị đọc. */
function tepGia(size: number, ten: string) {
  const arrayBuffer = vi.fn(() => Promise.resolve(new ArrayBuffer(0)));
  const tep = Object.defineProperties(Object.create(Blob.prototype) as Blob, {
    size: { value: size },
    name: { value: ten },
    arrayBuffer: { value: arrayBuffer },
  });
  return { tep, arrayBuffer };
}

const mp3 = (): Uint8Array<ArrayBuffer> => {
  const b = new Uint8Array(400);
  b.set([0x49, 0x44, 0x33, 4]);
  return b;
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('nhanTepAm: file tải lên thành các mẫu 1 giây (UC-N2, BR-N04, BR-N05)', () => {
  it('BR-N04, BR-N05: WAV 2,5 giây 48 kHz hai kênh ra 3 mẫu 16.000 điểm, không nhờ trình duyệt giải mã', async () => {
    const gia = taoMoiTruongGia();
    const trai = songSin(440, 48_000, 120_000, 0.4);
    const mau = await nhanTepAm(tepCo(taoWav([trai, trai], { tanSo: 48_000 }), 'vo-tay.wav'), gia.moiTruong);
    expect(mau).toHaveLength(3);
    for (const m of mau) expect(m.diem).toHaveLength(TAN_SO);
    expect(gia.giaiMaNen).not.toHaveBeenCalled();
  });

  it('P61: MP3 nhờ trình duyệt giải mã thẳng ra 16 kHz rồi đi tiếp cùng đường với WAV', async () => {
    const gia = taoMoiTruongGia({ giaiMa: { tanSo: TAN_SO, kenh: [songSin(440, TAN_SO, 2 * TAN_SO)] } });
    const bytes = mp3();
    const mau = await nhanTepAm(tepCo(bytes, 'huyt-sao.mp3'), gia.moiTruong);
    expect(mau).toHaveLength(2);
    expect(gia.giaiMaNen).toHaveBeenCalledWith(bytes, 'mp3', TAN_SO);
  });

  it('P61: định dạng đọc từ byte đầu file, không theo đuôi tên', async () => {
    const gia = taoMoiTruongGia();
    // Tên .mp3 mà nội dung là WAV: đọc như WAV.
    const mau = await nhanTepAm(tepCo(taoWav([new Float32Array(TAN_SO)]), 'nhan.mp3'), gia.moiTruong);
    expect(mau).toHaveLength(1);
    expect(gia.giaiMaNen).not.toHaveBeenCalled();
    // Tên .wav mà nội dung là chữ: từ chối.
    const loi = await batLoi(nhanTepAm(tepCo(new TextEncoder().encode('không phải âm thanh'), 'gia.wav'), gia.moiTruong));
    expect(loi.ma).toBe('UC-N2');
    expect(loi.viTri).toEqual({ tep: 'gia.wav' });
    expect(loi.thongBao).toContain('gia.wav');
  });

  it('BR-N04, P11: file ngắn hơn nửa giây báo BR-N04 kèm tên file', async () => {
    const gia = taoMoiTruongGia();
    const loi = await batLoi(nhanTepAm(tepCo(taoWav([new Float32Array(TAN_SO / 2 - 16)]), 'ngan.wav'), gia.moiTruong));
    expect(loi.ma).toBe('BR-N04');
    expect(loi.viTri).toEqual({ tep: 'ngan.wav' });
    expect(loi.thongBao).toContain('ngan.wav');
  });

  it('P61: file rỗng hay quá 12 MB bị từ chối trước khi đọc nội dung', async () => {
    const gia = taoMoiTruongGia();
    const rong = tepGia(0, 'rong.wav');
    expect((await batLoi(nhanTepAm(rong.tep, gia.moiTruong))).ma).toBe('UC-N2');
    const to = tepGia(CAU_HINH.nghe.tepAmToiDa + 1, 'to.wav');
    const loi = await batLoi(nhanTepAm(to.tep, gia.moiTruong));
    expect(loi.ma).toBe('UC-N2');
    expect(loi.viTri).toEqual({ tep: 'to.wav' });
    expect(rong.arrayBuffer).not.toHaveBeenCalled();
    expect(to.arrayBuffer).not.toHaveBeenCalled();
  });

  it('P61: file nén quá 1 MB bị từ chối trước khi giải mã; WAV cùng cỡ thì vẫn đọc', async () => {
    const gia = taoMoiTruongGia();
    const to = new Uint8Array(CAU_HINH.nghe.tepAmNenToiDa + 1);
    to.set([0x4f, 0x67, 0x67, 0x53]); // OggS
    const loi = await batLoi(nhanTepAm(tepCo(to, 'dai.ogg'), gia.moiTruong));
    expect(loi.ma).toBe('UC-N2');
    expect(gia.giaiMaNen).not.toHaveBeenCalled();
    const vuaDu = new Uint8Array(CAU_HINH.nghe.tepAmNenToiDa);
    vuaDu.set([0x4f, 0x67, 0x67, 0x53]);
    await nhanTepAm(tepCo(vuaDu, 'vua.ogg'), gia.moiTruong);
    expect(gia.giaiMaNen).toHaveBeenCalledTimes(1);
    const wav = taoWav([new Float32Array(Math.ceil((CAU_HINH.nghe.tepAmNenToiDa + 2) / 2))], { tanSo: 16_000 });
    expect(wav.length).toBeGreaterThan(CAU_HINH.nghe.tepAmNenToiDa);
    expect(await nhanTepAm(tepCo(wav, 'dai.wav'), gia.moiTruong)).not.toHaveLength(0);
  });

  it('P61: trình duyệt giải mã lỗi, hay giải ra dài quá 60 giây, đều báo UC-N2 kèm tên file', async () => {
    const hong = taoMoiTruongGia({ giaiMa: new Error('EncodingError') });
    const loi = await batLoi(nhanTepAm(tepCo(mp3(), 'hong.mp3'), hong.moiTruong));
    expect(loi.ma).toBe('UC-N2');
    expect(loi.viTri).toEqual({ tep: 'hong.mp3' });
    expect(loi.thongBao).not.toContain('EncodingError');
    const dai = taoMoiTruongGia({ giaiMa: { tanSo: TAN_SO, kenh: [new Float32Array(61 * TAN_SO)] } });
    expect((await batLoi(nhanTepAm(tepCo(mp3(), 'dai.mp3'), dai.moiTruong))).ma).toBe('UC-N2');
  });

  it('P39: đã bấm Dừng thì báo DA-DUNG, không đổi tần số', async () => {
    const gia = taoMoiTruongGia();
    const dung = new AbortController();
    dung.abort();
    const loi = await batLoi(nhanTepAm(tepCo(taoWav([new Float32Array(TAN_SO)]), 'a.wav'), gia.moiTruong, dung.signal));
    expect(loi.ma).toBe('DA-DUNG');
  });

  it('P61: file không đọc được (bị xóa, đổi sau khi chọn) báo UC-N2', async () => {
    const gia = taoMoiTruongGia();
    const { tep, arrayBuffer } = tepGia(100, 'mat.wav');
    arrayBuffer.mockRejectedValueOnce(new DOMException('NotReadableError'));
    const loi = await batLoi(nhanTepAm(tep, gia.moiTruong));
    expect(loi.ma).toBe('UC-N2');
    expect(loi.viTri).toEqual({ tep: 'mat.wav' });
  });
});

describe('nhanNhieuTepAm: nhiều file một lượt (UC-N2)', () => {
  it('UC-N2: file hỏng bị bỏ kèm tên, file tốt vẫn nhận, báo tiến độ từng file', async () => {
    const gia = taoMoiTruongGia();
    const tienTrien: number[] = [];
    const kq = await nhanNhieuTepAm(
      [
        tepCo(taoWav([new Float32Array(TAN_SO)]), 'a.wav'),
        tepCo(new TextEncoder().encode('chữ'), 'b.wav'),
        tepCo(taoWav([new Float32Array(100)]), 'c.wav'),
        tepCo(taoWav([new Float32Array(2 * TAN_SO)]), 'd.wav'),
      ],
      { moiTruong: gia.moiTruong, khiTienTrien: (p) => tienTrien.push(p.buoc) },
    );
    expect(kq.mau.map((m) => m.tenTep)).toEqual(['a.wav', 'd.wav', 'd.wav']);
    expect(kq.loi.map((l) => [l.ma, l.viTri])).toEqual([
      ['UC-N2', { tep: 'b.wav' }],
      ['BR-N04', { tep: 'c.wav' }],
    ]);
    expect(kq.daDung).toBe(false);
    expect(tienTrien).toEqual([1, 2, 3, 4]);
  });

  it('UC-N2: bấm Dừng thì trả các file đọc xong trước đó, không đọc file kế tiếp', async () => {
    const gia = taoMoiTruongGia();
    const dung = new AbortController();
    const kq = await nhanNhieuTepAm(
      [tepCo(taoWav([new Float32Array(TAN_SO)]), 'a.wav'), tepCo(mp3(), 'b.mp3')],
      { moiTruong: gia.moiTruong, tinHieuDung: dung.signal, khiTienTrien: () => dung.abort() },
    );
    expect(kq.mau.map((m) => m.tenTep)).toEqual(['a.wav']);
    expect(kq.daDung).toBe(true);
    expect(gia.giaiMaNen).not.toHaveBeenCalled();
  });

  it('P39: bấm Dừng giữa một file thì bỏ file đó, trả các file đọc xong trước, không ghi lỗi', async () => {
    const dung = new AbortController();
    const gia = taoMoiTruongGia({ giaiMa: { tanSo: TAN_SO, kenh: [new Float32Array(3 * TAN_SO)] } });
    gia.giaiMaNen.mockImplementationOnce(() => {
      dung.abort();
      return Promise.resolve({ tanSo: TAN_SO, kenh: [new Float32Array(3 * TAN_SO)] });
    });
    const kq = await nhanNhieuTepAm(
      [tepCo(taoWav([new Float32Array(TAN_SO)]), 'a.wav'), tepCo(mp3(), 'b.mp3'), tepCo(mp3(), 'c.mp3')],
      { moiTruong: gia.moiTruong, tinHieuDung: dung.signal },
    );
    expect(kq.mau.map((m) => m.tenTep)).toEqual(['a.wav']);
    expect(kq.loi).toEqual([]);
    expect(kq.daDung).toBe(true);
    expect(gia.giaiMaNen).toHaveBeenCalledTimes(1);
  });

  it('P61: lỗi lạ không phải do file thì ném ra', async () => {
    const gia = taoMoiTruongGia();
    const loiLa = new RangeError('lỗi của giao diện');
    await expect(
      nhanNhieuTepAm([tepCo(taoWav([new Float32Array(TAN_SO)]), 'a.wav')], {
        moiTruong: gia.moiTruong,
        khiTienTrien: () => {
          throw loiLa;
        },
      }),
    ).rejects.toBe(loiLa);
  });
});

describe('ghiMauAm: ghi 1 giây từ micro (UC-N2, BR-N04, BR-N05)', () => {
  it('BR-N04, BR-N05: micro 48 kHz hai kênh, khối 128 điểm, ra đúng một mẫu 16.000 điểm và đóng micro', async () => {
    const gia = taoMoiTruongGia({ tanSoMicro: 48_000 });
    const tiLe: number[] = [];
    const p = ghiMauAm(LUONG, { moiTruong: gia.moiTruong, khiTienTrien: (t) => tiLe.push(t) });
    await choMoMicro(gia);
    const sin = songSin(440, 48_000, 48_000 + 1000, 0.4);
    for (let i = 0; i < sin.length; i += 128) {
      const khoi = sin.slice(i, i + 128);
      gia.day([khoi, khoi]);
    }
    const mau = await p;
    expect(mau.diem).toHaveLength(TAN_SO);
    expect(gia.dong).toHaveBeenCalledTimes(1);
    expect(tiLe.at(-1)).toBe(1);
    expect(tiLe.every((t, i) => i === 0 || t >= tiLe[i - 1]!)).toBe(true);
  });

  it('BR-N05: tiếng micro và file WAV cùng nội dung ra cùng một mẫu (một hàm tiền xử lý)', async () => {
    const trai = songSin(523, 44_100, 44_100, 0.3);
    const phai = songSin(330, 44_100, 44_100, 0.2);
    const gia = taoMoiTruongGia({ tanSoMicro: 44_100 });
    const p = ghiMauAm(LUONG, { moiTruong: gia.moiTruong });
    await choMoMicro(gia);
    for (let i = 0; i < 44_100; i += 1000) gia.day([trai.slice(i, i + 1000), phai.slice(i, i + 1000)]);
    const tuMicro = await p;
    // WAV 32 bit thực giữ nguyên số float32.
    const tuTep = await nhanTepAm(
      tepCo(taoWav([trai, phai], { tanSo: 44_100, soBit: 32, dinhDang: 3 }), 'a.wav'),
      gia.moiTruong,
    );
    expect(tuTep).toHaveLength(1);
    expect([...tuMicro.diem]).toEqual([...tuTep[0]!.diem]);
  });

  it('P61: khối đến sau khi đã đủ 1 giây bị bỏ, không làm hỏng mẫu, không báo tiến độ nữa', async () => {
    const gia = taoMoiTruongGia({ tanSoMicro: 16_000 });
    const tiLe: number[] = [];
    const p = ghiMauAm(LUONG, { moiTruong: gia.moiTruong, khiTienTrien: (t) => tiLe.push(t) });
    await choMoMicro(gia);
    gia.day([new Float32Array(16_000).fill(0.5)]);
    const soLanBao = tiLe.length;
    gia.day([new Float32Array(16_000).fill(-0.5)]);
    gia.day([new Float32Array(100).fill(-0.5)]);
    const mau = await p;
    expect(mau.diem.every((x) => x === 0.5)).toBe(true);
    expect(tiLe).toHaveLength(soLanBao);
  });

  it('UC-N2: bấm Dừng khi đang ghi thì báo DA-DUNG và đóng micro', async () => {
    const gia = taoMoiTruongGia();
    const dung = new AbortController();
    const p = ghiMauAm(LUONG, { moiTruong: gia.moiTruong, tinHieuDung: dung.signal });
    await choMoMicro(gia);
    gia.day([new Float32Array(1000)]);
    dung.abort();
    expect((await batLoi(p)).ma).toBe('DA-DUNG');
    expect(gia.dong).toHaveBeenCalledTimes(1);
  });

  it('UC-N2: đã bấm Dừng từ trước thì không mở micro', async () => {
    const gia = taoMoiTruongGia();
    const dung = new AbortController();
    dung.abort();
    expect((await batLoi(ghiMauAm(LUONG, { moiTruong: gia.moiTruong, tinHieuDung: dung.signal }))).ma).toBe('DA-DUNG');
    expect(gia.moThuAm).not.toHaveBeenCalled();
  });

  it('UC-N2: bấm Dừng lúc micro đang mở thì đóng micro ngay khi mở xong', async () => {
    const gia = taoMoiTruongGia();
    const dung = new AbortController();
    let moXong!: () => void;
    gia.moThuAm.mockImplementationOnce(
      () => new Promise((giai) => (moXong = () => giai({ tanSo: 48_000, dong: gia.dong }))),
    );
    const p = ghiMauAm(LUONG, { moiTruong: gia.moiTruong, tinHieuDung: dung.signal });
    await vi.waitFor(() => expect(gia.moThuAm).toHaveBeenCalled());
    dung.abort();
    moXong();
    expect((await batLoi(p)).ma).toBe('DA-DUNG');
    await vi.waitFor(() => expect(gia.dong).toHaveBeenCalledTimes(1));
  });

  it('P61: micro không gửi đủ tiếng sau 1 giây cộng 3 giây thì báo UC-N2 và đóng micro', async () => {
    vi.useFakeTimers();
    const gia = taoMoiTruongGia();
    const p = ghiMauAm(LUONG, { moiTruong: gia.moiTruong });
    const loi = batLoi(p);
    await vi.advanceTimersByTimeAsync(0);
    gia.day([new Float32Array(1000)]);
    await vi.advanceTimersByTimeAsync(1000 + CAU_HINH.nghe.choMicroToiDaMs - 1);
    expect(gia.dong).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect((await loi).ma).toBe('UC-N2');
    expect(gia.dong).toHaveBeenCalledTimes(1);
  });

  it('P61: mở micro treo (worklet không nạp xong) thì vẫn hết giờ báo UC-N2; mở xong muộn thì đóng ngay', async () => {
    vi.useFakeTimers();
    const gia = taoMoiTruongGia();
    let moXong!: () => void;
    gia.moThuAm.mockImplementationOnce(
      () => new Promise((giai) => (moXong = () => giai({ tanSo: 48_000, dong: gia.dong }))),
    );
    const loi = batLoi(ghiMauAm(LUONG, { moiTruong: gia.moiTruong }));
    await vi.advanceTimersByTimeAsync(1000 + CAU_HINH.nghe.choMicroToiDaMs);
    expect((await loi).ma).toBe('UC-N2');
    expect(gia.dong).not.toHaveBeenCalled();
    moXong();
    await vi.advanceTimersByTimeAsync(0);
    expect(gia.dong).toHaveBeenCalledTimes(1);
  });

  it('UC-N2: bấm Dừng khi micro đang mở (chưa xong) thì báo DA-DUNG ngay, không chờ micro', async () => {
    const gia = taoMoiTruongGia();
    const dung = new AbortController();
    let moXong!: () => void;
    gia.moThuAm.mockImplementationOnce(
      () => new Promise((giai) => (moXong = () => giai({ tanSo: 48_000, dong: gia.dong }))),
    );
    const p = ghiMauAm(LUONG, { moiTruong: gia.moiTruong, tinHieuDung: dung.signal });
    await vi.waitFor(() => expect(gia.moThuAm).toHaveBeenCalled());
    dung.abort();
    expect((await batLoi(p)).ma).toBe('DA-DUNG');
    moXong();
    await vi.waitFor(() => expect(gia.dong).toHaveBeenCalledTimes(1));
  });

  it('P61: không mở được micro thì báo UC-N2, không chép lời lỗi gốc', async () => {
    const gia = taoMoiTruongGia({ moThuAmLoi: new Error('AudioWorklet chi tiết nội bộ') });
    const loi = await batLoi(ghiMauAm(LUONG, { moiTruong: gia.moiTruong }));
    expect(loi.ma).toBe('UC-N2');
    expect(loi.thongBao).not.toContain('AudioWorklet');
  });

  it('P61: micro có tần số lạ (ngoài 8–96 kHz) thì báo UC-N2 ngay, không chờ hết giờ, và đóng micro', async () => {
    vi.useFakeTimers();
    for (const tanSoMicro of [192_000, 4_000]) {
      const gia = taoMoiTruongGia({ tanSoMicro });
      let loi: unknown;
      ghiMauAm(LUONG, { moiTruong: gia.moiTruong }).catch((l: unknown) => (loi = l));
      await vi.advanceTimersByTimeAsync(0);
      expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
      expect((loi as LoiHuanLuyenMay).ma).toBe('UC-N2');
      expect((loi as LoiHuanLuyenMay).thongBao).toContain('Micro này không dùng được');
      expect(gia.dong).toHaveBeenCalledTimes(1);
    }
  });
});

describe('loiMicro: bị từ chối quyền hay không có micro vẫn dùng được bằng cách tải file (luồng 3a)', () => {
  const coMicro = (): void => {
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.resolve() } });
  };

  it('UC-N2, luồng 3a: từ chối quyền thì chỉ cách cấp lại quyền micro và nhắc tải file', () => {
    coMicro();
    for (const ten of ['NotAllowedError', 'PermissionDeniedError']) {
      const loi = loiMicro(new DOMException('Permission denied by user', ten));
      expect(loi.ma).toBe('UC-N2');
      expect(loi.thongBao).toMatch(/ổ khóa/);
      expect(loi.thongBao).toMatch(/Micro/);
      expect(loi.thongBao).toMatch(/tải file âm thanh lên/);
    }
  });

  it('UC-N2: trang bị chặn theo chính sách thì không chỉ bấm ổ khóa, bảo báo thầy cô', () => {
    coMicro();
    const loi = loiMicro(new DOMException('x', 'SecurityError'));
    expect(loi.ma).toBe('UC-N2');
    expect(loi.thongBao).not.toMatch(/ổ khóa/);
    expect(loi.thongBao).toMatch(/báo thầy cô/);
    expect(loi.thongBao).toMatch(/tải file âm thanh lên/);
  });

  it('UC-N2: không có micro, micro bận, lỗi lạ đều có câu riêng, không chép lời lỗi gốc', () => {
    coMicro();
    expect(loiMicro(new DOMException('x', 'NotFoundError')).thongBao).toMatch(/Không tìm thấy micro/);
    expect(loiMicro(new DOMException('x', 'OverconstrainedError')).thongBao).toMatch(/Không tìm thấy micro/);
    expect(loiMicro(new DOMException('x', 'NotReadableError')).thongBao).toMatch(/ứng dụng khác/);
    const la = loiMicro(new Error('chi tiết nội bộ của trình duyệt'));
    expect(la.ma).toBe('UC-N2');
    expect(la.thongBao).not.toContain('chi tiết nội bộ');
    expect(la.thongBao).toMatch(/tải file âm thanh lên/);
    expect(loiMicro(null).ma).toBe('UC-N2');
  });

  it('NFR-08: trang không có HTTPS (không có mediaDevices) thì báo cần https, vẫn tải file được', () => {
    vi.stubGlobal('navigator', {});
    const loi = loiMicro(new TypeError("Cannot read properties of undefined (reading 'getUserMedia')"));
    expect(loi.ma).toBe('NFR-08');
    expect(loi.thongBao).toMatch(/https/);
    expect(loi.thongBao).toMatch(/tải file âm thanh lên/);
  });
});
