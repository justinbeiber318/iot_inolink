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

/** JSON dễ đọc: mảng byte chỉ ghi độ dài. */
export function json(giaTri: unknown): string {
  return JSON.stringify(giaTri, (_khoa, v: unknown) => (v instanceof Uint8Array ? `Uint8Array(${v.length} byte)` : v), 2);
}

function chiTiet(giaTri: unknown): HTMLElement {
  const d = tao('details');
  d.append(tao('summary', 'Xem chi tiết'), tao('pre', json(giaTri)));
  return d;
}

interface LoiCoMa {
  readonly ma: string;
  readonly thongBao: string;
}
const laDanhSachLoi = (v: unknown): v is { hopLe: false; loi: LoiCoMa[] } =>
  typeof v === 'object' && v !== null && 'hopLe' in v && v.hopLe === false && 'loi' in v && Array.isArray(v.loi);

/**
 * Hiện kết quả thành hộp: xanh khi xong, đỏ khi kết quả kiểm tra có lỗi. Có `tieuDe` thì dùng làm
 * dòng đầu; luôn kèm chi tiết JSON để xem dữ liệu ra.
 */
export function ghiKetQua(o: HTMLElement, giaTri: unknown, tieuDe = 'Xong'): void {
  const hop = tao('div', undefined, { class: 'hop-bao thanh-cong' });
  if (laDanhSachLoi(giaTri)) {
    hop.className = 'hop-bao loi';
    hop.append(tao('div', `Dữ liệu chưa hợp lệ (${giaTri.loi.length} lỗi)`, { class: 'tieu-de' }));
    const ds = tao('ul');
    for (const l of giaTri.loi) ds.append(tao('li', `${l.ma}: ${l.thongBao}`));
    hop.append(ds);
  } else {
    hop.append(tao('div', typeof giaTri === 'string' ? giaTri : tieuDe, { class: 'tieu-de' }));
  }
  if (typeof giaTri !== 'string') hop.append(chiTiet(giaTri));
  o.replaceChildren(hop);
}

export function ghiLoi(o: HTMLElement, loi: unknown): void {
  const hop = tao('div', undefined, { class: 'hop-bao loi' });
  if (loi instanceof LoiHuanLuyenMay) {
    hop.append(tao('div', `Lỗi ${loi.ma}`, { class: 'tieu-de' }), tao('div', loi.thongBao));
    hop.append(chiTiet({ viTri: loi.viTri, baoCaoGuiDi: baoCaoLoi(loi) }));
  } else {
    hop.append(tao('div', 'Lỗi', { class: 'tieu-de' }), tao('div', String(loi)));
    hop.append(chiTiet({ baoCaoGuiDi: baoCaoLoi(loi) }));
  }
  o.replaceChildren(hop);
}

/** Gắn việc cho nút; lỗi của việc hiện ở ô kết quả, không làm trang dừng. */
export function khiBam(id: string, ketQua: HTMLElement, viec: () => Promise<unknown>): void {
  lay(id).addEventListener('click', () => chay(ketQua, viec));
}

/** Chạy một việc và hiện kết quả hay lỗi ở ô kết quả; dùng cho nút hay ô chọn file tạo lúc chạy. */
export function chay(ketQua: HTMLElement, viec: () => Promise<unknown>): void {
  // Promise.resolve().then(viec): bắt cả lỗi viec ném đồng bộ lẫn lỗi lúc hiện kết quả.
  Promise.resolve()
    .then(viec)
    .then((giaTri) => {
      if (giaTri !== undefined) ghiKetQua(ketQua, giaTri);
    })
    .catch((loi: unknown) => ghiLoi(ketQua, loi));
}

/** Nhãn tròn nhỏ: xám, xanh, đỏ hoặc vàng. */
export function nhan(chu: string, mau: '' | 'xanh' | 'do' | 'vang' = ''): HTMLElement {
  return tao('span', chu, { class: `nhan ${mau}`.trim() });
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
