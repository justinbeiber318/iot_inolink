/**
 * Trang Đọc của trang test (việc 2C.2): thêm lớp và câu bằng tay, hoặc nhập câu từ file
 * Excel/CSV, rồi kiểm tra dữ liệu. Chỉ gọi hàm của thư viện; chữ của học sinh hiện bằng textContent.
 */
import {
  docBang,
  goiYCotCauLop,
  kiemTraDuLieuDoc,
  nhapTuBang,
  themCau,
  themLop,
  xoaLop,
  type Bang,
  type DuLieuDoc,
} from '@huan-luyen-may/thu-vien';
import { docTep, khiBam, lay, tao } from './giao-dien.js';

let duLieu: DuLieuDoc = [];
let bang: Bang | undefined;

function veLop(): void {
  const khung = lay('doc-ds-lop');
  khung.replaceChildren();
  if (duLieu.length === 0) {
    khung.append(tao('span', 'Chưa có lớp.', { class: 'ghi-chu' }));
    return;
  }
  duLieu.forEach((lop, i) => {
    const the = tao('div', undefined, { class: 'the' });
    const xoa = tao('button', 'Xóa lớp');
    xoa.addEventListener('click', () => {
      duLieu = xoaLop(duLieu, i);
      veLop();
    });
    the.append(tao('strong', `${lop.ten} (${lop.cau.length} câu) `), xoa);
    const ds = tao('ol');
    for (const c of lop.cau) ds.append(tao('li', c));
    the.append(ds);
    khung.append(the);
  });
}

function veChonCot(b: Bang): void {
  const goiY = goiYCotCauLop(b);
  for (const [id, chon] of [
    ['doc-cot-cau', goiY.cotCau],
    ['doc-cot-lop', goiY.cotLop],
  ] as const) {
    const o = lay<HTMLSelectElement>(id);
    o.replaceChildren(...b.tenCot.map((t) => tao('option', t, { value: t })));
    o.value = chon;
  }
}

export function khoiTaoDoc(): void {
  const kq = lay('kq-doc');
  veLop();

  khiBam('doc-them-lop', kq, () => {
    duLieu = themLop(duLieu, lay<HTMLInputElement>('doc-ten-lop').value);
    veLop();
    return Promise.resolve({ soLop: duLieu.length });
  });
  khiBam('doc-them-cau', kq, () => {
    const ten = lay<HTMLInputElement>('doc-lop-cua-cau').value.trim().normalize('NFC').toLowerCase();
    const i = duLieu.findIndex((l) => l.ten.normalize('NFC').toLowerCase() === ten);
    duLieu = themCau(duLieu, i, lay<HTMLInputElement>('doc-cau').value);
    veLop();
    return Promise.resolve({ lop: duLieu[i]?.ten, soCau: duLieu[i]?.cau.length });
  });
  khiBam('doc-doc-tep', kq, async () => {
    const { ten, duLieu: tep } = await docTep(lay<HTMLInputElement>('doc-tep'));
    bang = await docBang(tep, ten, 'UC-V2');
    veChonCot(bang);
    return { tenCot: bang.tenCot, soDong: bang.dong.length };
  });
  khiBam('doc-nhap', kq, () => {
    if (bang === undefined) throw new Error('Chưa đọc file.');
    const ketQua = nhapTuBang(duLieu, bang, {
      cotCau: lay<HTMLSelectElement>('doc-cot-cau').value,
      cotLop: lay<HTMLSelectElement>('doc-cot-lop').value,
    });
    duLieu = ketQua.duLieu;
    veLop();
    return Promise.resolve(ketQua.loi.length === 0 ? { soLop: duLieu.length } : { hopLe: false, loi: ketQua.loi });
  });
  khiBam('doc-kiem-tra', kq, () => {
    const loi = kiemTraDuLieuDoc(duLieu);
    return Promise.resolve(loi.length === 0 ? { hopLe: true } : { hopLe: false, loi });
  });
  khiBam('doc-xoa-het', kq, () => {
    duLieu = [];
    bang = undefined;
    veLop();
    return Promise.resolve('Đã xóa dữ liệu Đọc trên trang');
  });
}
