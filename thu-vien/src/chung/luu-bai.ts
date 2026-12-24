/**
 * Khách gọi API lưu bài (UC-S1, P13, P47, P56). Thư viện chạy trong trình duyệt nên **không giữ khóa API**:
 * nó chỉ gọi tới một đường dẫn cùng gốc với trang (ví dụ `/api/luu-bai/v1`), server thật nhận yêu cầu,
 * gắn khóa API rồi chuyển tới backend (threat-model P4). Trang test dùng proxy của Vite làm việc đó.
 *
 * Mã bài kiểm trước khi ghép vào URL; file gửi và nhận đều chặn 50 MB (BR-X05, P10); file tải về vẫn là
 * không đáng tin, phải mở bằng `docFileHlm` như file chọn từ máy. Lỗi của backend giữ mã và câu tiếng Việt.
 */
import { z } from 'zod';
import { CAU_HINH } from './cau-hinh.js';
import { CAC_CHUC_NANG, nemLoiNeuDaDung, type IdChucNang } from './khuon-module.js';
import { LoiHuanLuyenMay, loiDaDung, type MaLoi } from './loi.js';

const TOI_DA = CAU_HINH.fileHlm.dungLuongNenToiDa;
const MA_BAI = /^[A-Za-z0-9_-]{32}$/;
/** Chỉ đường dẫn tuyệt đối cùng gốc: bắt đầu bằng một dấu `/`, ký tự an toàn, không có đoạn `..`. */
const DUONG_DAN_GOC = /^\/(?!\/)[A-Za-z0-9._~\-/]*$/;
/** Tiêu đề trình duyệt không được tự đặt: khóa API là việc của server thật, cookie do trình duyệt lo. */
const TIEU_DE_CAM = new Set(['x-api-key', 'cookie', 'authorization', 'host']);

export type GoiMang = (url: string, init: RequestInit) => Promise<Response>;

export interface TuyChonKhachLuuBai {
  /** Đường dẫn cùng gốc với trang tới server thật, ví dụ `/api/luu-bai/v1`. */
  readonly duongDanGoc: string;
  /** Mặc định `fetch` của trình duyệt. */
  readonly goiMang?: GoiMang;
  /** Tiêu đề thêm mà server thật cần (ví dụ chống CSRF). Không được có khóa API. */
  readonly tieuDe?: Readonly<Record<string, string>>;
}

export interface TuyChonGoi {
  readonly tinHieuDung?: AbortSignal;
}

export interface ThongTinBaiDaLuu {
  readonly ma: string;
  readonly chucNang: IdChucNang;
  readonly phienBan: number;
}

export interface KhachLuuBai {
  luuMoi(file: Uint8Array, tuyChon?: TuyChonGoi): Promise<ThongTinBaiDaLuu>;
  ghiDe(ma: string, file: Uint8Array, tuyChon?: TuyChonGoi): Promise<ThongTinBaiDaLuu>;
  /** Bytes file .hlm; mở tiếp bằng `docFileHlm`. */
  mo(ma: string, tuyChon?: TuyChonGoi): Promise<Uint8Array>;
  xoa(ma: string, tuyChon?: TuyChonGoi): Promise<void>;
}

const loi = (ma: MaLoi, thongBao: string) => new LoiHuanLuyenMay({ ma, thongBao });
const loiCauHinh = (thongBao: string) => loi('NOI-BO', thongBao);
const QUA_LON = () => loi('BR-X05', `File quá lớn: tối đa ${TOI_DA / (1024 * 1024)} MB.`);

const schemaBai = z.object({
  id: z.string().regex(MA_BAI),
  feature: z.enum(CAC_CHUC_NANG),
  formatVersion: z.number().int().min(1),
});
const schemaLoi = z.object({
  ma: z.string().regex(/^(?:(?:BR|NFR|UC)-[A-Z0-9-]{1,20}|NOI-BO)$/),
  thongBao: z.string().min(1).max(500),
});

/** Câu chung theo mã HTTP khi máy chủ không trả lỗi đúng dạng (ví dụ trang lỗi HTML của proxy). */
function loiTheoTrangThai(trangThai: number): LoiHuanLuyenMay {
  if (trangThai === 404) return loi('UC-S1', 'Không có bài này trên máy chủ.');
  if (trangThai === 413) return QUA_LON();
  if (trangThai === 401 || trangThai === 403) return loi('UC-S1', 'Máy chủ lưu bài từ chối yêu cầu. Hãy báo thầy cô kiểm tra cấu hình.');
  return loi('NOI-BO', 'Máy chủ lưu bài gặp lỗi, hãy thử lại sau.');
}

async function loiTuTraLoi(tl: Response): Promise<LoiHuanLuyenMay> {
  try {
    const doc = schemaLoi.safeParse(await tl.json());
    if (doc.success) return loi(doc.data.ma as MaLoi, doc.data.thongBao);
  } catch {
    // Không phải JSON: dùng câu chung.
  }
  return loiTheoTrangThai(tl.status);
}

/** Lỗi khi gọi hoặc đang nhận trả lời: bấm Dừng thì `DA-DUNG`, còn lại là mất kết nối (`UC-S1`). */
function loiMang(e: unknown, tinHieuDung: AbortSignal | undefined): LoiHuanLuyenMay {
  if (e instanceof LoiHuanLuyenMay) return e;
  if (tinHieuDung?.aborted === true || (e instanceof DOMException && e.name === 'AbortError')) return loiDaDung();
  return loi('UC-S1', 'Không kết nối được máy chủ lưu bài, hãy kiểm tra mạng rồi thử lại.');
}

/** Đọc thân trả lời, dừng ngay khi quá 50 MB (không đọc hết rồi mới kiểm). */
async function docToiDa(tl: Response, tinHieuDung: AbortSignal | undefined): Promise<Uint8Array> {
  try {
    return await docToiDaThat(tl);
  } catch (e) {
    throw loiMang(e, tinHieuDung);
  }
}

async function docToiDaThat(tl: Response): Promise<Uint8Array> {
  const khai = tl.headers.get('content-length');
  if (khai !== null && Number(khai) > TOI_DA) throw QUA_LON();
  if (tl.body === null) return new Uint8Array(0);
  const doc = tl.body.getReader();
  const manh: Uint8Array[] = [];
  let tong = 0;
  for (;;) {
    const { done, value } = await doc.read();
    if (done) break;
    tong += value.length;
    if (tong > TOI_DA) {
      await doc.cancel();
      throw QUA_LON();
    }
    manh.push(value);
  }
  const ra = new Uint8Array(tong);
  let viTri = 0;
  for (const m of manh) {
    ra.set(m, viTri);
    viTri += m.length;
  }
  return ra;
}

export function taoKhachLuuBai(tuyChon: TuyChonKhachLuuBai): KhachLuuBai {
  const goc = tuyChon.duongDanGoc.replace(/\/+$/, '');
  if (!DUONG_DAN_GOC.test(tuyChon.duongDanGoc) || goc === '' || goc.split('/').includes('..')) {
    throw loiCauHinh('Đường dẫn máy chủ lưu bài phải cùng gốc với trang, ví dụ /api/luu-bai/v1.');
  }
  const tieuDeThem = tuyChon.tieuDe ?? {};
  if (Object.keys(tieuDeThem).some((ten) => TIEU_DE_CAM.has(ten.toLowerCase()))) {
    throw loiCauHinh('Không đặt khóa API hay cookie trong trình duyệt: server thật gắn khóa API.');
  }
  const goiMang: GoiMang = tuyChon.goiMang ?? ((url, init) => fetch(url, init));

  async function goi(duongDan: string, init: RequestInit, tinHieuDung: AbortSignal | undefined): Promise<Response> {
    if (tinHieuDung !== undefined) nemLoiNeuDaDung(tinHieuDung);
    let tl: Response;
    try {
      tl = await goiMang(goc + duongDan, {
        ...init,
        headers: { ...tieuDeThem, ...(init.headers as Record<string, string> | undefined) },
        credentials: 'same-origin',
        redirect: 'error',
        cache: 'no-store',
        ...(tinHieuDung === undefined ? {} : { signal: tinHieuDung }),
      });
    } catch (e) {
      throw loiMang(e, tinHieuDung);
    }
    if (!tl.ok) throw await loiTuTraLoi(tl);
    return tl;
  }

  function kiemMa(ma: string): void {
    if (!MA_BAI.test(ma)) throw loi('UC-S1', 'Mã bài không đúng dạng.');
  }

  async function guiFile(cach: 'POST' | 'PUT', duongDan: string, file: Uint8Array, tc: TuyChonGoi): Promise<ThongTinBaiDaLuu> {
    if (file.length > TOI_DA) throw QUA_LON();
    // fetch chỉ nhận mảng trên ArrayBuffer thường; mảng trên SharedArrayBuffer thì chép ra.
    const than: Uint8Array<ArrayBuffer> = file.buffer instanceof ArrayBuffer ? (file as Uint8Array<ArrayBuffer>) : new Uint8Array(file);
    const tl = await goi(duongDan, { method: cach, body: than, headers: { 'Content-Type': 'application/octet-stream' } }, tc.tinHieuDung);
    let tho: unknown = null;
    try {
      tho = JSON.parse(new TextDecoder().decode(await docToiDa(tl, tc.tinHieuDung)));
    } catch (e) {
      // Dừng hay rớt mạng giữa chừng thì báo đúng thế; còn lại là JSON hỏng, để schema bên dưới từ chối.
      if (e instanceof LoiHuanLuyenMay) throw e;
    }
    const doc = schemaBai.safeParse(tho);
    if (!doc.success) throw loiCauHinh('Máy chủ lưu bài trả lời không đúng dạng.');
    return { ma: doc.data.id, chucNang: doc.data.feature, phienBan: doc.data.formatVersion };
  }

  return {
    luuMoi: (file, tc = {}) => guiFile('POST', '/projects', file, tc),
    async ghiDe(ma, file, tc = {}) {
      kiemMa(ma);
      return guiFile('PUT', `/projects/${ma}`, file, tc);
    },
    async mo(ma, tc = {}) {
      kiemMa(ma);
      return docToiDa(await goi(`/projects/${ma}/file`, { method: 'GET' }, tc.tinHieuDung), tc.tinHieuDung);
    },
    async xoa(ma, tc = {}) {
      kiemMa(ma);
      await goi(`/projects/${ma}`, { method: 'DELETE' }, tc.tinHieuDung);
    },
  };
}
