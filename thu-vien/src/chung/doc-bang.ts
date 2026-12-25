/**
 * Đọc bảng số liệu từ .xlsx, .xls, .csv ngay trên máy (UC-D1, BR-D07), dùng chung cho Dự đoán
 * và Đọc (P20). File do người khác gửi là không đáng tin (quy tắc 1.5): giới hạn dung lượng, chặn
 * zip bomb trong .xlsx, giới hạn số dòng, số cột, độ dài ô. SheetJS 0.20.3 (P28) chỉ được nạp
 * khi học sinh mở file, để trang không chậm lúc đầu.
 */
import { Inflate } from 'fflate';
import { CAU_HINH } from './cau-hinh.js';
import { LoiHuanLuyenMay, type ViTriLoi } from './loi.js';

export type GiaTriO = string | number | null;

export interface Bang {
  readonly tenCot: readonly string[];
  readonly dong: readonly (readonly GiaTriO[])[];
  /** Số thứ tự trong file của từng dòng (dòng tiêu đề thường là 1), để báo đúng ô như "B7". */
  readonly soDongTrongFile: readonly number[];
  /** Cột trong file của từng cột (0 là cột A), vì bảng có thể bắt đầu ở cột C hay có cột trống xen giữa. */
  readonly cotTrongFile: readonly number[];
}

const { bang: GIOI_HAN } = CAU_HINH;
const MB = 1024 * 1024;
const MANH = 16 * 1024;

/** Mã lỗi của use case đang mở file (P26): UC-D1 cho Dự đoán, UC-V2 cho Đọc. */
export type MaLoiBang = 'UC-D1' | 'UC-V2';

const taoLoiBang =
  (ma: MaLoiBang) =>
  (thongBao: string, viTri?: ViTriLoi): LoiHuanLuyenMay =>
    new LoiHuanLuyenMay({ ma, thongBao, ...(viTri === undefined ? {} : { viTri }) });
type LoiBang = ReturnType<typeof taoLoiBang>;



const TRANG_DAU_TRONG = 'Chưa có bảng số liệu. Với file Excel, máy chỉ đọc trang (sheet) đầu tiên.';
const FILE_HONG = 'Không đọc được file. File có thể bị hỏng hoặc không phải file Excel.';

/** Địa chỉ ô kiểu Excel: cột 0, dòng 7 → "A7". */
export function tenO(cot: number, dong: number): string {
  let ten = '';
  for (let n = cot + 1; n > 0; n = Math.floor((n - 1) / 26)) ten = String.fromCharCode(65 + ((n - 1) % 26)) + ten;
  return `${ten}${dong}`;
}

export async function docBang(duLieu: Uint8Array, tenTep: string, ma: MaLoiBang = 'UC-D1'): Promise<Bang> {
  const loiBang = taoLoiBang(ma);
  if (duLieu.length > GIOI_HAN.dungLuongFileToiDa) {
    throw loiBang(`File quá lớn. Bảng số liệu tối đa ${GIOI_HAN.dungLuongFileToiDa / MB} MB.`);
  }
  const duoi = /\.(xlsx|xls|csv)$/i.exec(tenTep)?.[1]?.toLowerCase();
  if (duoi === undefined) throw loiBang('Chỉ mở được file .xlsx, .xls hoặc .csv.');
  if (duLieu.length === 0) throw loiBang('File trống, chưa có số liệu.');

  let chuCsv: string | undefined;
  if (duoi === 'csv') {
    chuCsv = giaiMaUtf8(duLieu, loiBang);
    // SheetJS đoán định dạng từ mấy byte đầu, kể cả với chữ: "PK\x03\x04" là đọc như zip, bỏ qua kiemTraGiaiNen.
    if (laDauNhiPhan(chuCsv)) {
      throw loiBang('File .csv này không phải bảng chữ: nội dung giống một loại file khác (file nén, file Excel cũ). Hãy mở file bằng Excel rồi lưu lại dạng CSV.');
    }
  }
  if (duoi === 'xlsx') {
    if (!batDauBang(duLieu, [0x50, 0x4b, 0x03, 0x04])) throw loiBang(FILE_HONG);
    kiemTraGiaiNen(duLieu, loiBang);
  }
  if (duoi === 'xls' && !batDauBang(duLieu, [0xd0, 0xcf, 0x11, 0xe0])) throw loiBang(FILE_HONG);

  const XLSX = await import('xlsx');
  const tuyChon = {
    dense: true,
    cellDates: true,
    cellFormula: false,
    cellHTML: false,
    cellNF: false,
    cellStyles: false,
    cellText: false,
    bookVBA: false,
    sheets: 0,
    sheetRows: GIOI_HAN.soDongToiDa + GIOI_HAN.dongDuPhong + 1,
  };
  let so: ReturnType<typeof XLSX.read>;
  try {
    // CSV đọc nguyên chữ: SheetJS tự đổi "25,5" thành 255 vì coi dấu phẩy là dấu ngăn hàng nghìn.
    so =
      chuCsv === undefined
        ? XLSX.read(duLieu, { type: 'array', ...tuyChon }) // không dùng nodim: mất !fullref, không biết bảng bị cắt
        : XLSX.read(chuCsv, { type: 'string', raw: true, FS: dauPhanCach(chuCsv), ...tuyChon });
  } catch {
    throw loiBang(FILE_HONG);
  }

  const tenTrang = so.SheetNames[0];
  const trang = tenTrang === undefined ? undefined : so.Sheets[tenTrang];
  const vung = trang?.['!ref'];
  if (trang === undefined || vung === undefined) throw loiBang(TRANG_DAU_TRONG);
  // sheetRows tính theo số dòng tuyệt đối trong trang. Với .xlsx/.xls, !fullref là vùng thật khi đã bị cắt
  // (SheetJS khai kiểu any); CSV không có !fullref nên đọc chạm dòng cuối cho phép là coi như bị cắt.
  const vungDay: unknown = trang['!fullref'];
  const ca = XLSX.utils.decode_range(typeof vungDay === 'string' ? vungDay : vung);
  if (ca.e.r + 1 >= tuyChon.sheetRows) {
    throw loiBang(`Bảng có quá nhiều dòng (tối đa ${GIOI_HAN.soDongToiDa}). Hãy xóa các dòng thừa ở cuối bảng.`);
  }
  if (ca.e.c - ca.s.c + 1 > GIOI_HAN.soCotToiDa) {
    throw loiBang(`Bảng có quá nhiều cột (tối đa ${GIOI_HAN.soCotToiDa}). Hãy xóa các cột thừa.`);
  }
  // Ô lỗi công thức (#DIV/0!, #N/A) giữ nguyên chữ để báo đúng, không thành ô trống.
  for (const dong of trang['!data'] ?? []) {
    dong?.forEach((o, cot) => {
      if (o?.t === 'e') dong[cot] = { t: 's', v: XLSX.utils.format_cell(o) || '#LỖI' };
    });
  }
  const oTho = XLSX.utils.sheet_to_json<unknown[]>(trang, { header: 1, raw: true, defval: null, blankrows: true });
  const dau = XLSX.utils.decode_range(vung).s;
  return chuanHoa(oTho, dau.r + 1, dau.c, loiBang);
}

/** Bảng học sinh gõ tay dùng cùng luật như file. Dòng tiêu đề là dòng 1. */
export function taoBang(
  tenCot: readonly string[],
  dong: readonly (readonly GiaTriO[])[],
  ma: MaLoiBang = 'UC-D1',
): Bang {
  return chuanHoa([tenCot, ...dong], 1, 0, taoLoiBang(ma));
}

function batDauBang(duLieu: Uint8Array, dau: readonly number[]): boolean {
  return dau.every((b, i) => duLieu[i] === b);
}

/**
 * Dấu phân cách CSV lấy từ dòng tiêu đề (dòng không trống đầu tiên), bỏ phần trong ngoặc kép: có tab
 * thì tab, có chấm phẩy thì chấm phẩy, không thì phẩy. SheetJS tự đoán bằng cách đếm cả các dòng số
 * liệu, nên bảng toàn số có dấu phẩy thập phân ("25,5;80,5") bị tách sai theo dấu phẩy.
 */
function dauPhanCach(chu: string): string {
  const dong = chu.replace(/^\uFEFF/, '').split(/\r?\n/).find((d) => d.trim() !== '') ?? '';
  const ngoaiNgoac = dong.replace(/"[^"]*"/g, '');
  if (ngoaiNgoac.includes('\t')) return '\t';
  if (ngoaiNgoac.includes(';')) return ';';
  return ',';
}

function giaiMaUtf8(duLieu: Uint8Array, loiBang: LoiBang): string {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(duLieu);
  } catch {
    throw loiBang('File CSV cần lưu dạng UTF-8. Trong Excel chọn "Lưu thành" rồi chọn "CSV UTF-8".');
  }
}

/**
 * .xlsx là file zip. SheetJS đọc zip theo mục lục ở cuối file (nhảy tới offset của từng tệp) và
 * giải nén tới hết luồng nén, không theo kích thước khai báo. Vì vậy ở đây đi đúng đường đó: tìm
 * mục lục từ cuối file như SheetJS, với mỗi tệp nén thì giải nén thử theo mảnh 16 KB và đếm byte
 * thật, cộng dồn mọi tệp (kể cả nhiều mục trỏ cùng một chỗ); quá giới hạn thì dừng ngay (P29).
 * SheetJS còn cấp bộ nhớ trước theo kích thước khai báo, nên khai quá giới hạn hay dùng ZIP64 cũng bị chặn.
 */
/**
 * Bốn byte đầu (UTF-8, như SheetJS đổi chữ về byte) mà SheetJS coi là định dạng nhị phân chứ không phải chữ:
 * zip, BIFF, Lotus, DBF, ký tự điều khiển (xem `readSync` của xlsx). Các đường đó không qua kiemTraGiaiNen.
 */
function laDauNhiPhan(chu: string): boolean {
  const [b0 = 0, b1 = 0, b2 = 0, b3 = 0] = new TextEncoder().encode(chu.slice(0, 4));
  if (b0 < 0x09 || b0 === 0x0b || b0 === 0x0c || (b0 >= 0x0e && b0 < 0x20) || b0 === 0xff) return true;
  if (b0 === 0x09 && b1 <= 0x08) return true;
  if (b0 === 0x50 && b1 === 0x4b && b2 < 0x09 && b3 < 0x09) return true;
  // DBF của SheetJS: byte đầu là phiên bản ('0', '1' nằm trong danh sách) và hai byte sau nhỏ.
  return (b0 === 0x30 || b0 === 0x31) && b2 <= 12 && b3 <= 31;
}

function kiemTraGiaiNen(duLieu: Uint8Array, loiBang: LoiBang): void {
  const xem = new DataView(duLieu.buffer, duLieu.byteOffset, duLieu.byteLength);
  const u16 = (o: number) => xem.getUint16(o, true);
  const u32 = (o: number) => xem.getUint32(o, true);
  const hong = () => loiBang(FILE_HONG);
  const quaLon = () => loiBang('File Excel giải nén ra quá lớn. File có thể bị hỏng.');
  /** Trường ZIP64 (mã 0x0001) cho khai kích thước 64 bit mà SheetJS sẽ tin; file Excel thường không dùng. */
  const coZip64 = (batDau: number, dai: number): void => {
    if (batDau + dai > duLieu.length) throw hong();
    for (let o = batDau; o + 4 <= batDau + dai; o += 4 + u16(o + 2)) if (u16(o) === 0x0001) throw hong();
  };

  let cuoi = duLieu.length - 4;
  while (cuoi >= 0 && u32(cuoi) !== 0x06054b50) cuoi--;
  if (cuoi < 0 || cuoi + 20 > duLieu.length) throw hong();
  const soMuc = u16(cuoi + 8);
  if (soMuc > GIOI_HAN.soMucXlsxToiDa) throw hong();

  let viTriMuc = u32(cuoi + 16);
  let tong = 0;
  // Chặn cả công giải nén, không chỉ số byte ra: mỗi tệp chỉ giải nén trong đúng phần nén mục lục khai,
  // hai mục không được trỏ chung hay chồng vùng (nhiều mục trỏ một chỗ làm giải nén lại cùng dữ liệu mãi).
  const vungNen: [number, number][] = [];
  for (let n = 0; n < soMuc; n++) {
    if (viTriMuc + 46 > duLieu.length) throw hong();
    const nenKhai = u32(viTriMuc + 20);
    const daiTen = u16(viTriMuc + 28);
    const daiThem = u16(viTriMuc + 30);
    const viTriTep = u32(viTriMuc + 42);
    if (u32(viTriMuc + 24) > GIOI_HAN.dungLuongGiaiNenToiDa) throw quaLon();
    coZip64(viTriMuc + 46 + daiTen, daiThem);
    viTriMuc += 46 + daiTen + daiThem + u16(viTriMuc + 32);

    if (viTriTep + 30 > duLieu.length) throw hong();
    // SheetJS cấp bộ nhớ trước theo kích thước khai báo ở header từng tệp: khai lớn là chặn luôn.
    if (u32(viTriTep + 22) > GIOI_HAN.dungLuongGiaiNenToiDa) throw quaLon();
    coZip64(viTriTep + 30 + u16(viTriTep + 26), u16(viTriTep + 28));
    if (u16(viTriTep + 8) !== 8) continue; // không nén: không phình ra được, SheetJS tự báo kiểu lạ
    const batDau = viTriTep + 30 + u16(viTriTep + 26) + u16(viTriTep + 28);
    const ketThuc = batDau + nenKhai;
    if (ketThuc > duLieu.length) throw hong();
    vungNen.push([batDau, ketThuc]);
    tong += demGiaiNen(duLieu.subarray(batDau, ketThuc), GIOI_HAN.dungLuongGiaiNenToiDa - tong, hong);
    if (tong > GIOI_HAN.dungLuongGiaiNenToiDa) throw quaLon();
  }
  vungNen.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < vungNen.length; i++) if ((vungNen[i]?.[0] ?? 0) < (vungNen[i - 1]?.[1] ?? 0)) throw hong();
}


/**
 * Giải nén thử một luồng deflate, chỉ đếm byte; vượt `conLai` thì dừng. Luồng hỏng, hoặc không kết thúc trong
 * phần nén đã khai, thì báo file hỏng.
 */
function demGiaiNen(nen: Uint8Array, conLai: number, hong: () => LoiHuanLuyenMay): number {
  let dem = 0;
  let xong = false;
  const giaiNen = new Inflate((manh, cuoiLuong) => {
    dem += manh.length;
    if (cuoiLuong) xong = true;
  });
  try {
    for (let i = 0; i < nen.length && !xong && dem <= conLai; i += MANH) {
      giaiNen.push(nen.subarray(i, i + MANH), i + MANH >= nen.length);
    }
  } catch {
    throw hong();
  }
  // Không có test riêng: SheetJS cũng từ chối file như vậy. Giữ để chặn ngay ở đây, phòng SheetJS đọc luồng tới cuối.
  if (!xong && dem <= conLai) throw hong();
  return dem;
}

function chuanHoaO(tho: unknown, soDong: number, cot: number, loiBang: LoiBang): GiaTriO {
  let giaTri: GiaTriO;
  if (tho === null || tho === undefined) giaTri = null;
  else if (typeof tho === 'number') giaTri = Number.isFinite(tho) ? tho : null;
  else if (tho instanceof Date) giaTri = Number.isNaN(tho.getTime()) ? null : ngayTheoGioMay(tho);
  else if (typeof tho === 'boolean') giaTri = tho ? 'TRUE' : 'FALSE';
  else if (typeof tho === 'string') giaTri = tho.normalize('NFC').trim() || null;
  else giaTri = null;
  if (typeof giaTri === 'string' && giaTri.length > GIOI_HAN.doDaiOToiDa) {
    throw loiBang(`Ô ${tenO(cot, soDong)} quá dài (tối đa ${GIOI_HAN.doDaiOToiDa} ký tự).`, { dong: soDong });
  }
  return giaTri;
}

/** Ngày theo giờ máy "YYYY-MM-DD"; có giờ thì thêm " HH:mm"; ô chỉ có giờ (ngày gốc 1899 của Excel) thì "HH:mm". */
function ngayTheoGioMay(ngay: Date): string {
  const hai = (so: number) => String(so).padStart(2, '0');
  const gio = `${hai(ngay.getHours())}:${hai(ngay.getMinutes())}${ngay.getSeconds() === 0 ? '' : `:${hai(ngay.getSeconds())}`}`;
  if (ngay.getFullYear() < 1900) return gio;
  const ngayThang = `${ngay.getFullYear()}-${hai(ngay.getMonth() + 1)}-${hai(ngay.getDate())}`;
  return gio === '00:00' ? ngayThang : `${ngayThang} ${gio}`;
}

/**
 * Dòng có chữ đầu tiên là tiêu đề. Bỏ dòng trống nhưng giữ số dòng trong file. Cột không tên và
 * trống hẳn (ở bất kỳ đâu) thì bỏ; cột có dữ liệu mà không tên, tên trùng, tên quá dài thì báo.
 */
function chuanHoa(oTho: readonly (readonly unknown[])[], dongDau: number, cotDau: number, loiBang: LoiBang): Bang {
  const cacDong: { so: number; o: GiaTriO[] }[] = [];
  oTho.forEach((dongTho, i) => {
    const so = dongDau + i;
    const o = dongTho.map((tho, cot) => chuanHoaO(tho, so, cotDau + cot, loiBang));
    if (o.some((g) => g !== null)) cacDong.push({ so, o });
  });
  const [tieuDe, ...duLieu] = cacDong;
  if (tieuDe === undefined) throw loiBang(TRANG_DAU_TRONG);

  let soCot = 0;
  for (const { o } of cacDong) {
    for (let cot = o.length - 1; cot >= soCot; cot--) {
      if (o[cot] !== null) {
        soCot = cot + 1;
        break;
      }
    }
  }
  const tenCot: string[] = [];
  const giuCot: number[] = [];
  for (let cot = 0; cot < soCot; cot++) {
    const tho = tieuDe.o[cot] ?? null;
    const ten = tho === null ? '' : String(tho).replace(/^\uFEFF/, '').trim();
    const o = tenO(cotDau + cot, tieuDe.so);
    if (ten === '') {
      if (duLieu.some(({ o: dong }) => (dong[cot] ?? null) !== null)) {
        throw loiBang(`Cột ở ô ${o} có số liệu nhưng chưa có tên. Hãy đặt tên cho cột.`, { dong: tieuDe.so });
      }
      continue; // cột trống hẳn: bỏ
    }
    if (ten.length > GIOI_HAN.doDaiTenCotToiDa) {
      throw loiBang(`Tên cột ở ô ${o} quá dài (tối đa ${GIOI_HAN.doDaiTenCotToiDa} ký tự).`, { dong: tieuDe.so });
    }
    if (tenCot.includes(ten)) throw loiBang(`Có hai cột cùng tên "${ten}". Hãy đổi tên một cột.`, { cot: ten });
    tenCot.push(ten);
    giuCot.push(cot);
  }
  if (giuCot.length > GIOI_HAN.soCotToiDa) throw loiBang(`Bảng có quá nhiều cột (tối đa ${GIOI_HAN.soCotToiDa}).`);

  if (duLieu.length === 0) throw loiBang('Bảng mới có tiêu đề, chưa có dòng số liệu nào.');
  if (duLieu.length > GIOI_HAN.soDongToiDa) throw loiBang(`Bảng có quá nhiều dòng (tối đa ${GIOI_HAN.soDongToiDa}).`);
  return {
    tenCot,
    dong: duLieu.map(({ o }) => giuCot.map((cot) => o[cot] ?? null)),
    soDongTrongFile: duLieu.map(({ so }) => so),
    cotTrongFile: giuCot.map((cot) => cotDau + cot),
  };
}
