import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../src/chung/loi.js';
import { taoKhachLuuBai, type GoiMang } from '../../src/chung/luu-bai.js';

const MA = 'A'.repeat(31) + '_';
const FILE = new Uint8Array([80, 75, 3, 4, 1, 2, 3]);

interface LanGoi {
  readonly url: string;
  readonly init: RequestInit;
}

/** Hàm gọi mạng giả: ghi lại yêu cầu, trả lời theo `traLoi`. */
function mangGia(traLoi: (lan: LanGoi) => Response | Promise<Response>): { goiMang: GoiMang; cacLan: LanGoi[] } {
  const cacLan: LanGoi[] = [];
  return {
    cacLan,
    goiMang: (url, init) => {
      const lan = { url, init };
      cacLan.push(lan);
      return Promise.resolve(traLoi(lan));
    },
  };
}

const json = (trangThai: number, than: unknown) =>
  new Response(JSON.stringify(than), { status: trangThai, headers: { 'Content-Type': 'application/json' } });

async function loiCua(hua: Promise<unknown>): Promise<LoiHuanLuyenMay> {
  try {
    await hua;
  } catch (e) {
    if (e instanceof LoiHuanLuyenMay) return e;
    throw e;
  }
  throw new Error('không ném lỗi');
}

describe('P56: khách lưu bài gọi qua server thật, không giữ khóa API', () => {
  it.each(['https://khac.vn/api', '//khac.vn/api', 'api/luu-bai', '/api/../ngoai', '/api\\x', ''])(
    'P56: đường dẫn gốc "%s" không cùng gốc với trang thì từ chối ngay',
    (duongDanGoc) => {
      expect(() => taoKhachLuuBai({ duongDanGoc })).toThrow(LoiHuanLuyenMay);
    },
  );

  it.each(['X-API-Key', 'x-api-key', 'Cookie'])('P56: không cho đặt tiêu đề %s từ trình duyệt', (ten) => {
    expect(() => taoKhachLuuBai({ duongDanGoc: '/api/luu-bai/v1', tieuDe: { [ten]: 'x' } })).toThrow(LoiHuanLuyenMay);
  });

  it('UC-S1: lưu bài mới gửi POST nội dung thô, nhận mã bài', async () => {
    const mang = mangGia(() => json(201, { id: MA, feature: 'du-doan', formatVersion: 1 }));
    const khach = taoKhachLuuBai({ duongDanGoc: '/api/luu-bai/v1/', goiMang: mang.goiMang, tieuDe: { 'X-CSRF-Token': 't' } });
    expect(await khach.luuMoi(FILE)).toEqual({ ma: MA, chucNang: 'du-doan', phienBan: 1 });
    const lan = mang.cacLan[0];
    expect(lan?.url).toBe('/api/luu-bai/v1/projects');
    expect(lan?.init.method).toBe('POST');
    expect(lan?.init.body).toBe(FILE);
    expect(lan?.init.redirect).toBe('error');
    expect(lan?.init.credentials).toBe('same-origin');
    const tieuDe = new Headers(lan?.init.headers);
    expect(tieuDe.get('content-type')).toBe('application/octet-stream');
    expect(tieuDe.get('x-csrf-token')).toBe('t');
    expect(tieuDe.has('x-api-key')).toBe(false);
  });

  it('UC-S1: ghi đè, mở, xóa gọi đúng đường dẫn và cách gọi', async () => {
    const mang = mangGia((lan) => {
      if (lan.init.method === 'PUT') return json(200, { id: MA, feature: 'nghe', formatVersion: 1 });
      if (lan.init.method === 'GET') return new Response(FILE, { status: 200 });
      return new Response(null, { status: 204 });
    });
    const khach = taoKhachLuuBai({ duongDanGoc: '/api/v1', goiMang: mang.goiMang });
    expect(await khach.ghiDe(MA, FILE)).toEqual({ ma: MA, chucNang: 'nghe', phienBan: 1 });
    expect(await khach.mo(MA)).toEqual(FILE);
    await khach.xoa(MA);
    expect(mang.cacLan.map((l) => [l.init.method, l.url])).toEqual([
      ['PUT', `/api/v1/projects/${MA}`],
      ['GET', `/api/v1/projects/${MA}/file`],
      ['DELETE', `/api/v1/projects/${MA}`],
    ]);
  });

  it.each(['ngan', 'A'.repeat(31) + '/', '../' + 'A'.repeat(29), 'A'.repeat(31) + '%'])(
    'UC-S1: mã bài "%s" sai dạng thì báo, không gọi mạng',
    async (ma) => {
      const mang = mangGia(() => new Response(null, { status: 204 }));
      const khach = taoKhachLuuBai({ duongDanGoc: '/api/v1', goiMang: mang.goiMang });
      expect((await loiCua(khach.mo(ma))).ma).toBe('UC-S1');
      expect((await loiCua(khach.xoa(ma))).ma).toBe('UC-S1');
      expect((await loiCua(khach.ghiDe(ma, FILE))).ma).toBe('UC-S1');
      expect(mang.cacLan).toEqual([]);
    },
  );

  it('BR-X05: file quá 50 MB thì báo trước khi gửi', async () => {
    const mang = mangGia(() => json(201, {}));
    const khach = taoKhachLuuBai({ duongDanGoc: '/api/v1', goiMang: mang.goiMang });
    const lon = new Uint8Array(CAU_HINH.fileHlm.dungLuongNenToiDa + 1);
    expect((await loiCua(khach.luuMoi(lon))).ma).toBe('BR-X05');
    expect(mang.cacLan).toEqual([]);
  });

  it('BR-X05: file tải về quá 50 MB thì dừng đọc, kể cả khi máy chủ không khai dung lượng', async () => {
    const lon = CAU_HINH.fileHlm.dungLuongNenToiDa + 1;
    let daDoc = 0;
    const luong = new ReadableStream<Uint8Array>({
      pull(bo) {
        const manh = new Uint8Array(1024 * 1024);
        daDoc += manh.length;
        bo.enqueue(manh);
        if (daDoc > lon * 2) bo.close();
      },
    });
    const khach = taoKhachLuuBai({ duongDanGoc: '/api/v1', goiMang: () => Promise.resolve(new Response(luong, { status: 200 })) });
    expect((await loiCua(khach.mo(MA))).ma).toBe('BR-X05');
    expect(daDoc).toBeLessThan(lon + 4 * 1024 * 1024);
    const khai = taoKhachLuuBai({
      duongDanGoc: '/api/v1',
      goiMang: () => Promise.resolve(new Response('x', { status: 200, headers: { 'Content-Length': String(lon) } })),
    });
    expect((await loiCua(khai.mo(MA))).ma).toBe('BR-X05');
  });

  it('lỗi của backend giữ mã và câu tiếng Việt', async () => {
    const khach = taoKhachLuuBai({
      duongDanGoc: '/api/v1',
      goiMang: () => Promise.resolve(json(422, { ma: 'BR-X06', thongBao: 'File không phải bài Huấn luyện máy hợp lệ: thiếu tờ khai.' })),
    });
    const loi = await loiCua(khach.luuMoi(FILE));
    expect([loi.ma, loi.thongBao]).toEqual(['BR-X06', 'File không phải bài Huấn luyện máy hợp lệ: thiếu tờ khai.']);
  });

  it('lỗi lạ từ máy chủ (không phải JSON, mã lạ) thì báo câu chung theo mã HTTP, không chép nội dung lạ', async () => {
    const khach404 = taoKhachLuuBai({ duongDanGoc: '/api/v1', goiMang: () => Promise.resolve(new Response('<html>Not found</html>', { status: 404 })) });
    const loi404 = await loiCua(khach404.mo(MA));
    expect(loi404.ma).toBe('UC-S1');
    expect(loi404.thongBao).not.toContain('html');
    const khachLa = taoKhachLuuBai({ duongDanGoc: '/api/v1', goiMang: () => Promise.resolve(json(500, { ma: '<script>', thongBao: 'x'.repeat(2000) })) });
    const loiLa = await loiCua(khachLa.xoa(MA));
    expect(loiLa.ma).toBe('NOI-BO');
    expect(loiLa.thongBao.length).toBeLessThan(200);
  });

  it('trả lời thành công mà sai dạng (mã bài lạ, chức năng lạ) thì không tin', async () => {
    const khach = taoKhachLuuBai({ duongDanGoc: '/api/v1', goiMang: () => Promise.resolve(json(201, { id: '../x', feature: 'du-doan', formatVersion: 1 })) });
    expect((await loiCua(khach.luuMoi(FILE))).ma).toBe('NOI-BO');
  });

  it('UC-S1: dừng hay rớt mạng khi đang nhận nội dung trả lời cũng ra lỗi có mã, không phải lỗi thô', async () => {
    const luongHong = (loiNem: unknown) =>
      new ReadableStream<Uint8Array>({
        start(bo) {
          bo.enqueue(new Uint8Array([1, 2]));
        },
        pull(bo) {
          bo.error(loiNem);
        },
      });
    const khach = (loiNem: unknown, trangThai = 200) =>
      taoKhachLuuBai({ duongDanGoc: '/api/v1', goiMang: () => Promise.resolve(new Response(luongHong(loiNem), { status: trangThai })) });
    expect((await loiCua(khach(new DOMException('Aborted', 'AbortError')).mo(MA))).ma).toBe('DA-DUNG');
    expect((await loiCua(khach(new TypeError('network')).mo(MA))).ma).toBe('UC-S1');
    expect((await loiCua(khach(new DOMException('Aborted', 'AbortError'), 201).luuMoi(FILE))).ma).toBe('DA-DUNG');
    expect((await loiCua(khach(new TypeError('network'), 200).ghiDe(MA, FILE))).ma).toBe('UC-S1');
  });

  it('UC-S1: mất mạng thì báo không kết nối được; bấm Dừng thì DA-DUNG', async () => {
    const matMang = taoKhachLuuBai({ duongDanGoc: '/api/v1', goiMang: () => Promise.reject(new TypeError('Failed to fetch')) });
    const loi = await loiCua(matMang.luuMoi(FILE));
    expect(loi.ma).toBe('UC-S1');
    expect(loi.thongBao).toContain('kết nối');
    const dung = new AbortController();
    dung.abort();
    const khach = taoKhachLuuBai({ duongDanGoc: '/api/v1', goiMang: () => Promise.reject(new DOMException('Aborted', 'AbortError')) });
    expect((await loiCua(khach.luuMoi(FILE, { tinHieuDung: dung.signal }))).ma).toBe('DA-DUNG');
  });
});
