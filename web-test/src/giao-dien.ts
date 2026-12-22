/** Vài hàm dựng giao diện cho trang test. Chữ luôn đi qua textContent (I4), không bao giờ thành HTML. */
import { baoCaoLoi, LoiHuanLuyenMay } from '@huan-luyen-may/thu-vien';

export function lay<T extends HTMLElement>(id: string): T {
  const o = document.getElementById(id);
  if (o === null) throw new Error(`Thiếu phần tử #${id}`);
  return o as T;
}

export function tao<K extends keyof HTMLElementTagNameMap>(
  the: K,
  chu?: string,
  thuocTinh: Readonly<Record<string, string>> = {},
): HTMLElementTagNameMap[K] {
  const o = document.createElement(the);
  if (chu !== undefined) o.textContent = chu;
  for (const [ten, giaTri] of Object.entries(thuocTinh)) o.setAttribute(ten, giaTri);
  return o;
}

/** JSON dễ đọc: mảng byte chỉ ghi độ dài, Date ghi dạng ISO. */
export function json(giaTri: unknown): string {
  return JSON.stringify(
    giaTri,
    (_khoa, v: unknown) => (v instanceof Uint8Array ? `Uint8Array(${v.length} byte)` : v),
    2,
  );
}

/** Ghi kết quả vào một ô <pre>. Lỗi của thư viện hiện mã, câu báo, vị trí và bản báo cáo gửi đi. */
export function ghiKetQua(o: HTMLElement, giaTri: unknown): void {
  o.classList.remove('loi');
  o.textContent = typeof giaTri === 'string' ? giaTri : json(giaTri);
}

export function ghiLoi(o: HTMLElement, loi: unknown): void {
  o.classList.add('loi');
  if (loi instanceof LoiHuanLuyenMay) {
    o.textContent = json({ ma: loi.ma, thongBao: loi.thongBao, viTri: loi.viTri, baoCaoGuiDi: baoCaoLoi(loi) });
  } else {
    o.textContent = json({ loiLa: String(loi), baoCaoGuiDi: baoCaoLoi(loi) });
  }
}

/** Gắn việc cho nút; lỗi của việc hiện ở ô kết quả, không làm trang dừng. */
export function khiBam(id: string, ketQua: HTMLElement, viec: () => Promise<unknown>): void {
  lay(id).addEventListener('click', () => {
    // Promise.resolve().then(viec): bắt cả lỗi viec ném đồng bộ lẫn lỗi lúc hiện kết quả.
    Promise.resolve()
      .then(viec)
      .then((giaTri) => {
        if (giaTri !== undefined) ghiKetQua(ketQua, giaTri);
      })
      .catch((loi: unknown) => ghiLoi(ketQua, loi));
  });
}

export async function docTep(o: HTMLInputElement): Promise<{ ten: string; duLieu: Uint8Array }> {
  const tep = o.files?.[0];
  if (tep === undefined) throw new Error('Chưa chọn file.');
  return { ten: tep.name, duLieu: new Uint8Array(await tep.arrayBuffer()) };
}

/** Tải một file về máy; trả object URL để người gọi ghi nhớ và thu hồi khi Kết thúc. */
export function taiVe(duLieu: Uint8Array, ten: string): string {
  const url = URL.createObjectURL(new Blob([duLieu as Uint8Array<ArrayBuffer>], { type: 'application/zip' }));
  const a = tao('a', undefined, { href: url, download: ten });
  a.click();
  return url;
}
