/**
 * Nhận dạng file âm thanh và đọc WAV (UC-N2, P60). Hàm TypeScript thuần, không đụng DOM: phần giải mã
 * bằng trình duyệt ở `thu-am.ts`.
 *
 * Định dạng đọc từ byte đầu file, không tin đuôi tên hay MIME. WAV đọc hẳn bằng TypeScript: thời lượng
 * biết từ phần đầu file trước khi đọc số, và mọi trình duyệt ra cùng số. File nén (MP3, M4A, OGG…) do
 * trình duyệt giải mã.
 */
import { CAU_HINH } from '../../chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../chung/loi.js';

export type DinhDangAm = 'wav' | 'mp3' | 'aac' | 'ogg' | 'flac' | 'mp4' | 'webm';

/** Âm thanh chưa đổi: mỗi kênh một mảng số trong [-1, 1], cùng độ dài. */
export interface AmNhieuKenh {
  readonly kenh: readonly Float32Array[];
  readonly tanSo: number;
}

function la(b: Uint8Array, i: number, chu: string): boolean {
  if (i + chu.length > b.length) return false;
  for (let k = 0; k < chu.length; k++) if (b[i + k] !== chu.charCodeAt(k)) return false;
  return true;
}

/** Định dạng theo chữ ký đầu file; không nhận ra thì `null`. */
export function nhanDangTepAm(b: Uint8Array): DinhDangAm | null {
  if (la(b, 0, 'RIFF') && la(b, 8, 'WAVE')) return 'wav';
  if (la(b, 0, 'ID3')) return 'mp3';
  if (la(b, 0, 'OggS')) return 'ogg';
  if (la(b, 0, 'fLaC')) return 'flac';
  if (la(b, 4, 'ftyp')) return 'mp4';
  if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
  if (b.length >= 2 && b[0] === 0xff && (b[1]! & 0xe0) === 0xe0) {
    // Khung MPEG: 11 bit đồng bộ, 2 bit phiên bản, 2 bit lớp. ADTS (AAC) có 4 bit đầu 1111 và lớp 00.
    if ((b[1]! & 0xf6) === 0xf0) return 'aac';
    const phienBan = (b[1]! >> 3) & 3;
    const lop = (b[1]! >> 1) & 3;
    if (phienBan !== 1 && lop === 1) return 'mp3';
  }
  return null;
}

function tenHien(tenTep: string): string {
  return tenTep === '' ? 'không tên' : tenTep;
}

/** File hỏng hay không phải âm thanh đọc được (UC-N2). */
export function loiTepHong(tenTep: string): LoiHuanLuyenMay {
  return new LoiHuanLuyenMay({
    ma: 'UC-N2',
    thongBao: `File ${tenHien(tenTep)} bị lỗi hoặc không phải âm thanh máy đọc được. Hãy chọn file khác.`,
    viTri: { tep: tenTep },
  });
}

function loiQuaDai(tenTep: string): LoiHuanLuyenMay {
  const { thoiLuongTepToiDaGiay } = CAU_HINH.nghe;
  return new LoiHuanLuyenMay({
    ma: 'UC-N2',
    thongBao: `File ${tenHien(tenTep)} dài quá ${thoiLuongTepToiDaGiay} giây. Hãy cắt ngắn rồi tải lại.`,
    viTri: { tep: tenTep },
  });
}

/** Tần số lấy mẫu gốc nằm trong 8–96 kHz (P60). */
export function tanSoHopLe(tanSo: number): boolean {
  const { tanSoGocToiThieu, tanSoGocToiDa } = CAU_HINH.nghe;
  return Number.isInteger(tanSo) && tanSo >= tanSoGocToiThieu && tanSo <= tanSoGocToiDa;
}

interface DinhDangWav {
  readonly soThuc: boolean;
  readonly soKenh: number;
  readonly tanSo: number;
  readonly blockAlign: number;
  readonly soBit: number;
}

function docKhoiFmt(dv: DataView, o: number, doDai: number): DinhDangWav | null {
  if (doDai < 16) return null;
  let ma = dv.getUint16(o, true);
  const soKenh = dv.getUint16(o + 2, true);
  const tanSo = dv.getUint32(o + 4, true);
  const blockAlign = dv.getUint16(o + 12, true);
  const soBit = dv.getUint16(o + 14, true);
  if (ma === 0xfffe) {
    // WAVE_FORMAT_EXTENSIBLE: định dạng thật ở hai byte đầu của GUID định dạng con.
    if (doDai < 40) return null;
    ma = dv.getUint16(o + 24, true);
  }
  const soThuc = ma === 3;
  if (ma !== 1 && !soThuc) return null;
  if (soThuc ? soBit !== 32 : ![8, 16, 24, 32].includes(soBit)) return null;
  return { soThuc, soKenh, tanSo, blockAlign, soBit };
}

/**
 * Đọc WAV PCM (8 bit không dấu, 16, 24, 32 bit nguyên) hoặc số thực 32 bit, 1 đến 8 kênh, 8–96 kHz,
 * tối đa 60 giây (P60). Thời lượng kiểm theo phần đầu file trước khi đọc số. Hỏng chỗ nào cũng báo
 * `UC-N2` kèm tên file; khối data khai dài hơn phần có thật thì từ chối, không cắt cụt âm thầm (trừ file
 * máy ghi chưa chốt: RIFF và data cùng khai 0 hay 0xFFFFFFFF thì lấy phần còn lại).
 */
export function docWav(tenTep: string, bytes: Uint8Array): AmNhieuKenh {
  if (bytes.length < 12 || nhanDangTepAm(bytes) !== 'wav') throw loiTepHong(tenTep);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fmt: DinhDangWav | null = null;
  let o = 12;
  while (o + 8 <= bytes.length) {
    const doDaiKhai = dv.getUint32(o + 4, true);
    const batDau = o + 8;
    const conLai = bytes.length - batDau;
    if (la(bytes, o, 'fmt ')) {
      if (doDaiKhai > conLai) throw loiTepHong(tenTep);
      fmt = docKhoiFmt(dv, batDau, doDaiKhai);
      if (fmt === null) throw loiTepHong(tenTep);
    } else if (la(bytes, o, 'data')) {
      if (fmt === null) throw loiTepHong(tenTep);
      let doDai = doDaiKhai;
      // Máy ghi chưa chốt file để cả độ dài RIFF lẫn data là 0 hay 0xFFFFFFFF: lấy phần còn lại. RIFF đã chốt
      // mà data khai 0 thì data rỗng thật, không đọc khối phía sau thành tiếng.
      const riff = dv.getUint32(4, true);
      const chuaChot = riff === 0 || riff === 0xffffffff;
      if (chuaChot && (doDai === 0 || doDai === 0xffffffff)) doDai = conLai;
      else if (doDai > conLai) throw loiTepHong(tenTep);
      return docSoWav(tenTep, dv, batDau, doDai, fmt);
    } else if (doDaiKhai > conLai) {
      throw loiTepHong(tenTep);
    }
    // Khối có độ dài lẻ được đệm một byte.
    o = batDau + doDaiKhai + (doDaiKhai % 2);
  }
  throw loiTepHong(tenTep);
}

function docSoWav(tenTep: string, dv: DataView, batDau: number, doDai: number, fmt: DinhDangWav): AmNhieuKenh {
  const { soKenh, tanSo, blockAlign, soBit, soThuc } = fmt;
  const byteMoiDiem = soBit / 8;
  if (soKenh < 1 || soKenh > CAU_HINH.nghe.soKenhToiDa || blockAlign !== soKenh * byteMoiDiem || !tanSoHopLe(tanSo)) {
    throw loiTepHong(tenTep);
  }
  const soKhung = Math.floor(doDai / blockAlign);
  if (soKhung > CAU_HINH.nghe.thoiLuongTepToiDaGiay * tanSo) throw loiQuaDai(tenTep);
  const kenh = Array.from({ length: soKenh }, () => new Float32Array(soKhung));
  for (let i = 0; i < soKhung; i++) {
    for (let k = 0; k < soKenh; k++) {
      const o = batDau + i * blockAlign + k * byteMoiDiem;
      let x: number;
      if (soThuc) x = dv.getFloat32(o, true);
      else if (soBit === 8) x = (dv.getUint8(o) - 128) / 128;
      else if (soBit === 16) x = dv.getInt16(o, true) / 32768;
      else if (soBit === 24) x = ((dv.getUint8(o + 2) << 24) | (dv.getUint8(o + 1) << 16) | (dv.getUint8(o) << 8)) / 2147483648;
      else x = dv.getInt32(o, true) / 2147483648;
      kenh[k]![i] = x;
    }
  }
  return { kenh, tanSo };
}

/**
 * Kiểm âm thanh trình duyệt vừa giải mã từ file nén (P60): đúng tần số đã xin, 1 đến 8 kênh cùng độ dài,
 * tối đa 60 giây.
 */
export function kiemTraAmGiaiMa(tenTep: string, am: AmNhieuKenh, tanSoDaXin = CAU_HINH.nghe.tanSoLayMau): void {
  if (am.tanSo !== tanSoDaXin) {
    throw new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Trình duyệt giải mã âm thanh sai tần số.' });
  }
  const soKenh = am.kenh.length;
  if (soKenh < 1 || soKenh > CAU_HINH.nghe.soKenhToiDa) throw loiTepHong(tenTep);
  const doDai = am.kenh[0]!.length;
  if (am.kenh.some((k) => k.length !== doDai)) throw loiTepHong(tenTep);
  if (doDai > CAU_HINH.nghe.thoiLuongTepToiDaGiay * am.tanSo) throw loiQuaDai(tenTep);
}
