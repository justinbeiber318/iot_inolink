/**
 * Lưu bài đang làm trên máy học sinh trong một buổi học (NFR-06, BA 10.6). Mỗi vùng (tài khoản,
 * hoặc vùng "khach" dùng chung) là một cơ sở dữ liệu riêng (BR-S05). Bài cũ còn lại thì chỉ báo
 * có, không trả nội dung cho tới khi chọn Tiếp tục hoặc Bắt đầu mới; vùng khách quá 4 giờ kể từ lần
 * ghi hay Tiếp tục gần nhất thì tự xóa khi mở lại (P7, BR-S05). Mọi thay đổi đưa bài về "chưa lưu"; xuất file thì đánh dấu đã xuất mô hình,
 * có kèm mẫu thì đã xuất cả mẫu (BR-S01, P6). Kết thúc xóa sạch (BR-S03, quy tắc 6).
 */
import { z } from 'zod';
import { CAU_HINH } from '../cau-hinh.js';
import { CAC_CHUC_NANG, type IdChucNang } from '../khuon-module.js';
import { LoiHuanLuyenMay } from '../loi.js';
import { doc, docKem, docRoiGhi, giaoDich, KHO_DU_LIEU, KHO_THONG_TIN, moCsdl, xoaCsdl, type ThaoTac } from './csdl.js';

const TIEN_TO_CSDL = 'huan-luyen-may';
const VUNG_KHACH = 'khach';
const DANG_TEN_VUNG = /^[A-Za-z0-9_-]{1,64}$/;
const KHOA_THONG_TIN = 'bai';
const GIO = 60 * 60 * 1000;

const schemaThongTin = z.strictObject({
  /** Mã của lần Bắt đầu mới. Tab khác Bắt đầu mới thì mã đổi, tab này không ghi trộn vào bài mới. */
  maBai: z.string().min(1).max(64),
  chucNang: z.enum(CAC_CHUC_NANG),
  taoLuc: z.number(),
  suDungLuc: z.number(),
  daXuatMoHinh: z.boolean(),
  daXuatCaMau: z.boolean(),
  /** Tăng mỗi lần bài thay đổi, để biết bài có đổi trong lúc đang xuất không (BR-S01). */
  banSua: z.number().int().min(0),
});
type ThongTinBai = z.infer<typeof schemaThongTin>;

/** P6: hai trạng thái tách riêng để giao diện cảnh báo khi đã xuất mô hình mà chưa xuất mẫu. */
export interface TrangThaiXuat {
  readonly daXuatMoHinh: boolean;
  readonly daXuatCaMau: boolean;
}

/**
 * Lúc bấm Kết thúc: `chua-luu` là hộp thoại BR-S02 (Xuất file / Thoát không lưu / Quay lại);
 * `chua-xuat-mau` là đã xuất mô hình nhưng mẫu chưa được lưu (P6): không chặn thoát (BA 10.6),
 * giao diện nhắc như BR-S04 "Muốn học tiếp buổi sau, hãy chọn Kèm dữ liệu mẫu".
 */
export type CanhBaoKetThuc = 'khong' | 'chua-luu' | 'chua-xuat-mau';

export type TinhTrangKho =
  | { readonly loai: 'trong' }
  /** P7: chỉ báo có bài và lúc dùng gần nhất, không có nội dung. */
  | { readonly loai: 'co-bai-cu'; readonly chucNang: IdChucNang; readonly suDungLuc: Date }
  | { readonly loai: 'dang-mo'; readonly chucNang: IdChucNang };

export interface TuyChonKho {
  /** Mặc định là `indexedDB` của trình duyệt; `null` là trình duyệt không cho lưu. */
  readonly idb?: IDBFactory | null;
  readonly bayGio?: () => number;
}

const loiKho = (ma: 'BR-S05' | 'NFR-06', thongBao: string) => new LoiHuanLuyenMay({ ma, thongBao });

const KHONG_LUU_DUOC =
  'Trình duyệt không cho lưu bài trên máy (có thể đang ở chế độ ẩn danh). Vẫn làm bài được, nhưng tải lại trang sẽ mất bài.';
const DA_KET_THUC = 'Bài đã được kết thúc. Thay đổi vừa rồi không được lưu.';
const BAT_DAU_LAI_NOI_KHAC =
  'Bài đã được bắt đầu lại ở cửa sổ khác. Hãy chọn Tiếp tục để làm cùng bài đó, hoặc Bắt đầu mới.';

/** Lỗi thô của IndexedDB thành lỗi có mã và câu tiếng Việt (quy tắc 3). */
function doiLoi(loi: unknown): LoiHuanLuyenMay {
  if (loi instanceof LoiHuanLuyenMay) return loi;
  const ten = typeof loi === 'object' && loi !== null && 'name' in loi ? String(loi.name) : '';
  if (ten === 'QuotaExceededError') {
    return loiKho('NFR-06', 'Máy hết chỗ lưu bài. Hãy xuất file để giữ bài, rồi xóa bớt mẫu.');
  }
  if (ten === 'InvalidStateError' || ten === 'TransactionInactiveError') {
    return loiKho('BR-S05', 'Kho lưu bài đã đóng. Hãy tải lại trang.');
  }
  return new LoiHuanLuyenMay({ ma: 'NOI-BO', thongBao: 'Không lưu được dữ liệu này trên máy.' });
}

export async function moKho(vung: string = VUNG_KHACH, tuyChon: TuyChonKho = {}): Promise<KhoBai> {
  if (!DANG_TEN_VUNG.test(vung)) throw loiKho('BR-S05', 'Tên vùng lưu bài không hợp lệ.');
  const idb = tuyChon.idb === undefined ? globalThis.indexedDB : tuyChon.idb;
  if (idb === null || idb === undefined) throw loiKho('NFR-06', KHONG_LUU_DUOC);
  const bayGio = tuyChon.bayGio ?? Date.now;
  const ten = `${TIEN_TO_CSDL}.${vung}`;

  let csdl = await moHoacBao(idb, ten);
  let tho: unknown;
  try {
    tho = await doc(csdl, KHO_THONG_TIN, KHOA_THONG_TIN);
  } catch (loi) {
    throw doiLoi(loi);
  }
  const docDuoc = schemaThongTin.safeParse(tho);
  let thongTin = docDuoc.data;
  // Thông tin bài hỏng (ví dụ bản cũ khác cấu trúc) thì xử lý như đã hết hạn: không để dữ liệu nằm lại mãi.
  const hong = tho !== undefined && !docDuoc.success;
  // BR-S05: chỉ vùng khách dùng chung mới tự xóa sau 4 giờ; vùng tài khoản giữ tới khi Kết thúc.
  const hetHan = CAU_HINH.luuTru.vungKhachHetHanGio * GIO;
  const quaHan = vung === VUNG_KHACH && thongTin !== undefined && bayGio() - thongTin.suDungLuc > hetHan;
  if (hong || quaHan) {
    csdl.close();
    await xoaCsdl(idb, ten);
    csdl = await moHoacBao(idb, ten);
    thongTin = undefined;
  }
  return new KhoBai(vung, idb, ten, csdl, thongTin, bayGio);
}

async function moHoacBao(idb: IDBFactory, ten: string): Promise<IDBDatabase> {
  try {
    const csdl = await moCsdl(idb, ten);
    // Tab khác bấm Kết thúc ngay lúc này thì đóng luôn để việc xóa không phải chờ (KhoBai gắn lại sau).
    csdl.onversionchange = () => csdl.close();
    return csdl;
  } catch {
    throw loiKho('NFR-06', KHONG_LUU_DUOC);
  }
}

export class KhoBai {
  #csdl: IDBDatabase | null = null;
  #thongTin: ThongTinBai | undefined;
  #dangMo = false;
  #ketThucNoiKhac = false;
  #daDong = false;
  /** Tăng mỗi khi Kết thúc hay bị xóa ở tab khác; việc bắt đầu ở thế hệ cũ không được ghi đè trạng thái. */
  #theHe = 0;
  readonly #objectUrl = new Set<string>();

  constructor(
    readonly vung: string,
    private readonly idb: IDBFactory,
    private readonly ten: string,
    csdl: IDBDatabase,
    thongTin: ThongTinBai | undefined,
    private readonly bayGio: () => number,
  ) {
    this.#ganCsdl(csdl);
    this.#thongTin = thongTin;
  }

  /** Tab khác bấm Kết thúc (xóa cơ sở dữ liệu) hay trình duyệt đóng kết nối: đóng và quên bài ở đây. */
  #ganCsdl(csdl: IDBDatabase): void {
    const xuLy = () => {
      csdl.close();
      if (this.#csdl !== csdl) return;
      this.#csdl = null;
      this.#thongTin = undefined;
      this.#dangMo = false;
      this.#ketThucNoiKhac = true;
      this.#theHe += 1;
    };
    csdl.onversionchange = xuLy;
    csdl.onclose = xuLy;
    this.#csdl = csdl;
  }

  /** Chạy một việc với cơ sở dữ liệu; lỗi thô thành lỗi có mã; xong mà đã sang thế hệ khác thì báo. */
  async #chay<T>(csdl: IDBDatabase, viec: (csdl: IDBDatabase) => Promise<T>): Promise<T> {
    const theHe = this.#theHe;
    let ket: T;
    try {
      ket = await viec(csdl);
    } catch (loi) {
      throw doiLoi(loi);
    }
    if (theHe !== this.#theHe || this.#csdl !== csdl) throw loiKho('BR-S05', DA_KET_THUC);
    return ket;
  }

  tinhTrang(): TinhTrangKho {
    const tt = this.#thongTin;
    if (tt === undefined) return { loai: 'trong' };
    if (!this.#dangMo) return { loai: 'co-bai-cu', chucNang: tt.chucNang, suDungLuc: new Date(tt.suDungLuc) };
    return { loai: 'dang-mo', chucNang: tt.chucNang };
  }

  async tiepTuc(): Promise<void> {
    const csdl = this.#csdl;
    if (csdl === null || this.#thongTin === undefined) throw loiKho('BR-S05', 'Không có bài cũ để làm tiếp.');
    const hetHan = CAU_HINH.luuTru.vungKhachHetHanGio * GIO;
    let quaHan = false;
    const moi = await this.#chay(csdl, (c) =>
      docRoiGhi(c, KHOA_THONG_TIN, (tho) => {
        const cu = schemaThongTin.safeParse(tho).data;
        if (cu === undefined) throw loiKho('BR-S05', 'Không có bài cũ để làm tiếp.');
        // BR-S05: hạn 4 giờ của vùng khách kiểm lại ở đây, không chỉ lúc mở kho (tab có thể để đó nhiều giờ).
        if (this.vung === VUNG_KHACH && this.bayGio() - cu.suDungLuc > hetHan) {
          quaHan = true;
          return { moi: cu, thaoTac: [] };
        }
        return { moi: { ...cu, suDungLuc: this.bayGio() }, thaoTac: [] };
      }),
    );
    if (quaHan) {
      await this.ketThuc();
      throw loiKho('BR-S05', 'Bài cũ đã quá hạn không dùng nên đã được xóa khỏi máy. Hãy bắt đầu bài mới.');
    }
    this.#thongTin = moi ?? undefined;
    this.#dangMo = moi !== null;
  }

  async batDauMoi(chucNang: IdChucNang): Promise<void> {
    if (this.#daDong) throw loiKho('BR-S05', 'Kho lưu bài đã đóng.');
    // Tab khác đã Kết thúc thì kết nối ở đây đã đóng: mở lại để bắt đầu bài mới được.
    if (this.#csdl === null) this.#ganCsdl(await moHoacBao(this.idb, this.ten));
    const csdl = this.#csdl;
    if (csdl === null) throw loiKho('BR-S05', 'Kho lưu bài đã đóng.');
    const bayGio = this.bayGio();
    const moi: ThongTinBai = {
      maBai: crypto.randomUUID(),
      chucNang,
      taoLuc: bayGio,
      suDungLuc: bayGio,
      daXuatMoHinh: false,
      daXuatCaMau: false,
      banSua: 0,
    };
    await this.#chay(csdl, (c) =>
      giaoDich(c, [
        { loai: 'xoa-het', kho: KHO_DU_LIEU },
        { loai: 'xoa-het', kho: KHO_THONG_TIN },
        { loai: 'ghi', kho: KHO_THONG_TIN, khoa: KHOA_THONG_TIN, giaTri: moi },
      ]),
    );
    this.#thongTin = moi;
    this.#dangMo = true;
    this.#ketThucNoiKhac = false;
  }

  async doc<T = unknown>(khoa: string): Promise<T | undefined> {
    return (await this.#docKem(khoa)).giaTri as T | undefined;
  }

  async cacKhoa(): Promise<string[]> {
    return (await this.#docKem(null)).cacKhoa;
  }

  /** Ghi một mục (mẫu, mô hình, bản nháp). Giá trị phải sao chép được theo kiểu structured clone. */
  async ghi(khoa: string, giaTri: unknown): Promise<void> {
    await this.#thayDoi({ loai: 'ghi', kho: KHO_DU_LIEU, khoa, giaTri });
  }

  async xoa(khoa: string): Promise<void> {
    await this.#thayDoi({ loai: 'xoa', kho: KHO_DU_LIEU, khoa });
  }

  /** Số bản sửa hiện tại. Giao diện giữ số này lúc bắt đầu xuất rồi đưa vào `danhDauDaXuat`. */
  banSua(): number {
    return this.#thongTin?.banSua ?? 0;
  }

  trangThaiXuat(): TrangThaiXuat {
    const tt = this.#thongTin;
    return { daXuatMoHinh: tt?.daXuatMoHinh ?? false, daXuatCaMau: tt?.daXuatCaMau ?? false };
  }

  /**
   * Gọi sau khi xuất file hoặc lưu lên tài khoản thành công (BR-S01, P6), với `banSua` đã giữ lúc bắt
   * đầu xuất. Bài đã đổi trong lúc xuất (ở tab này hay tab khác) thì không đánh dấu và trả false.
   */
  async danhDauDaXuat({ kemMau, banSua }: { readonly kemMau: boolean; readonly banSua: number }): Promise<boolean> {
    const moi = await this.#capNhat((cu) =>
      cu.banSua !== banSua
        ? null
        : {
            moi: {
              ...cu,
              suDungLuc: this.bayGio(),
              daXuatMoHinh: true,
              daXuatCaMau: kemMau || (cu.daXuatMoHinh && cu.daXuatCaMau),
            },
            thaoTac: [],
          },
    );
    return moi !== null;
  }

  /**
   * BR-S02, P6: giao diện hỏi gì khi học sinh bấm Kết thúc. Đồng bộ để dùng được trong beforeunload,
   * nên dựa trên trạng thái tab này biết; trước hộp thoại Kết thúc hãy dùng `kiemTraTruocKhiKetThuc`.
   */
  canhBaoKhiKetThuc(): CanhBaoKetThuc {
    const tt = this.#thongTin;
    if (tt === undefined) return 'khong';
    if (!tt.daXuatMoHinh) return 'chua-luu';
    return tt.daXuatCaMau ? 'khong' : 'chua-xuat-mau';
  }

  /** Như `canhBaoKhiKetThuc` nhưng đọc lại từ máy trước, để thấy cả thay đổi ở tab khác cùng vùng. */
  async kiemTraTruocKhiKetThuc(): Promise<CanhBaoKetThuc> {
    const csdl = this.#csdl;
    if (csdl !== null && this.#thongTin !== undefined) {
      const maBai = this.#thongTin.maBai;
      const tho = await this.#chay(csdl, (c) => doc(c, KHO_THONG_TIN, KHOA_THONG_TIN));
      const cu = schemaThongTin.safeParse(tho).data;
      if (cu === undefined) this.#thongTin = undefined;
      else if (cu.maBai === maBai) this.#thongTin = cu;
      else {
        this.#thongTin = cu;
        this.#dangMo = false;
      }
    }
    return this.canhBaoKhiKetThuc();
  }

  /** Object URL tạo cho bài này (ví dụ ảnh xem trước) được thu hồi khi Kết thúc. */
  ghiNhoObjectUrl(url: string): void {
    this.#objectUrl.add(url);
  }

  /** BR-S03: xóa toàn bộ dữ liệu của vùng này trên máy. Sau đó dùng tiếp được bằng Bắt đầu mới. */
  async ketThuc(): Promise<void> {
    for (const url of this.#objectUrl) URL.revokeObjectURL(url);
    this.#objectUrl.clear();
    this.#theHe += 1;
    const cu = this.#csdl;
    this.#csdl = null;
    this.#thongTin = undefined;
    this.#dangMo = false;
    cu?.close();
    try {
      await xoaCsdl(this.idb, this.ten);
    } catch {
      throw loiKho('NFR-06', 'Không xóa được bài trên máy. Hãy đóng các cửa sổ khác của trang rồi thử lại.');
    } finally {
      if (!this.#daDong && this.#csdl === null) this.#ganCsdl(await moHoacBao(this.idb, this.ten));
    }
    this.#ketThucNoiKhac = false;
  }

  /** Đóng kết nối (ví dụ khi rời trang). Không xóa gì. */
  dong(): void {
    this.#daDong = true;
    this.#theHe += 1;
    this.#csdl?.close();
    this.#csdl = null;
  }

  #canMo(): { csdl: IDBDatabase; thongTin: ThongTinBai } {
    const csdl = this.#csdl;
    const thongTin = this.#thongTin;
    if (!this.#dangMo || csdl === null || thongTin === undefined) throw loiKho('BR-S05', this.#lyDoKhongMo());
    return { csdl, thongTin };
  }

  #lyDoKhongMo(): string {
    if (this.#ketThucNoiKhac) return 'Bài đã được kết thúc ở cửa sổ khác. Hãy bắt đầu bài mới.';
    if (this.#csdl === null) return 'Kho lưu bài đã đóng.';
    return 'Hãy chọn Tiếp tục bài cũ hoặc Bắt đầu mới trước.';
  }

  /** Đọc kèm thông tin bài trong một giao dịch; bài đã được bắt đầu lại ở tab khác thì không trả dữ liệu. */
  async #docKem(khoa: string | null): Promise<{ giaTri: unknown; cacKhoa: string[] }> {
    const { csdl, thongTin } = this.#canMo();
    const ket = await this.#chay(csdl, (c) => docKem(c, KHOA_THONG_TIN, khoa));
    this.#kiemCungBai(schemaThongTin.safeParse(ket.thongTin).data, thongTin.maBai);
    return ket;
  }

  #kiemCungBai(cu: ThongTinBai | undefined, maBai: string): asserts cu is ThongTinBai {
    if (cu === undefined) {
      this.#thongTin = undefined;
      this.#dangMo = false;
      throw loiKho('BR-S05', DA_KET_THUC);
    }
    if (cu.maBai !== maBai) {
      this.#thongTin = cu;
      this.#dangMo = false;
      throw loiKho('BR-S05', BAT_DAU_LAI_NOI_KHAC);
    }
  }

  /** BR-S01: mọi thay đổi đưa bài về chưa lưu và tăng số bản sửa, tính trên bản đang có trong cơ sở dữ liệu. */
  async #thayDoi(thaoTac: ThaoTac): Promise<void> {
    await this.#capNhat((cu) => ({
      moi: { ...cu, suDungLuc: this.bayGio(), daXuatMoHinh: false, daXuatCaMau: false, banSua: cu.banSua + 1 },
      thaoTac: [thaoTac],
    }));
  }

  /**
   * Đọc thông tin bài trong cơ sở dữ liệu (không tin bản trong bộ nhớ, có thể cũ vì tab khác), kiểm
   * vẫn là bài này, tính, ghi; tất cả trong một giao dịch.
   */
  async #capNhat(
    tinh: (cu: ThongTinBai) => { moi: ThongTinBai; thaoTac: ThaoTac[] } | null,
  ): Promise<ThongTinBai | null> {
    const { csdl, thongTin } = this.#canMo();
    let cuNhat: ThongTinBai | undefined;
    let khacBai = false;
    try {
      const moi = await this.#chay(csdl, (c) =>
        docRoiGhi(c, KHOA_THONG_TIN, (tho) => {
          const cu = schemaThongTin.safeParse(tho).data;
          cuNhat = cu;
          if (cu === undefined || cu.maBai !== thongTin.maBai) {
            khacBai = true;
            throw loiKho('BR-S05', cu === undefined ? DA_KET_THUC : BAT_DAU_LAI_NOI_KHAC);
          }
          return tinh(cu);
        }),
      );
      this.#thongTin = moi ?? cuNhat;
      return moi;
    } catch (loi) {
      if (khacBai) {
        this.#thongTin = cuNhat;
        this.#dangMo = false;
      }
      throw loi;
    }
  }
}
