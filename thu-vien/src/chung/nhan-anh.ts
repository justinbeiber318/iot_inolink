/**
 * Nhận ảnh tải lên và khung hình webcam thành 224×224 điểm RGB (UC-H2, BR-H03, BR-H04, P52), dùng chung
 * cho Nhìn và Chia nhóm. Cả hai đường đi qua cùng một hàm `catVaThuNho`, nên huấn luyện và nhìn thử
 * xử lý ảnh y hệt nhau.
 *
 * Phần cần trình duyệt (giải mã, vẽ lên canvas) nằm sau `MoiTruongAnh`, để test chạy được trong Node.
 * Thư viện không mở camera: web thật tự lấy luồng camera, đưa thẻ video vào `nhanKhungHinh`.
 */
import { kiemTraDungLuongAnh, kiemTraTepAnh, thuNhoVuong, vungCatVuong, type DinhDangAnh, type VungCat } from './anh.js';
import { CAU_HINH } from './cau-hinh.js';
import type { TienTrien } from './khuon-module.js';
import { LoiHuanLuyenMay, type LoiDuLieu } from './loi.js';

/** Ảnh đã cắt vuông và thu về 224×224: `diem` gồm 224 × 224 × 3 số 0–255 (đỏ, lục, lam), hàng trước cột sau. */
export interface AnhVuong {
  readonly canh: number;
  readonly diem: Uint8Array;
}

/** Ảnh trình duyệt đã giải mã; gọi `dong()` khi xong để trả bộ nhớ. */
export interface AnhGiaiMa {
  readonly nguon: CanvasImageSource;
  readonly rong: number;
  readonly cao: number;
  dong(): void;
}

/** Hai việc cần trình duyệt. Mặc định dùng `createImageBitmap` và canvas; test đưa bản giả vào. */
export interface MoiTruongAnh {
  giaiMa(bytes: Uint8Array<ArrayBuffer>, dinhDang: DinhDangAnh): Promise<AnhGiaiMa>;
  /** Vẽ vùng `vung` của nguồn lên ô vuông cạnh `canhVe`, trả điểm RGBA. */
  veVung(nguon: CanvasImageSource, vung: VungCat, canhVe: number): Uint8ClampedArray;
}

type NguCanh2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function taoNguCanh(canh: number): NguCanh2D {
  const tuyChon: CanvasRenderingContext2DSettings = { willReadFrequently: true };
  let nguCanh: NguCanh2D | null;
  if (typeof OffscreenCanvas === 'function') {
    nguCanh = new OffscreenCanvas(canh, canh).getContext('2d', tuyChon);
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = canh;
    canvas.height = canh;
    nguCanh = canvas.getContext('2d', tuyChon);
  }
  if (nguCanh === null) throw new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Trình duyệt không vẽ được ảnh.' });
  return nguCanh;
}

async function giaiMaBangTrinhDuyet(bytes: Uint8Array<ArrayBuffer>, dinhDang: DinhDangAnh): Promise<AnhGiaiMa> {
  const blob = new Blob([bytes], { type: `image/${dinhDang}` });
  let anh: ImageBitmap;
  try {
    // Xoay theo EXIF như ảnh hiện trên điện thoại.
    anh = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch (loi) {
    // Trình duyệt cũ không biết giá trị 'from-image' thì báo TypeError: thử lại không có tùy chọn.
    if (!(loi instanceof TypeError)) throw loi;
    anh = await createImageBitmap(blob);
  }
  return { nguon: anh, rong: anh.width, cao: anh.height, dong: () => anh.close() };
}

function veVungBangCanvas(nguon: CanvasImageSource, vung: VungCat, canhVe: number): Uint8ClampedArray {
  const nguCanh = taoNguCanh(canhVe);
  nguCanh.imageSmoothingEnabled = true;
  nguCanh.imageSmoothingQuality = 'high';
  nguCanh.drawImage(nguon, vung.x, vung.y, vung.canh, vung.canh, 0, 0, canhVe, canhVe);
  return nguCanh.getImageData(0, 0, canhVe, canhVe).data;
}

export const MOI_TRUONG_TRINH_DUYET: MoiTruongAnh = Object.freeze({
  giaiMa: giaiMaBangTrinhDuyet,
  veVung: veVungBangCanvas,
});

/**
 * Hàm duy nhất cắt và thu nhỏ (BR-H03). Trình duyệt chỉ vẽ phần vuông ở giữa ra tối đa 896×896 (P52),
 * phần thu về 224 làm bằng TypeScript. Phần cắt từ 896 trở xuống thì trình duyệt chép đúng từng điểm nên
 * mọi trình duyệt cho cùng số; lớn hơn thì bước vẽ của mỗi trình duyệt lọc hơi khác, kết quả gần giống.
 */
function catVaThuNho(nguon: CanvasImageSource, rong: number, cao: number, moiTruong: MoiTruongAnh): AnhVuong {
  const vung = vungCatVuong(rong, cao);
  const canhVe = Math.min(vung.canh, CAU_HINH.nhin.canhVeToiDa);
  const rgba = moiTruong.veVung(nguon, vung, canhVe);
  return { canh: CAU_HINH.nhin.canhAnh, diem: thuNhoVuong(rgba, canhVe) };
}

function loiAnh(tenTep: string, thongBao: string): LoiHuanLuyenMay {
  return new LoiHuanLuyenMay({ ma: 'BR-H04', thongBao, viTri: { tep: tenTep } });
}

function tenCua(tep: Blob): string {
  const ten = (tep as Partial<File>).name;
  return typeof ten === 'string' ? ten : '';
}

/**
 * Nhận một ảnh tải lên (UC-H2, BR-H04). Kiểm dung lượng trước khi đọc, kiểm định dạng và kích thước
 * trong byte đầu file trước khi giải mã, rồi giải mã đúng những byte đã kiểm. Lỗi nào cũng báo
 * `BR-H04` kèm tên file (luồng 2b).
 */
export async function nhanTepAnh(tep: Blob, moiTruong: MoiTruongAnh = MOI_TRUONG_TRINH_DUYET): Promise<AnhVuong> {
  const tenTep = tenCua(tep);
  const { canhAnhToiDa, soDiemAnhToiDa } = CAU_HINH.nhin;
  // Không đọc file quá cỡ vào bộ nhớ.
  kiemTraDungLuongAnh(tenTep, tep.size);
  const ten = tenTep === '' ? 'không tên' : tenTep;
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = new Uint8Array(await tep.arrayBuffer());
  } catch {
    // File bị xóa, đổi trên đĩa hay chưa tải về máy (OneDrive) sau khi chọn: chỉ bỏ ảnh này.
    throw loiAnh(tenTep, `Ảnh ${ten} không đọc được, có thể file đã bị xóa hoặc đổi. Hãy chọn lại.`);
  }
  const kichThuoc = kiemTraTepAnh(tenTep, bytes);
  let anh: AnhGiaiMa;
  try {
    anh = await moiTruong.giaiMa(bytes, kichThuoc.dinhDang);
  } catch {
    throw loiAnh(tenTep, `Ảnh ${ten} bị lỗi, máy không đọc được. Hãy chọn ảnh khác.`);
  }
  try {
    // Phần đầu file có thể khai sai: kiểm lại kích thước thật sau khi giải mã.
    if (anh.rong > canhAnhToiDa || anh.cao > canhAnhToiDa || anh.rong * anh.cao > soDiemAnhToiDa || anh.rong < 1 || anh.cao < 1) {
      throw loiAnh(tenTep, `Ảnh ${ten} bị lỗi, máy không đọc được. Hãy chọn ảnh khác.`);
    }
    return catVaThuNho(anh.nguon, anh.rong, anh.cao, moiTruong);
  } finally {
    anh.dong();
  }
}

/** Nguồn khung hình: thẻ video đang phát camera, canvas, ảnh đã giải mã. */
export type NguonKhungHinh = HTMLVideoElement | HTMLCanvasElement | HTMLImageElement | ImageBitmap | OffscreenCanvas;

function kichThuocNguon(nguon: NguonKhungHinh): { rong: number; cao: number } {
  if ('videoWidth' in nguon) return { rong: nguon.videoWidth, cao: nguon.videoHeight };
  if ('naturalWidth' in nguon) return { rong: nguon.naturalWidth, cao: nguon.naturalHeight };
  return { rong: nguon.width, cao: nguon.height };
}

/** Chụp một khung hình webcam (UC-H2, BR-H03). Camera chưa lên hình thì báo `UC-H2`. */
export function nhanKhungHinh(nguon: NguonKhungHinh, moiTruong: MoiTruongAnh = MOI_TRUONG_TRINH_DUYET): AnhVuong {
  const { rong, cao } = kichThuocNguon(nguon);
  if (!(rong > 0 && cao > 0)) {
    throw new LoiHuanLuyenMay({
      ma: 'UC-H2',
      thongBao: 'Camera chưa có hình. Chờ camera bật xong rồi chụp lại.',
    });
  }
  return catVaThuNho(nguon, rong, cao, moiTruong);
}

export interface TuyChonNhanNhieuAnh {
  readonly tinHieuDung?: AbortSignal;
  readonly khiTienTrien?: (p: TienTrien) => void;
  readonly moiTruong?: MoiTruongAnh;
}

export interface KetQuaNhanNhieuAnh {
  /** Ảnh đọc được, đúng thứ tự file đưa vào. */
  readonly anh: readonly { readonly tenTep: string; readonly anh: AnhVuong }[];
  /** Ảnh bị bỏ, mỗi lỗi `BR-H04` kèm tên file (luồng 2b). */
  readonly loi: readonly LoiDuLieu[];
  /** Học sinh bấm Dừng: chỉ có các ảnh đọc xong trước đó. */
  readonly daDung: boolean;
}

/**
 * Nhận nhiều ảnh tải lên một lượt (UC-H2, luồng 2b): ảnh hỏng bị bỏ qua kèm tên file, các ảnh còn lại
 * vẫn nhận. Báo tiến độ từng ảnh; bấm Dừng thì trả các ảnh đã đọc xong. Lỗi lạ không phải do ảnh thì ném ra.
 */
export async function nhanNhieuTepAnh(
  danhSach: Iterable<Blob>,
  tuyChon: TuyChonNhanNhieuAnh = {},
): Promise<KetQuaNhanNhieuAnh> {
  const tep = [...danhSach];
  const anh: { tenTep: string; anh: AnhVuong }[] = [];
  const loi: LoiDuLieu[] = [];
  for (let i = 0; i < tep.length; i++) {
    if (tuyChon.tinHieuDung?.aborted) return { anh, loi, daDung: true };
    const motTep = tep[i]!;
    try {
      anh.push({ tenTep: tenCua(motTep), anh: await nhanTepAnh(motTep, tuyChon.moiTruong) });
    } catch (l) {
      if (!(l instanceof LoiHuanLuyenMay) || l.ma !== 'BR-H04') throw l;
      loi.push({ ma: l.ma, thongBao: l.thongBao, ...(l.viTri ? { viTri: l.viTri } : {}) });
    }
    tuyChon.khiTienTrien?.({ buoc: i + 1, tongBuoc: tep.length, moTa: 'Đang đọc ảnh' });
  }
  return { anh, loi, daDung: tuyChon.tinHieuDung?.aborted ?? false };
}

const LOI_CAMERA_BI_CHAN = new Set(['NotAllowedError', 'PermissionDeniedError']);
const LOI_KHONG_CO_CAMERA = new Set(['NotFoundError', 'DevicesNotFoundError', 'OverconstrainedError', 'ConstraintNotSatisfiedError']);
const LOI_CAMERA_BAN = new Set(['NotReadableError', 'TrackStartError', 'AbortError']);

/**
 * Luồng 2a: đổi lỗi của `navigator.mediaDevices.getUserMedia` (web thật tự gọi) thành câu học sinh hiểu,
 * chỉ cách cấp lại quyền, và luôn nhắc vẫn tải ảnh lên được. Mã `UC-H2`; trang không có HTTPS (không có
 * `mediaDevices`) thì `NFR-08`. Câu báo không chép lời lỗi gốc của trình duyệt.
 */
export function loiCamera(loi: unknown): LoiHuanLuyenMay {
  const ten = typeof loi === 'object' && loi !== null && 'name' in loi && typeof loi.name === 'string' ? loi.name : '';
  const coMediaDevices =
    typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';
  if (!coMediaDevices) {
    return new LoiHuanLuyenMay({
      ma: 'NFR-08',
      thongBao: 'Trang chưa mở bằng địa chỉ https:// nên trình duyệt không cho dùng camera. Bạn vẫn tải ảnh lên được.',
    });
  }
  if (LOI_CAMERA_BI_CHAN.has(ten)) {
    return new LoiHuanLuyenMay({
      ma: 'UC-H2',
      thongBao:
        'Máy chưa được phép dùng camera. Bấm biểu tượng ổ khóa cạnh địa chỉ trang, chọn Cho phép ở mục Camera, rồi tải lại trang. Trong lúc đó bạn vẫn tải ảnh lên được.',
    });
  }
  if (ten === 'SecurityError') {
    // Trang bị nhúng trong trang khác không cho camera, hay trình duyệt chặn theo chính sách: bấm ổ khóa không giúp được.
    return new LoiHuanLuyenMay({
      ma: 'UC-H2',
      thongBao: 'Trang này đang không được phép dùng camera. Hãy báo thầy cô. Trong lúc đó bạn vẫn tải ảnh lên được.',
    });
  }
  if (LOI_KHONG_CO_CAMERA.has(ten)) {
    return new LoiHuanLuyenMay({
      ma: 'UC-H2',
      thongBao: 'Không tìm thấy camera trên máy này. Bạn vẫn tải ảnh lên được.',
    });
  }
  if (LOI_CAMERA_BAN.has(ten)) {
    return new LoiHuanLuyenMay({
      ma: 'UC-H2',
      thongBao: 'Camera đang bị ứng dụng khác dùng (Zoom, Teams…). Tắt ứng dụng đó rồi thử lại, hoặc tải ảnh lên.',
    });
  }
  return new LoiHuanLuyenMay({ ma: 'UC-H2', thongBao: 'Không bật được camera. Bạn vẫn tải ảnh lên được.' });
}
