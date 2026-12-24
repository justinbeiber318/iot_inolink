import { afterEach, describe, expect, it, vi } from 'vitest';
import { docKichThuocAnh, type VungCat } from '../../src/chung/anh.js';
import { CAU_HINH } from '../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../src/chung/loi.js';
import {
  loiCamera,
  nhanKhungHinh,
  nhanNhieuTepAnh,
  nhanTepAnh,
  type AnhGiaiMa,
  type MoiTruongAnh,
} from '../../src/chung/nhan-anh.js';
import { anhJpeg, anhPng, anhWebpVp8 } from './anh-mau.js';

const CANH = CAU_HINH.nhin.canhAnh;

interface LanVe {
  readonly nguon: unknown;
  readonly vung: VungCat;
  readonly canhVe: number;
}

/**
 * Trình duyệt giả: giải mã lấy kích thước từ phần đầu file (hoặc `kichThuocGiaiMa`), vẽ ra một màu
 * tính từ vùng cắt để test thấy được vùng nào đã vẽ. Bytes chứa chữ HONG thì giải mã lỗi như ảnh hỏng.
 */
function taoMoiTruongGia(tuyChon: { kichThuocGiaiMa?: { rong: number; cao: number }; veLoi?: Error } = {}) {
  const lanVe: LanVe[] = [];
  const daGiaiMa: Uint8Array[] = [];
  let soLanDong = 0;
  const moiTruong: MoiTruongAnh = {
    giaiMa(bytes) {
      daGiaiMa.push(bytes);
      if (new TextDecoder().decode(bytes).includes('HONG')) {
        return Promise.reject(new DOMException('The source image could not be decoded.', 'InvalidStateError'));
      }
      const kt = tuyChon.kichThuocGiaiMa ?? docKichThuocAnh(bytes)!;
      const anh: AnhGiaiMa = {
        nguon: { gia: true } as unknown as CanvasImageSource,
        rong: kt.rong,
        cao: kt.cao,
        dong: () => {
          soLanDong++;
        },
      };
      return Promise.resolve(anh);
    },
    veVung(nguon, vung, canhVe) {
      lanVe.push({ nguon, vung, canhVe });
      if (tuyChon.veLoi) throw tuyChon.veLoi;
      const rgba = new Uint8ClampedArray(canhVe * canhVe * 4);
      for (let i = 0; i < rgba.length; i += 4) rgba.set([vung.x % 256, vung.y % 256, vung.canh % 256, 255], i);
      return rgba;
    },
  };
  return { moiTruong, lanVe, daGiaiMa, soLanDong: () => soLanDong };
}

function tep(bytes: Uint8Array, ten: string, kieu = ''): File {
  return new File([bytes as Uint8Array<ArrayBuffer>], ten, { type: kieu });
}

async function bangLoi(viec: Promise<unknown>): Promise<LoiHuanLuyenMay> {
  const loi: unknown = await viec.then(
    () => null,
    (l: unknown) => l,
  );
  expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
  return loi as LoiHuanLuyenMay;
}

describe('nhanTepAnh: nhận ảnh tải lên, cắt vuông 224×224 (UC-H2, BR-H03, BR-H04)', () => {
  it('BR-H03: ảnh 640×480 cắt phần vuông 480 ở giữa, ra 224×224 RGB, giải phóng ảnh đã giải mã', async () => {
    const gia = taoMoiTruongGia();
    const anh = await nhanTepAnh(tep(anhPng(640, 480), 'meo.png', 'image/png'), gia.moiTruong);
    expect(anh.canh).toBe(CANH);
    expect(anh.diem.length).toBe(CANH * CANH * 3);
    expect(gia.lanVe).toEqual([{ nguon: { gia: true }, vung: { x: 80, y: 0, canh: 480 }, canhVe: 480 }]);
    expect([...anh.diem.subarray(0, 3)]).toEqual([80, 0, 480 % 256]);
    expect(gia.soLanDong()).toBe(1);
  });

  it('P52: ảnh lớn chỉ vẽ phần cắt ra tối đa 896×896, phần còn lại thu nhỏ bằng TypeScript', async () => {
    const gia = taoMoiTruongGia();
    await nhanTepAnh(tep(anhJpeg(4000, 3000), 'to.jpg'), gia.moiTruong);
    expect(gia.lanVe[0]).toMatchObject({ vung: { x: 500, y: 0, canh: 3000 }, canhVe: 896 });
  });

  it('BR-H04: không tin MIME hay đuôi file: chữ đặt tên .png bị từ chối, PNG đặt tên lạ vẫn nhận', async () => {
    const gia = taoMoiTruongGia();
    const loi = await bangLoi(nhanTepAnh(tep(new TextEncoder().encode('chào'), 'gia.png', 'image/png'), gia.moiTruong));
    expect(loi.ma).toBe('BR-H04');
    expect(loi.viTri).toEqual({ tep: 'gia.png' });
    expect(gia.daGiaiMa).toHaveLength(0);
    const anh = await nhanTepAnh(tep(anhWebpVp8(30, 30), 'anh.dat'), gia.moiTruong);
    expect(anh.diem.length).toBe(CANH * CANH * 3);
  });

  it('BR-H04: quá 10 MB báo lỗi mà không đọc nội dung file', async () => {
    const docNoiDung = vi.fn();
    const tepTo = { size: 10 * 1024 * 1024 + 1, name: 'to.png', type: 'image/png', arrayBuffer: docNoiDung } as unknown as File;
    const loi = await bangLoi(nhanTepAnh(tepTo, taoMoiTruongGia().moiTruong));
    expect(loi.ma).toBe('BR-H04');
    expect(loi.thongBao).toContain('to.png');
    expect(docNoiDung).not.toHaveBeenCalled();
  });

  it('BR-H04: giải mã đúng những byte đã kiểm, không đọc file lần hai (file đổi giữa chừng vẫn an toàn)', async () => {
    const gia = taoMoiTruongGia();
    const bytes = anhPng(20, 20);
    const doc = vi
      .fn()
      .mockResolvedValueOnce(bytes.slice().buffer)
      .mockResolvedValue(new TextEncoder().encode('HONG đã bị đổi').buffer);
    const tepDoi = { size: bytes.length, name: 'doi.png', type: 'image/png', arrayBuffer: doc } as unknown as File;
    await nhanTepAnh(tepDoi, gia.moiTruong);
    expect(doc).toHaveBeenCalledTimes(1);
    expect(gia.daGiaiMa).toHaveLength(1);
    expect([...gia.daGiaiMa[0]!]).toEqual([...bytes]);
  });

  it('BR-H04, luồng 2b: phần đầu đúng mà ruột hỏng thì báo ảnh lỗi kèm tên file', async () => {
    const gia = taoMoiTruongGia();
    const hong = new Uint8Array([...anhPng(20, 20), ...new TextEncoder().encode('HONG')]);
    const loi = await bangLoi(nhanTepAnh(tep(hong, 'hong.png'), gia.moiTruong));
    expect(loi.ma).toBe('BR-H04');
    expect(loi.viTri).toEqual({ tep: 'hong.png' });
    expect(loi.thongBao).toContain('hong.png');
    expect(gia.lanVe).toHaveLength(0);
  });

  it('P52: ảnh giải mã ra lớn hơn giới hạn (phần đầu khai sai) bị từ chối và vẫn được giải phóng', async () => {
    const gia = taoMoiTruongGia({ kichThuocGiaiMa: { rong: 20_000, cao: 20_000 } });
    const loi = await bangLoi(nhanTepAnh(tep(anhPng(20, 20), 'lua.png'), gia.moiTruong));
    expect(loi.ma).toBe('BR-H04');
    expect(gia.lanVe).toHaveLength(0);
    expect(gia.soLanDong()).toBe(1);
  });

  it('P52: kiểm lại sau giải mã: cạnh hợp lệ mà quá 50 triệu điểm, hoặc cạnh 0, đều bị từ chối', async () => {
    for (const kichThuocGiaiMa of [{ rong: 10_000, cao: 6_000 }, { rong: 0, cao: 10 }, { rong: 10, cao: 0 }]) {
      const gia = taoMoiTruongGia({ kichThuocGiaiMa });
      const loi = await bangLoi(nhanTepAnh(tep(anhPng(20, 20), 'lua.png'), gia.moiTruong));
      expect(loi.ma).toBe('BR-H04');
      expect(gia.lanVe).toHaveLength(0);
      expect(gia.soLanDong()).toBe(1);
    }
  });

  it('BR-H04, luồng 2b: file không đọc được (bị xóa, chưa tải về máy) báo lỗi kèm tên file', async () => {
    const hong = {
      size: 100,
      name: 'mat.jpg',
      type: 'image/jpeg',
      arrayBuffer: () => Promise.reject(new DOMException('đọc lỗi', 'NotReadableError')),
    } as unknown as File;
    const loi = await bangLoi(nhanTepAnh(hong, taoMoiTruongGia().moiTruong));
    expect(loi.ma).toBe('BR-H04');
    expect(loi.viTri).toEqual({ tep: 'mat.jpg' });
    expect(loi.thongBao).toContain('mat.jpg');
  });

  it('BR-H03: vẽ lỗi giữa chừng vẫn giải phóng ảnh đã giải mã', async () => {
    const gia = taoMoiTruongGia({ veLoi: new Error('hết bộ nhớ canvas') });
    await expect(nhanTepAnh(tep(anhPng(20, 20), 'a.png'), gia.moiTruong)).rejects.toThrow('hết bộ nhớ canvas');
    expect(gia.soLanDong()).toBe(1);
  });

  it('BR-H04: Blob không có tên vẫn báo lỗi được', async () => {
    const loi = await bangLoi(nhanTepAnh(new Blob(['abc']), taoMoiTruongGia().moiTruong));
    expect(loi.ma).toBe('BR-H04');
    expect(loi.viTri).toEqual({ tep: '' });
  });
});

describe('nhanKhungHinh: khung hình webcam qua cùng một hàm cắt (UC-H2, BR-H03)', () => {
  it('BR-H03: khung 1280×720 của video cắt vuông 720 ở giữa', () => {
    const gia = taoMoiTruongGia();
    const video = { videoWidth: 1280, videoHeight: 720, width: 300, height: 150 } as unknown as HTMLVideoElement;
    const anh = nhanKhungHinh(video, gia.moiTruong);
    expect(anh.diem.length).toBe(CANH * CANH * 3);
    expect(gia.lanVe).toEqual([{ nguon: video, vung: { x: 280, y: 0, canh: 720 }, canhVe: 720 }]);
  });

  it('BR-H03: canvas và ảnh đã giải mã lấy kích thước từ width, height', () => {
    const gia = taoMoiTruongGia();
    nhanKhungHinh({ width: 480, height: 640 } as unknown as HTMLCanvasElement, gia.moiTruong);
    expect(gia.lanVe[0]).toMatchObject({ vung: { x: 0, y: 80, canh: 480 }, canhVe: 480 });
  });

  it('UC-H2: camera chưa có hình (kích thước 0) báo lỗi dễ hiểu, không vẽ', () => {
    const gia = taoMoiTruongGia();
    const video = { videoWidth: 0, videoHeight: 0 } as unknown as HTMLVideoElement;
    expect(() => nhanKhungHinh(video, gia.moiTruong)).toThrow(LoiHuanLuyenMay);
    try {
      nhanKhungHinh(video, gia.moiTruong);
    } catch (loi) {
      expect((loi as LoiHuanLuyenMay).ma).toBe('UC-H2');
      expect((loi as LoiHuanLuyenMay).thongBao).toMatch(/[Cc]amera/);
    }
    expect(gia.lanVe).toHaveLength(0);
  });

  it('BR-H03: cùng một hình qua đường tải file và đường webcam cho cùng kết quả', async () => {
    const gia = taoMoiTruongGia();
    const quaFile = await nhanTepAnh(tep(anhPng(640, 480), 'a.png'), gia.moiTruong);
    const quaWebcam = nhanKhungHinh({ videoWidth: 640, videoHeight: 480 } as unknown as HTMLVideoElement, gia.moiTruong);
    expect(gia.lanVe[0]!.vung).toEqual(gia.lanVe[1]!.vung);
    expect(gia.lanVe[0]!.canhVe).toBe(gia.lanVe[1]!.canhVe);
    expect(quaWebcam.diem).toEqual(quaFile.diem);
  });
});

describe('nhanNhieuTepAnh: nhận nhiều ảnh, bỏ ảnh lỗi và báo tên file (luồng 2b)', () => {
  it('BR-H04, luồng 2b: ảnh tốt giữ đúng thứ tự, ảnh lỗi bỏ qua kèm tên file', async () => {
    const gia = taoMoiTruongGia();
    const ketQua = await nhanNhieuTepAnh(
      [
        tep(anhPng(100, 100), 'mot.png'),
        tep(new TextEncoder().encode('chữ'), 'chu.jpg'),
        tep(anhJpeg(300, 200), 'hai.jpg'),
        tep(new Uint8Array([...anhPng(9, 9), 72, 79, 78, 71]), 'hong.png'),
      ],
      { moiTruong: gia.moiTruong },
    );
    expect(ketQua.anh.map((a) => a.tenTep)).toEqual(['mot.png', 'hai.jpg']);
    expect(ketQua.anh[0]!.anh.diem.length).toBe(CANH * CANH * 3);
    expect(ketQua.loi.map((l) => [l.ma, l.viTri?.tep])).toEqual([
      ['BR-H04', 'chu.jpg'],
      ['BR-H04', 'hong.png'],
    ]);
    expect(ketQua.daDung).toBe(false);
  });

  it('luồng 2b: một file không đọc được giữa hai ảnh tốt không làm mất cả lượt', async () => {
    const hong = {
      size: 100,
      name: 'mat.jpg',
      arrayBuffer: () => Promise.reject(new DOMException('đọc lỗi', 'NotReadableError')),
    } as unknown as File;
    const ketQua = await nhanNhieuTepAnh([tep(anhPng(9, 9), 'a.png'), hong, tep(anhPng(9, 9), 'b.png')], {
      moiTruong: taoMoiTruongGia().moiTruong,
    });
    expect(ketQua.anh.map((a) => a.tenTep)).toEqual(['a.png', 'b.png']);
    expect(ketQua.loi.map((l) => [l.ma, l.viTri?.tep])).toEqual([['BR-H04', 'mat.jpg']]);
  });

  it('NFR-04: báo tiến độ từng ảnh', async () => {
    const tienTrien: number[][] = [];
    await nhanNhieuTepAnh([tep(anhPng(9, 9), 'a.png'), tep(anhPng(9, 9), 'b.png')], {
      moiTruong: taoMoiTruongGia().moiTruong,
      khiTienTrien: (p) => tienTrien.push([p.buoc, p.tongBuoc]),
    });
    expect(tienTrien).toEqual([
      [1, 2],
      [2, 2],
    ]);
  });

  it('NFR-04: bấm Dừng thì thôi đọc tiếp, trả các ảnh đã đọc xong', async () => {
    const dung = new AbortController();
    const ketQua = await nhanNhieuTepAnh(
      [tep(anhPng(9, 9), 'a.png'), tep(anhPng(9, 9), 'b.png'), tep(anhPng(9, 9), 'c.png')],
      {
        moiTruong: taoMoiTruongGia().moiTruong,
        tinHieuDung: dung.signal,
        khiTienTrien: (p) => {
          if (p.buoc === 1) dung.abort();
        },
      },
    );
    expect(ketQua.anh.map((a) => a.tenTep)).toEqual(['a.png']);
    expect(ketQua.daDung).toBe(true);
  });

  it('NFR-04: đã bấm Dừng từ trước thì không đọc ảnh nào', async () => {
    const dung = new AbortController();
    dung.abort();
    const gia = taoMoiTruongGia();
    const ketQua = await nhanNhieuTepAnh([tep(anhPng(9, 9), 'a.png')], { moiTruong: gia.moiTruong, tinHieuDung: dung.signal });
    expect(ketQua).toEqual({ anh: [], loi: [], daDung: true });
    expect(gia.daGiaiMa).toHaveLength(0);
  });

  it('quy tắc 3: lỗi lạ (không phải ảnh hỏng) không bị nuốt', async () => {
    const gia = taoMoiTruongGia({ veLoi: new TypeError('lỗi lạ') });
    await expect(nhanNhieuTepAnh([tep(anhPng(9, 9), 'a.png')], { moiTruong: gia.moiTruong })).rejects.toThrow(TypeError);
  });
});

describe('loiCamera: bị từ chối quyền hay không có camera vẫn dùng được bằng cách tải ảnh (luồng 2a)', () => {
  const coCamera = () => vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.resolve() } });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('luồng 2a: từ chối quyền thì chỉ cách cấp lại quyền và nhắc tải ảnh', () => {
    coCamera();
    for (const ten of ['NotAllowedError', 'PermissionDeniedError']) {
      const loi = loiCamera(new DOMException('Permission denied by user', ten));
      expect(loi.ma).toBe('UC-H2');
      expect(loi.thongBao).toMatch(/ổ khóa/);
      expect(loi.thongBao).toMatch(/tải ảnh lên/);
    }
  });

  it('luồng 2a: trang không được phép dùng camera (nhúng trong trang khác) thì không bảo bấm ổ khóa', () => {
    coCamera();
    const loi = loiCamera(new DOMException('x', 'SecurityError'));
    expect(loi.ma).toBe('UC-H2');
    expect(loi.thongBao).not.toMatch(/ổ khóa/);
    expect(loi.thongBao).toMatch(/báo thầy cô/);
    expect(loi.thongBao).toMatch(/tải ảnh lên/);
  });

  it('luồng 2a: máy không có camera, camera đang bị ứng dụng khác dùng, lỗi lạ', () => {
    coCamera();
    expect(loiCamera(new DOMException('x', 'NotFoundError')).thongBao).toMatch(/Không tìm thấy camera/);
    expect(loiCamera(new DOMException('x', 'OverconstrainedError')).thongBao).toMatch(/Không tìm thấy camera/);
    expect(loiCamera(new DOMException('x', 'NotReadableError')).thongBao).toMatch(/ứng dụng khác/);
    const la = loiCamera(new Error('chi tiết nội bộ của trình duyệt'));
    expect(la.ma).toBe('UC-H2');
    expect(la.thongBao).not.toContain('chi tiết nội bộ');
    expect(la.thongBao).toMatch(/tải ảnh lên/);
    expect(loiCamera(null).ma).toBe('UC-H2');
  });

  it('NFR-08: trang không có HTTPS (không có mediaDevices) thì báo cần https, vẫn tải ảnh được', () => {
    vi.stubGlobal('navigator', {});
    const loi = loiCamera(new TypeError("Cannot read properties of undefined (reading 'getUserMedia')"));
    expect(loi.ma).toBe('NFR-08');
    expect(loi.thongBao).toMatch(/https/);
  });
});
