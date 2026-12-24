/**
 * Ảnh thành 224×224 điểm RGB cho Nhìn và Chia nhóm (BR-H03, BR-H04, P18, P52). Hàm TypeScript thuần,
 * không đụng DOM: phần giải mã bằng trình duyệt ở `nhan-anh.ts`.
 *
 * Định dạng đọc từ byte đầu file, không tin đuôi tên hay MIME. Kích thước đọc trong phần đầu file
 * trước khi giải mã, để một ảnh PNG vài KB khai 100.000 × 100.000 điểm không làm tràn bộ nhớ.
 * Thu nhỏ bằng trung bình theo vùng tự viết, không nhờ canvas, để cùng điểm ảnh vào thì mọi trình duyệt
 * cho cùng số (P8). Giải mã (màu ICC, gamma) vẫn do trình duyệt làm nên có thể lệch rất ít.
 */
import { CAU_HINH } from './cau-hinh.js';
import { LoiHuanLuyenMay } from './loi.js';

export type DinhDangAnh = 'jpeg' | 'png' | 'webp';

export interface KichThuocAnh {
  readonly dinhDang: DinhDangAnh;
  readonly rong: number;
  readonly cao: number;
}

/** Phần vuông ở giữa ảnh, tính bằng điểm ảnh của ảnh gốc. */
export interface VungCat {
  readonly x: number;
  readonly y: number;
  readonly canh: number;
}

/** Số kênh mỗi điểm của ảnh đã thu nhỏ: đỏ, lục, lam (không có độ trong suốt). */
export const SO_KENH_ANH = 3;

function u16be(b: Uint8Array, i: number): number {
  return (b[i]! << 8) | b[i + 1]!;
}
function u32be(b: Uint8Array, i: number): number {
  return ((b[i]! << 24) | (b[i + 1]! << 16) | (b[i + 2]! << 8) | b[i + 3]!) >>> 0;
}
function u16le(b: Uint8Array, i: number): number {
  return b[i]! | (b[i + 1]! << 8);
}
function u24le(b: Uint8Array, i: number): number {
  return b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16);
}
function la(b: Uint8Array, i: number, chu: string): boolean {
  if (i + chu.length > b.length) return false;
  for (let k = 0; k < chu.length; k++) if (b[i + k] !== chu.charCodeAt(k)) return false;
  return true;
}

function ketQua(dinhDang: DinhDangAnh, rong: number, cao: number): KichThuocAnh | null {
  return rong > 0 && cao > 0 ? { dinhDang, rong, cao } : null;
}

const CHU_KY_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function docPng(b: Uint8Array): KichThuocAnh | null {
  if (b.length < 24 || !la(b, 12, 'IHDR')) return null;
  return ketQua('png', u32be(b, 16), u32be(b, 20));
}

/** Mã khung ảnh SOF0 đến SOF15, trừ DHT (C4), JPG (C8), DAC (CC). */
function laKhungJpeg(ma: number): boolean {
  return ma >= 0xc0 && ma <= 0xcf && ma !== 0xc4 && ma !== 0xc8 && ma !== 0xcc;
}

function docJpeg(b: Uint8Array): KichThuocAnh | null {
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) return null;
    // Byte đệm 0xFF giữa các đoạn được phép.
    while (i < b.length && b[i] === 0xff) i++;
    if (i >= b.length) return null;
    const ma = b[i]!;
    i++;
    // Đoạn không có độ dài: TEM, RST0–7, SOI.
    if (ma === 0x01 || (ma >= 0xd0 && ma <= 0xd8)) continue;
    // Hết ảnh hay tới dữ liệu quét mà chưa gặp khung: không có kích thước.
    if (ma === 0xd9 || ma === 0xda) return null;
    if (i + 2 > b.length) return null;
    const doDai = u16be(b, i);
    if (doDai < 2) return null;
    if (laKhungJpeg(ma)) {
      if (doDai < 7 || i + 7 > b.length) return null;
      return ketQua('jpeg', u16be(b, i + 5), u16be(b, i + 3));
    }
    i += doDai;
  }
  return null;
}

function docWebp(b: Uint8Array): KichThuocAnh | null {
  if (la(b, 12, 'VP8 ')) {
    if (b.length < 30 || b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    return ketQua('webp', u16le(b, 26) & 0x3fff, u16le(b, 28) & 0x3fff);
  }
  if (la(b, 12, 'VP8L')) {
    if (b.length < 25 || b[20] !== 0x2f) return null;
    const b1 = b[21]!;
    const b2 = b[22]!;
    const b3 = b[23]!;
    const b4 = b[24]!;
    return ketQua('webp', 1 + (((b2 & 0x3f) << 8) | b1), 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6)));
  }
  if (la(b, 12, 'VP8X')) {
    if (b.length < 30) return null;
    return ketQua('webp', 1 + u24le(b, 24), 1 + u24le(b, 27));
  }
  return null;
}

/** Định dạng và kích thước đọc trong phần đầu file; không phải JPEG, PNG, WebP hay hỏng phần đầu thì `null`. */
export function docKichThuocAnh(bytes: Uint8Array): KichThuocAnh | null {
  if (bytes.length >= 8 && CHU_KY_PNG.every((v, i) => bytes[i] === v)) return docPng(bytes);
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return docJpeg(bytes);
  if (la(bytes, 0, 'RIFF') && la(bytes, 8, 'WEBP')) return docWebp(bytes);
  return null;
}

function tenHien(tenTep: string): string {
  return tenTep === '' ? 'không tên' : tenTep;
}

function loiAnh(tenTep: string, thongBao: string): LoiHuanLuyenMay {
  return new LoiHuanLuyenMay({ ma: 'BR-H04', thongBao, viTri: { tep: tenTep } });
}

function soMb(byte: number): string {
  return (byte / (1024 * 1024)).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
}

/** Ảnh rỗng hay quá 10 MB thì ném `BR-H04` kèm tên file (BR-H04). Gọi được trước khi đọc nội dung file. */
export function kiemTraDungLuongAnh(tenTep: string, soByte: number): void {
  const { dungLuongAnhToiDa } = CAU_HINH.nhin;
  const ten = tenHien(tenTep);
  if (soByte === 0) throw loiAnh(tenTep, `Ảnh ${ten} trống, không có gì để đọc.`);
  if (soByte > dungLuongAnhToiDa) {
    throw loiAnh(tenTep, `Ảnh ${ten} nặng ${soMb(soByte)} MB, quá ${soMb(dungLuongAnhToiDa)} MB. Hãy chọn ảnh nhỏ hơn.`);
  }
}

/**
 * Kiểm một file ảnh trước khi giải mã (BR-H04, luồng 2b, P52): không rỗng, tối đa 10 MB, là JPEG, PNG
 * hay WebP theo byte đầu file, mỗi cạnh và tổng số điểm ảnh trong giới hạn. Sai thì ném `BR-H04` kèm tên file.
 */
export function kiemTraTepAnh(tenTep: string, bytes: Uint8Array): KichThuocAnh {
  const { canhAnhToiDa, soDiemAnhToiDa } = CAU_HINH.nhin;
  const ten = tenHien(tenTep);
  kiemTraDungLuongAnh(tenTep, bytes.length);
  const kichThuoc = docKichThuocAnh(bytes);
  if (kichThuoc === null) {
    throw loiAnh(tenTep, `Ảnh ${ten} không phải JPEG, PNG hay WebP, hoặc file đã hỏng.`);
  }
  if (kichThuoc.rong > canhAnhToiDa || kichThuoc.cao > canhAnhToiDa || kichThuoc.rong * kichThuoc.cao > soDiemAnhToiDa) {
    throw loiAnh(
      tenTep,
      `Ảnh ${ten} quá lớn (${kichThuoc.rong} × ${kichThuoc.cao} điểm ảnh). Hãy chọn ảnh nhỏ hơn hoặc chụp lại.`,
    );
  }
  return kichThuoc;
}

function loiNoiBo(thongBao: string): LoiHuanLuyenMay {
  return new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao });
}

function laSoNguyenDuong(n: number): boolean {
  return Number.isInteger(n) && n > 0;
}

/** Phần vuông ở giữa ảnh `rong × cao` (BR-H03); lệch lẻ thì làm tròn xuống. */
export function vungCatVuong(rong: number, cao: number): VungCat {
  if (!laSoNguyenDuong(rong) || !laSoNguyenDuong(cao)) throw loiNoiBo('Kích thước ảnh không hợp lệ.');
  const canh = Math.min(rong, cao);
  return { x: Math.floor((rong - canh) / 2), y: Math.floor((cao - canh) / 2), canh };
}

/**
 * Với mỗi điểm ra trên một trục, các điểm nguồn nó phủ và phần phủ (tổng bằng 1). Điểm ra `i` phủ đoạn
 * `[i·s, (i+1)·s)` của trục nguồn, `s = canhNguon / canhDich`; phóng to hay thu nhỏ đều dùng một công thức.
 */
function trongSoTruc(canhNguon: number, canhDich: number): { dau: Int32Array; so: Int32Array; trongSo: Float64Array[] } {
  const s = canhNguon / canhDich;
  const dau = new Int32Array(canhDich);
  const so = new Int32Array(canhDich);
  const trongSo: Float64Array[] = [];
  for (let i = 0; i < canhDich; i++) {
    const tu = i * s;
    const den = (i + 1) * s;
    const k0 = Math.floor(tu);
    const k1 = Math.min(canhNguon, Math.ceil(den));
    const w = new Float64Array(k1 - k0);
    for (let k = k0; k < k1; k++) w[k - k0] = (Math.min(den, k + 1) - Math.max(tu, k)) / s;
    dau[i] = k0;
    so[i] = k1 - k0;
    trongSo.push(w);
  }
  return { dau, so, trongSo };
}

/**
 * Thu phần cắt vuông (RGBA, cạnh `canhNguon`) về 224×224 điểm RGB (BR-H03). Điểm trong suốt được pha với
 * nền trắng trước khi lấy trung bình. Ra `Uint8Array` dài 224 × 224 × 3, hàng trước cột sau.
 */
export function thuNhoVuong(rgba: Uint8ClampedArray | Uint8Array, canhNguon: number): Uint8Array {
  const canhDich = CAU_HINH.nhin.canhAnh;
  if (!laSoNguyenDuong(canhNguon) || rgba.length !== canhNguon * canhNguon * 4) {
    throw loiNoiBo('Số điểm ảnh không khớp kích thước.');
  }
  const truc = trongSoTruc(canhNguon, canhDich);
  // Lượt ngang: mỗi hàng nguồn thành canhDich điểm (số thực, đã pha nền trắng).
  const ngang = new Float64Array(canhNguon * canhDich * SO_KENH_ANH);
  for (let y = 0; y < canhNguon; y++) {
    const hangNguon = y * canhNguon * 4;
    const hangRa = y * canhDich * SO_KENH_ANH;
    for (let x = 0; x < canhDich; x++) {
      const w = truc.trongSo[x]!;
      const k0 = truc.dau[x]!;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = 0; k < truc.so[x]!; k++) {
        const p = hangNguon + (k0 + k) * 4;
        const a = rgba[p + 3]!;
        const nen = 255 - a;
        const wk = w[k]!;
        r += wk * ((rgba[p]! * a) / 255 + nen);
        g += wk * ((rgba[p + 1]! * a) / 255 + nen);
        b += wk * ((rgba[p + 2]! * a) / 255 + nen);
      }
      const o = hangRa + x * SO_KENH_ANH;
      ngang[o] = r;
      ngang[o + 1] = g;
      ngang[o + 2] = b;
    }
  }
  // Lượt dọc: gộp các hàng.
  const ra = new Uint8Array(canhDich * canhDich * SO_KENH_ANH);
  for (let y = 0; y < canhDich; y++) {
    const w = truc.trongSo[y]!;
    const k0 = truc.dau[y]!;
    for (let x = 0; x < canhDich; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = 0; k < truc.so[y]!; k++) {
        const p = ((k0 + k) * canhDich + x) * SO_KENH_ANH;
        const wk = w[k]!;
        r += wk * ngang[p]!;
        g += wk * ngang[p + 1]!;
        b += wk * ngang[p + 2]!;
      }
      const o = (y * canhDich + x) * SO_KENH_ANH;
      ra[o] = lamTron(r);
      ra[o + 1] = lamTron(g);
      ra[o + 2] = lamTron(b);
    }
  }
  return ra;
}

function lamTron(v: number): number {
  return Math.min(255, Math.max(0, Math.round(v)));
}
