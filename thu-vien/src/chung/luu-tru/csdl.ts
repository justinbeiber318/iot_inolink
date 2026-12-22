/**
 * Lớp IndexedDB mỏng (P30): mở, xóa cơ sở dữ liệu, đọc ghi theo khóa, gom nhiều thao tác vào một
 * giao dịch. Mỗi vùng (BR-S05) là một cơ sở dữ liệu riêng để Kết thúc chỉ cần xóa cả cơ sở dữ liệu.
 */

export const KHO_DU_LIEU = 'du-lieu';
export const KHO_THONG_TIN = 'thong-tin';

const thanhLoi = (loi: DOMException | null, moTa: string): Error => loi ?? new Error(moTa);

export function moCsdl(idb: IDBFactory, ten: string): Promise<IDBDatabase> {
  return new Promise((xong, hong) => {
    const yeuCau = idb.open(ten, 1);
    yeuCau.onupgradeneeded = () => {
      const csdl = yeuCau.result;
      for (const kho of [KHO_DU_LIEU, KHO_THONG_TIN]) {
        if (!csdl.objectStoreNames.contains(kho)) csdl.createObjectStore(kho);
      }
    };
    yeuCau.onsuccess = () => xong(yeuCau.result);
    yeuCau.onerror = () => hong(thanhLoi(yeuCau.error, 'Không mở được IndexedDB'));
  });
}

/** Xóa cả cơ sở dữ liệu. Kết nối ở tab khác nhận versionchange và tự đóng, nên việc xóa không bị kẹt. */
export function xoaCsdl(idb: IDBFactory, ten: string): Promise<void> {
  return new Promise((xong, hong) => {
    const yeuCau = idb.deleteDatabase(ten);
    yeuCau.onsuccess = () => xong();
    yeuCau.onerror = () => hong(thanhLoi(yeuCau.error, 'Không xóa được IndexedDB'));
  });
}

export function doc(csdl: IDBDatabase, kho: string, khoa: string): Promise<unknown> {
  return new Promise((xong, hong) => {
    const yeuCau = csdl.transaction(kho, 'readonly').objectStore(kho).get(khoa);
    yeuCau.onsuccess = () => xong(yeuCau.result);
    yeuCau.onerror = () => hong(thanhLoi(yeuCau.error, 'Không đọc được IndexedDB'));
  });
}

export function cacKhoa(csdl: IDBDatabase, kho: string): Promise<string[]> {
  return new Promise((xong, hong) => {
    const yeuCau = csdl.transaction(kho, 'readonly').objectStore(kho).getAllKeys();
    yeuCau.onsuccess = () => xong(yeuCau.result.map(String));
    yeuCau.onerror = () => hong(thanhLoi(yeuCau.error, 'Không đọc được IndexedDB'));
  });
}

export type ThaoTac =
  | { readonly loai: 'ghi'; readonly kho: string; readonly khoa: string; readonly giaTri: unknown }
  | { readonly loai: 'xoa'; readonly kho: string; readonly khoa: string }
  | { readonly loai: 'xoa-het'; readonly kho: string };

/** Chạy mọi thao tác trong một giao dịch: hoặc tất cả được ghi, hoặc không gì cả. */
export function giaoDich(csdl: IDBDatabase, thaoTac: readonly ThaoTac[]): Promise<void> {
  return new Promise((xong, hong) => {
    const gd = csdl.transaction([KHO_DU_LIEU, KHO_THONG_TIN], 'readwrite');
    gd.oncomplete = () => xong();
    gd.onerror = () => hong(thanhLoi(gd.error, 'Không ghi được IndexedDB'));
    gd.onabort = () => hong(thanhLoi(gd.error, 'Giao dịch IndexedDB bị hủy'));
    try {
      chayThaoTac(gd, thaoTac);
    } catch (loi) {
      gd.onabort = () => hong(loi instanceof Error ? loi : new Error('Không ghi được IndexedDB'));
      gd.abort();
    }
  });
}

/** Một lệnh put ném lỗi ngay (ví dụ giá trị không sao chép được) thì người gọi hủy cả giao dịch. */
function chayThaoTac(gd: IDBTransaction, thaoTac: readonly ThaoTac[]): void {
  for (const t of thaoTac) {
    const kho = gd.objectStore(t.kho);
    if (t.loai === 'ghi') kho.put(t.giaTri, t.khoa);
    else if (t.loai === 'xoa') kho.delete(t.khoa);
    else kho.clear();
  }
}

/** Đọc thông tin bài cùng một mục dữ liệu (hoặc danh sách khóa) trong một giao dịch readonly. */
export function docKem(
  csdl: IDBDatabase,
  khoaThongTin: string,
  khoa: string | null,
): Promise<{ readonly thongTin: unknown; readonly giaTri: unknown; readonly cacKhoa: string[] }> {
  return new Promise((xong, hong) => {
    const gd = csdl.transaction([KHO_DU_LIEU, KHO_THONG_TIN], 'readonly');
    const yeuCauTT = gd.objectStore(KHO_THONG_TIN).get(khoaThongTin);
    const kho = gd.objectStore(KHO_DU_LIEU);
    const yeuCau = khoa === null ? kho.getAllKeys() : kho.get(khoa);
    gd.oncomplete = () =>
      xong({
        thongTin: yeuCauTT.result,
        giaTri: khoa === null ? undefined : yeuCau.result,
        cacKhoa: khoa === null ? (yeuCau.result as IDBValidKey[]).map(String) : [],
      });
    gd.onerror = () => hong(thanhLoi(gd.error, 'Không đọc được IndexedDB'));
    gd.onabort = () => hong(thanhLoi(gd.error, 'Không đọc được IndexedDB'));
  });
}

/**
 * Đọc một mục ở kho thông tin, tính bản mới, rồi ghi bản mới cùng các thao tác dữ liệu, tất cả trong
 * một giao dịch readwrite. Hai tab cùng làm thì giao dịch chạy lần lượt, không ghi đè nhau bằng bản cũ.
 * `tinh` trả null thì không ghi gì. `tinh` ném lỗi thì hủy giao dịch và trả lại lỗi đó.
 */
export function docRoiGhi<T>(
  csdl: IDBDatabase,
  khoa: string,
  tinh: (cu: unknown) => { readonly moi: T; readonly thaoTac: readonly ThaoTac[] } | null,
): Promise<T | null> {
  return new Promise((xong, hong) => {
    const gd = csdl.transaction([KHO_DU_LIEU, KHO_THONG_TIN], 'readwrite');
    let ket: T | null = null;
    let loiTinh: unknown;
    gd.oncomplete = () => xong(ket);
    gd.onerror = () => hong(thanhLoi(gd.error, 'Không ghi được IndexedDB'));
    gd.onabort = () => hong(loiTinh instanceof Error ? loiTinh : thanhLoi(gd.error, 'Giao dịch IndexedDB bị hủy'));
    const yeuCau = gd.objectStore(KHO_THONG_TIN).get(khoa);
    yeuCau.onsuccess = () => {
      let buoc: ReturnType<typeof tinh>;
      try {
        buoc = tinh(yeuCau.result);
      } catch (e) {
        loiTinh = e;
        gd.abort();
        return;
      }
      if (buoc === null) return;
      try {
        chayThaoTac(gd, buoc.thaoTac);
        gd.objectStore(KHO_THONG_TIN).put(buoc.moi, khoa);
      } catch (e) {
        loiTinh = e;
        gd.abort();
        return;
      }
      ket = buoc.moi;
    };
  });
}
