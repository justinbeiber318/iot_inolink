/** Đọc và ghi file .hlm (BA mục 10). Phần còn lại của thư viện chỉ dùng file này. */
export { docFileHlm, type KetQuaNhap, type TuyChonNhap } from './doc.js';
export { taoFileHlm, type TuyChonXuat } from './ghi.js';
export type { ManifestHlm } from './manifest.js';
export { crc32 } from './muc-luc.js';
export { CAC_BUOC_NANG, nangPhienBan, type NoiDungFile } from './phien-ban.js';
