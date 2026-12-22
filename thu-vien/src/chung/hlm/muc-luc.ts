/**
 * Đối chiếu với mục lục ở cuối file zip (central directory). Bộ giải nén theo luồng của fflate
 * chỉ đọc header từng tệp và không kiểm CRC, nên file hỏng một bit hay bị cắt cụt giữa hai tệp
 * vẫn qua được. Ở đây đòi file phải có mục lục, mục lục khớp đúng các tệp đã giải nén, và
 * CRC-32 của từng tệp đúng (BR-X06, BR-X02: không nhận kết quả sai mà không biết).
 */
import { KHONG_HOP_LE, loiFile } from './bao-loi.js';

const CHU_KY_CUOI = 0x06054b50;
const CHU_KY_MUC = 0x02014b50;
const DO_DAI_CUOI = 22;
const CHU_THICH_TOI_DA = 0xffff;

interface MucLuc {
  readonly crc: number;
  readonly kichThuoc: number;
}

const BANG_CRC = (() => {
  const bang = new Int32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    bang[i] = c;
  }
  return bang;
})();

export function crc32(duLieu: Uint8Array): number {
  let c = -1;
  for (let i = 0; i < duLieu.length; i++) c = (BANG_CRC[(c ^ (duLieu[i] ?? 0)) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

const hong = () => loiFile('BR-X06', `${KHONG_HOP_LE}: file bị hỏng hoặc bị cắt cụt.`);

/** Đọc mục lục. Tên giải mã giống fflate: UTF-8 khi cờ 11 bật, không thì latin1. */
function docMucLuc(duLieu: Uint8Array): Map<string, MucLuc> {
  const xem = new DataView(duLieu.buffer, duLieu.byteOffset, duLieu.byteLength);
  const u16 = (o: number) => xem.getUint16(o, true);
  const u32 = (o: number) => xem.getUint32(o, true);

  let cuoi = -1;
  const batDau = Math.max(0, duLieu.length - DO_DAI_CUOI - CHU_THICH_TOI_DA);
  for (let i = duLieu.length - DO_DAI_CUOI; i >= batDau; i--) {
    if (u32(i) === CHU_KY_CUOI && i + DO_DAI_CUOI + u16(i + 20) === duLieu.length) {
      cuoi = i;
      break;
    }
  }
  if (cuoi < 0) throw hong();

  const soMuc = u16(cuoi + 10);
  const kichThuocMucLuc = u32(cuoi + 12);
  let viTri = u32(cuoi + 16);
  if (viTri + kichThuocMucLuc > cuoi) throw hong();

  const ket = new Map<string, MucLuc>();
  for (let n = 0; n < soMuc; n++) {
    if (viTri + 46 > cuoi || u32(viTri) !== CHU_KY_MUC) throw hong();
    const co = u16(viTri + 8);
    const crc = u32(viTri + 16);
    const kichThuoc = u32(viTri + 24);
    const dai = u16(viTri + 28);
    const tiep = viTri + 46 + dai + u16(viTri + 30) + u16(viTri + 32);
    if (tiep > cuoi) throw hong();
    const byteTen = duLieu.subarray(viTri + 46, viTri + 46 + dai);
    const ten = co & 0x800 ? new TextDecoder().decode(byteTen) : Array.from(byteTen, (b) => String.fromCharCode(b)).join('');
    if (ket.has(ten)) throw hong();
    ket.set(ten, { crc, kichThuoc });
    viTri = tiep;
  }
  return ket;
}

/**
 * `soMucDaGap`: số tệp và thư mục bộ giải nén theo luồng đã gặp. `tep`: các tệp đã giải nén
 * (không gồm thư mục). Sai bất cứ chỗ nào thì báo file hỏng.
 */
export function doiChieuMucLuc(duLieu: Uint8Array, soMucDaGap: number, tep: ReadonlyMap<string, Uint8Array>): void {
  const mucLuc = docMucLuc(duLieu);
  if (mucLuc.size !== soMucDaGap) throw hong();
  for (const [ten, noiDung] of tep) {
    const muc = mucLuc.get(ten);
    if (muc?.kichThuoc !== noiDung.length || muc.crc !== crc32(noiDung)) throw hong();
  }
}
