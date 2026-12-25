/** Âm thanh mẫu cho test Nghe: sóng sin và file WAV dựng tay. */

/** Sóng sin `tan` Hz, biên độ `bienDo`, dài `soDiem` điểm ở tần số lấy mẫu `tanSo`. */
export function songSin(tan: number, tanSo: number, soDiem: number, bienDo = 0.5): Float32Array {
  const ra = new Float32Array(soDiem);
  for (let i = 0; i < soDiem; i++) ra[i] = bienDo * Math.sin((2 * Math.PI * tan * i) / tanSo);
  return ra;
}

/** Căn bậc hai trung bình bình phương của đoạn [tu, den). */
export function rms(am: Float32Array, tu = 0, den = am.length): number {
  let tong = 0;
  for (let i = tu; i < den; i++) tong += am[i]! ** 2;
  return Math.sqrt(tong / Math.max(1, den - tu));
}

export interface TuyChonWav {
  readonly tanSo?: number;
  readonly soBit?: 8 | 16 | 24 | 32;
  /** 1 là số nguyên PCM, 3 là số thực, 0xfffe là WAVE_FORMAT_EXTENSIBLE (định dạng con theo `soThuc`). */
  readonly dinhDang?: 1 | 3 | 0xfffe;
  readonly soThuc?: boolean;
  /** Ghi đè các trường trong khối fmt để làm file hỏng. */
  readonly soKenhKhai?: number;
  readonly blockAlignKhai?: number;
  /** Ghi đè độ dài khai trong khối data. */
  readonly doDaiDataKhai?: number;
  /** Chèn khối lạ trước khối data (độ dài lẻ để thử byte đệm). */
  readonly khoiLa?: number;
  /** Chèn khối lạ sau khối data. */
  readonly khoiSauData?: number;
  /** Ghi đè độ dài khai ở đầu RIFF (máy ghi chưa chốt file để 0 hay 0xFFFFFFFF). */
  readonly doDaiRiffKhai?: number;
  readonly boFmt?: boolean;
  readonly boData?: boolean;
}

/** Dựng file WAV từ các kênh (số trong [-1, 1]). */
export function taoWav(kenh: readonly Float32Array[], tuyChon: TuyChonWav = {}): Uint8Array<ArrayBuffer> {
  const tanSo = tuyChon.tanSo ?? 16_000;
  const soBit = tuyChon.soBit ?? 16;
  const dinhDang = tuyChon.dinhDang ?? 1;
  const soThuc = tuyChon.soThuc ?? dinhDang === 3;
  const soKenh = kenh.length;
  const soKhung = kenh[0]?.length ?? 0;
  const byteMoiDiem = soBit / 8;
  const blockAlign = soKenh * byteMoiDiem;
  const data = new Uint8Array(soKhung * blockAlign);
  const dv = new DataView(data.buffer);
  for (let i = 0; i < soKhung; i++) {
    for (let k = 0; k < soKenh; k++) {
      const x = kenh[k]![i]!;
      const o = i * blockAlign + k * byteMoiDiem;
      if (soThuc && soBit !== 32) continue; // tổ hợp không hợp lệ để thử file hỏng: để byte 0
      if (soThuc) dv.setFloat32(o, x, true);
      else if (soBit === 8) dv.setUint8(o, Math.round(x * 127 + 128));
      else if (soBit === 16) dv.setInt16(o, Math.round(x * 32767), true);
      else if (soBit === 24) {
        const v = Math.round(x * 8388607);
        dv.setUint8(o, v & 0xff);
        dv.setUint8(o + 1, (v >> 8) & 0xff);
        dv.setUint8(o + 2, (v >> 16) & 0xff);
      } else dv.setInt32(o, Math.round(x * 2147483647), true);
    }
  }
  const khoi: Uint8Array[] = [];
  const dau = (id: string, noiDung: Uint8Array, doDaiKhai = noiDung.length): Uint8Array => {
    const b = new Uint8Array(8 + noiDung.length + (noiDung.length % 2));
    for (let i = 0; i < 4; i++) b[i] = id.charCodeAt(i);
    new DataView(b.buffer).setUint32(4, doDaiKhai >>> 0, true);
    b.set(noiDung, 8);
    return b;
  };
  if (!tuyChon.boFmt) {
    const fmt = new Uint8Array(dinhDang === 0xfffe ? 40 : 16);
    const f = new DataView(fmt.buffer);
    f.setUint16(0, dinhDang, true);
    f.setUint16(2, tuyChon.soKenhKhai ?? soKenh, true);
    f.setUint32(4, tanSo, true);
    f.setUint32(8, tanSo * blockAlign, true);
    f.setUint16(12, tuyChon.blockAlignKhai ?? blockAlign, true);
    f.setUint16(14, soBit, true);
    if (dinhDang === 0xfffe) {
      f.setUint16(16, 22, true);
      f.setUint16(18, soBit, true);
      f.setUint16(24, soThuc ? 3 : 1, true); // hai byte đầu của GUID định dạng con
    }
    khoi.push(dau('fmt ', fmt));
  }
  if (tuyChon.khoiLa !== undefined) khoi.push(dau('LIST', new Uint8Array(tuyChon.khoiLa)));
  if (!tuyChon.boData) khoi.push(dau('data', data, tuyChon.doDaiDataKhai ?? data.length));
  if (tuyChon.khoiSauData !== undefined) khoi.push(dau('LIST', new Uint8Array(tuyChon.khoiSauData).fill(0x7f)));
  const tong = 12 + khoi.reduce((t, k) => t + k.length, 0);
  const ra = new Uint8Array(tong);
  ra.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  new DataView(ra.buffer).setUint32(4, (tuyChon.doDaiRiffKhai ?? tong - 8) >>> 0, true);
  ra.set([0x57, 0x41, 0x56, 0x45], 8); // WAVE
  let o = 12;
  for (const k of khoi) {
    ra.set(k, o);
    o += k.length;
  }
  return ra;
}

/** Blob có tên như File, không cần `File` của trình duyệt. */
export function tepCo(bytes: Uint8Array<ArrayBuffer>, ten: string): Blob {
  const blob = new Blob([bytes]);
  Object.defineProperty(blob, 'name', { value: ten });
  return blob;
}
