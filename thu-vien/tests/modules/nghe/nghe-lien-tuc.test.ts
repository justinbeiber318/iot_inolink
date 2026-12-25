import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import { catMau, ve16kMono } from '../../../src/modules/nghe/cat-mau.js';
import { moNgheLienTuc, type MoiTruongAm, type PhienThuAm } from '../../../src/modules/nghe/thu-am.js';

const LUONG = {} as MediaStream;

/** Trình duyệt giả: `moThuAm` giữ hàm nhận khối tiếng để test tự đẩy tiếng micro vào bằng `day`. */
function taoMoiTruongGia(tanSoMicro = 48_000) {
  let khiCoKhoi: ((kenh: Float32Array[]) => void) | undefined;
  const dong = vi.fn(() => Promise.resolve());
  const moThuAm = vi.fn<MoiTruongAm['moThuAm']>((_luong, nhan) => {
    khiCoKhoi = nhan;
    return Promise.resolve({ tanSo: tanSoMicro, dong });
  });
  const moiTruong: MoiTruongAm = { giaiMaNen: () => Promise.reject(new Error('không dùng')), moThuAm };
  return {
    moiTruong,
    moThuAm,
    dong,
    day(kenh: Float32Array[]): void {
      if (!khiCoKhoi) throw new Error('micro chưa mở');
      khiCoKhoi(kenh);
    },
  };
}

/** Dãy số tăng dần từ `tu`, để biết cửa sổ lấy đúng đoạn nào. */
function doc(tu: number, soDiem: number, buoc = 1e-5): Float32Array {
  return Float32Array.from({ length: soDiem }, (_, i) => (tu + i) * buoc);
}

/** Cửa sổ mong đợi: đúng đường của mẫu ghi (`ve16kMono`, `catMau`). */
function quaDuongMau(gop: Float32Array, tanSo: number): Float32Array {
  return catMau(ve16kMono({ kenh: [gop], tanSo }))[0]!;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('moNgheLienTuc: micro mở liên tục, giữ 1 giây gần nhất (UC-N4, P65)', () => {
  it('P65: chưa đủ 1 giây thì chưa có cửa sổ; đủ thì cửa sổ qua đúng đường của mẫu ghi (P61), 16.000 số', async () => {
    const gia = taoMoiTruongGia(48_000);
    const nghe = await moNgheLienTuc(LUONG, { moiTruong: gia.moiTruong });
    gia.day([doc(0, 47_999)]);
    expect(nghe.layCuaSo()).toBeNull();
    expect(nghe.soDiemDaNhan()).toBe(47_999);
    gia.day([doc(47_999, 1)]);
    const cs = nghe.layCuaSo();
    expect(cs!.diem).toHaveLength(CAU_HINH.nghe.tanSoLayMau);
    expect([...cs!.diem]).toEqual([...quaDuongMau(doc(0, 48_000), 48_000)]);
  });

  it('P65: vòng đệm giữ đúng 1 giây cuối, đúng thứ tự, dù khối cắt ngang chỗ quay vòng', async () => {
    const gia = taoMoiTruongGia(16_000);
    const nghe = await moNgheLienTuc(LUONG, { moiTruong: gia.moiTruong });
    let tu = 0;
    for (const n of [7000, 7000, 7000, 3333, 128]) {
      gia.day([doc(tu, n)]);
      tu += n;
    }
    expect(nghe.soDiemDaNhan()).toBe(tu);
    expect([...nghe.layCuaSo()!.diem]).toEqual([...quaDuongMau(doc(tu - 16_000, 16_000), 16_000)]);
  });

  it('P65: mỗi lần lấy là một mảng mới (để YAMNet không nhận nhầm số của cửa sổ cũ)', async () => {
    const gia = taoMoiTruongGia(16_000);
    const nghe = await moNgheLienTuc(LUONG, { moiTruong: gia.moiTruong });
    gia.day([doc(0, 16_000)]);
    const a = nghe.layCuaSo()!;
    const b = nghe.layCuaSo()!;
    expect(a.diem).not.toBe(b.diem);
    expect([...a.diem]).toEqual([...b.diem]);
  });

  it('P61: nhiều kênh gộp bằng trung bình như mẫu ghi', async () => {
    const gia = taoMoiTruongGia(16_000);
    const nghe = await moNgheLienTuc(LUONG, { moiTruong: gia.moiTruong });
    gia.day([new Float32Array(16_000).fill(0.6), new Float32Array(16_000).fill(0.2)]);
    expect(nghe.layCuaSo()!.diem.every((x) => Math.abs(x - 0.4) < 1e-6)).toBe(true);
  });

  it('P65: khối dài hơn 1 giây chỉ giữ phần cuối', async () => {
    const gia = taoMoiTruongGia(16_000);
    const nghe = await moNgheLienTuc(LUONG, { moiTruong: gia.moiTruong });
    gia.day([doc(0, 40_000)]);
    expect(nghe.soDiemDaNhan()).toBe(40_000);
    expect([...nghe.layCuaSo()!.diem]).toEqual([...quaDuongMau(doc(24_000, 16_000), 16_000)]);
  });

  it('P65: đóng thì đóng micro một lần, không nhận tiếng nữa, không trả cửa sổ', async () => {
    const gia = taoMoiTruongGia(16_000);
    const nghe = await moNgheLienTuc(LUONG, { moiTruong: gia.moiTruong });
    gia.day([doc(0, 16_000)]);
    await nghe.dong();
    await nghe.dong();
    expect(gia.dong).toHaveBeenCalledTimes(1);
    gia.day([doc(0, 100)]);
    expect(nghe.soDiemDaNhan()).toBe(16_000);
    expect(nghe.layCuaSo()).toBeNull();
  });

  it('UC-N2: tần số micro ngoài 8–96 kHz báo lỗi ngay và đóng phần đã mở', async () => {
    for (const tanSo of [7_999, 96_001, Number.NaN]) {
      const gia = taoMoiTruongGia(tanSo);
      const loi = await moNgheLienTuc(LUONG, { moiTruong: gia.moiTruong }).catch((e: unknown) => e);
      expect((loi as LoiHuanLuyenMay).ma).toBe('UC-N2');
      expect(gia.dong).toHaveBeenCalledTimes(1);
    }
  });

  it('UC-N2: không mở được micro thì báo câu dễ hiểu, không chép lời lỗi gốc', async () => {
    const gia = taoMoiTruongGia();
    gia.moThuAm.mockImplementationOnce(() => Promise.reject(new Error('AudioWorklet chi tiết nội bộ')));
    const loi = await moNgheLienTuc(LUONG, { moiTruong: gia.moiTruong }).catch((e: unknown) => e);
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
    expect((loi as LoiHuanLuyenMay).ma).toBe('UC-N2');
    expect((loi as LoiHuanLuyenMay).thongBao).not.toContain('AudioWorklet');
  });

  it('UC-N2: mở micro treo quá choMicroToiDaMs thì báo lỗi; mở xong muộn thì đóng ngay', async () => {
    vi.useFakeTimers();
    const gia = taoMoiTruongGia();
    let moXong!: (p: PhienThuAm) => void;
    gia.moThuAm.mockImplementationOnce(() => new Promise((giai) => (moXong = giai)));
    const cho = moNgheLienTuc(LUONG, { moiTruong: gia.moiTruong }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(CAU_HINH.nghe.choMicroToiDaMs - 1);
    let xong = false;
    void cho.then(() => (xong = true));
    await Promise.resolve();
    expect(xong).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(((await cho) as LoiHuanLuyenMay).ma).toBe('UC-N2');
    moXong({ tanSo: 48_000, dong: gia.dong });
    await vi.advanceTimersByTimeAsync(0);
    expect(gia.dong).toHaveBeenCalledTimes(1);
  });

  it('DA-DUNG: đã bấm Dừng thì không mở micro; bấm Dừng lúc đang mở thì báo DA-DUNG và đóng phần mở muộn', async () => {
    const gia = taoMoiTruongGia();
    const truoc = new AbortController();
    truoc.abort();
    const loi = await moNgheLienTuc(LUONG, { moiTruong: gia.moiTruong, tinHieuDung: truoc.signal }).catch((e: unknown) => e);
    expect((loi as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    expect(gia.moThuAm).not.toHaveBeenCalled();

    let moXong!: (p: PhienThuAm) => void;
    gia.moThuAm.mockImplementationOnce(() => new Promise((giai) => (moXong = giai)));
    const giua = new AbortController();
    const cho = moNgheLienTuc(LUONG, { moiTruong: gia.moiTruong, tinHieuDung: giua.signal }).catch((e: unknown) => e);
    giua.abort();
    expect(((await cho) as LoiHuanLuyenMay).ma).toBe('DA-DUNG');
    moXong({ tanSo: 48_000, dong: gia.dong });
    await vi.waitFor(() => expect(gia.dong).toHaveBeenCalledTimes(1));
  });
});
