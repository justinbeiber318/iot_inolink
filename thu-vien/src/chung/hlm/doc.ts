/**
 * Nhập file .hlm (UC-I1, UC-I2). File là không đáng tin (quy tắc 1.5, NFR-10). Kiểm theo đúng
 * thứ tự quy tắc 6: dung lượng nén → giải nén có đếm byte thật → tên tệp → manifest → phiên bản
 * → chức năng → mô hình nền. Nội dung model/ do module kiểm khi `moGoiMoHinh`. Hàm không đụng
 * dự án đang mở: người gọi chỉ thay dự án khi `docFileHlm` trả kết quả VÀ `moGoiMoHinh(ket.goi)`
 * của module chạy xong không lỗi (quy tắc 6).
 */
import { Unzip, UnzipInflate } from 'fflate';
import { CAU_HINH } from '../cau-hinh.js';
import type { GoiMoHinh, IdChucNang } from '../khuon-module.js';
import type { LoiHuanLuyenMay } from '../loi.js';
import { KHONG_HOP_LE, loiFile, soMB, soVN } from './bao-loi.js';
import { kiemTraManifest, type ManifestHlm } from './manifest.js';
import { doiChieuMucLuc } from './muc-luc.js';
import { nangLenBanHienTai } from './phien-ban.js';
import { phanLoaiTenTep } from './ten-tep.js';

const { fileHlm } = CAU_HINH;

export interface TuyChonNhap {
  /** Chức năng đang mở. Có thì file của chức năng khác bị từ chối (BR-X07). */
  readonly chucNang?: IdChucNang;
}

export interface KetQuaNhap {
  readonly manifest: ManifestHlm;
  readonly goi: GoiMoHinh;
  /** Mẫu trong `samples/`, `null` khi file không kèm mẫu (P12: chỉ dùng thử được). */
  readonly mau: Readonly<Record<string, Uint8Array>> | null;
}

export function docFileHlm(duLieu: Uint8Array, tuyChon: TuyChonNhap = {}): Promise<KetQuaNhap> {
  try {
    return Promise.resolve(docDongBo(duLieu, tuyChon));
  } catch (loi) {
    return Promise.reject(loi as Error);
  }
}

function docDongBo(duLieu: Uint8Array, tuyChon: TuyChonNhap): KetQuaNhap {
  if (duLieu.length > fileHlm.dungLuongNenToiDa) {
    throw loiFile('BR-X05', `File quá lớn. File .hlm tối đa ${soMB(fileHlm.dungLuongNenToiDa)}.`);
  }
  const { tep, soMuc } = giaiNen(duLieu);
  doiChieuMucLuc(duLieu, soMuc, tep);
  const sauNang = nangLenBanHienTai({ manifest: docManifest(tep.get('manifest.json')), tep });
  const manifest = kiemTraManifest(sauNang.manifest, tuyChon.chucNang);

  const moHinh: Record<string, Uint8Array> = Object.create(null) as Record<string, Uint8Array>;
  const mau: Record<string, Uint8Array> = Object.create(null) as Record<string, Uint8Array>;
  let soMau = 0;
  for (const [ten, noiDung] of sauNang.tep) {
    const loai = phanLoaiTenTep(ten);
    if (loai?.loai === 'model') moHinh[loai.duongDan] = noiDung;
    if (loai?.loai === 'samples') {
      mau[loai.duongDan] = noiDung;
      soMau += 1;
    }
  }
  if (Object.keys(moHinh).length === 0) throw loiFile('BR-X06', `${KHONG_HOP_LE}: file không có mô hình.`);
  if (manifest.hasSamples !== soMau > 0) {
    throw loiFile('BR-X06', `${KHONG_HOP_LE}: tờ khai và dữ liệu mẫu bên trong không khớp.`);
  }

  return {
    manifest,
    goi: { tep: moHinh, tenLop: manifest.classes, moHinhNen: manifest.baseModel },
    mau: manifest.hasSamples ? mau : null,
  };
}

/**
 * Giải nén theo luồng, đẩy vào từng mảnh 16 KB để mỗi lần giải nén ra tối đa khoảng 16 MB (P27),
 * và đếm byte thật thay vì tin kích thước ghi trong zip (BR-X05, P10). Thư mục được bỏ qua.
 */
function giaiNen(duLieu: Uint8Array): { tep: Map<string, Uint8Array>; soMuc: number } {
  const cacPhan = new Map<string, Uint8Array[]>();
  let tongByte = 0;
  let soTep = 0;
  let loi: LoiHuanLuyenMay | null = null;

  const giaiNen = new Unzip((tep) => {
    if (loi !== null) return;
    soTep += 1;
    if (soTep > fileHlm.soTepToiDa) {
      loi = loiFile('BR-X05', `File chứa quá nhiều tệp bên trong (tối đa ${soVN(fileHlm.soTepToiDa)}).`);
      return;
    }
    const loai = phanLoaiTenTep(tep.name);
    if (loai === null) {
      loi = loiFile('BR-X06', `${KHONG_HOP_LE}: có tệp bên trong mang tên không được phép.`, tep.name);
      return;
    }
    if (loai.loai === 'thu-muc') return;
    if (cacPhan.has(tep.name)) {
      loi = loiFile('BR-X06', `${KHONG_HOP_LE}: có hai tệp bên trong trùng tên.`, tep.name);
      return;
    }
    const phan: Uint8Array[] = [];
    cacPhan.set(tep.name, phan);
    tep.ondata = (loiGiaiNen, manh) => {
      if (loi !== null) return;
      if (loiGiaiNen !== null) {
        loi = loiFile('BR-X06', `${KHONG_HOP_LE}: dữ liệu nén bị hỏng.`, tep.name);
        return;
      }
      tongByte += manh.length;
      if (tongByte > fileHlm.dungLuongGiaiNenToiDa) {
        loi = loiFile(
          'BR-X05',
          `File giải nén ra quá lớn (tối đa ${soMB(fileHlm.dungLuongGiaiNenToiDa)}). File có thể đã bị hỏng.`,
        );
        tep.terminate(); // phần còn lại của mảnh 16 KB này vẫn có thể được giải nén rồi bỏ đi
        return;
      }
      phan.push(manh);
    };
    try {
      tep.start();
    } catch {
      loi = loiFile('BR-X06', `${KHONG_HOP_LE}: tệp bên trong nén theo cách không hỗ trợ.`, tep.name);
    }
  });
  giaiNen.register(UnzipInflate);

  const manh = fileHlm.manhGiaiNen;
  try {
    for (let i = 0; i < duLieu.length && loi === null; i += manh) {
      giaiNen.push(duLieu.subarray(i, i + manh), i + manh >= duLieu.length);
    }
  } catch {
    loi ??= loiFile('BR-X06', `${KHONG_HOP_LE}: không đọc được dữ liệu nén.`);
  }
  if (loi !== null) throw loi;

  // Ghép từng tệp rồi bỏ ngay các mảnh của nó, để lúc ghép không giữ hai bản của mọi tệp.
  const ket = new Map<string, Uint8Array>();
  for (const [ten, phan] of cacPhan) {
    ket.set(ten, noi(phan));
    phan.length = 0;
  }
  return { tep: ket, soMuc: soTep };
}

/** Luôn trả mảng riêng: tệp kiểu stored có thể là phần cắt ra từ chính file zip, `.buffer` sẽ ra cả file. */
function noi(phan: readonly Uint8Array[]): Uint8Array {
  const dau = phan[0];
  if (phan.length === 1 && dau !== undefined) {
    return dau.byteOffset === 0 && dau.buffer.byteLength === dau.length ? dau : dau.slice();
  }
  const ket = new Uint8Array(phan.reduce((tong, p) => tong + p.length, 0));
  let viTri = 0;
  for (const p of phan) {
    ket.set(p, viTri);
    viTri += p.length;
  }
  return ket;
}

function docManifest(noiDung: Uint8Array | undefined): Readonly<Record<string, unknown>> {
  if (noiDung === undefined) throw loiFile('BR-X06', `${KHONG_HOP_LE}: thiếu tờ khai manifest.json.`);
  if (noiDung.length > fileHlm.dungLuongManifestToiDa) {
    throw loiFile('BR-X05', 'Tờ khai manifest.json bên trong file quá lớn.');
  }
  let tho: unknown;
  try {
    tho = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(noiDung));
  } catch {
    throw loiFile('BR-X06', `${KHONG_HOP_LE}: tờ khai manifest.json không đọc được.`);
  }
  if (typeof tho !== 'object' || tho === null || Array.isArray(tho)) {
    throw loiFile('BR-X06', `${KHONG_HOP_LE}: tờ khai bên trong sai cấu trúc.`);
  }
  return tho as Readonly<Record<string, unknown>>;
}
