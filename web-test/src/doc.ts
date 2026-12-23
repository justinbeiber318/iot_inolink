/**
 * Trang Đọc của trang test (việc 2C.2, 2C.4, 2C.5): thêm lớp và câu bằng tay, hoặc nhập câu từ file
 * Excel/CSV, kiểm tra dữ liệu, huấn luyện qua phiên (có Dừng, giữ mô hình cũ), đọc thử câu mới,
 * xuất và nhập file .hlm. Chỉ gọi hàm của thư viện; chữ của học sinh hiện bằng textContent.
 */
import {
  docBang,
  docFileHlm,
  LoiHuanLuyenMay,
  moduleDoc,
  taoFileHlm,
  taoHatGiong,
  taoPhienHuanLuyen,
  goiYCotCauLop,
  kiemTraDuLieuDoc,
  nhapTuBang,
  themCau,
  themLop,
  xoaLop,
  type Bang,
  type DuLieuDoc,
  type MoHinhDoc,
} from '@huan-luyen-may/thu-vien';
import { docTep, khiBam, lay, tao, taiVe } from './giao-dien.js';

let duLieu: DuLieuDoc = [];
let bang: Bang | undefined;
const hatGiong = taoHatGiong();
/** Tăng mỗi lần Kết thúc hay Xóa hết: việc chờ lâu (nhập file) về sau đó thì bỏ kết quả. */
let lanXoa = 0;
// NFR-04, luồng 3c: phiên lo Dừng, chỉ thay mô hình khi học xong, giải phóng mô hình cũ.
const phienDoc = taoPhienHuanLuyen(moduleDoc);
const canMoHinh = (): MoHinhDoc => {
  const m = phienDoc.moHinh();
  if (m === undefined) throw new LoiHuanLuyenMay({ ma: 'UC-V4', thongBao: 'Chưa có mô hình: hãy huấn luyện hoặc nhập file.' });
  return m;
};
const tomTat = (m: MoHinhDoc) => ({ backend: m.backend, doChinhXac: m.doChinhXac, soMucTuDien: m.tuDien.muc.length, tenLop: m.tenLop });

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

/** Dừng huấn luyện, giải phóng mô hình, xóa câu mẫu của trang Đọc. Kết thúc bài cũng gọi hàm này. */
export function xoaHetDoc(): Promise<void> {
  lanXoa++;
  const cho = phienDoc.dong();
  duLieu = [];
  bang = undefined;
  veLop();
  return cho;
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
  khiBam('doc-huan-luyen', kq, async () => {
    const tienDo = lay('doc-tien-do');
    const moi = await phienDoc.huanLuyen({ duLieu, hatGiong }, (t) => {
      tienDo.textContent = `${t.moTa}, mất mát ${(t.soLieu?.['matMat'] ?? 0).toFixed(3)}`;
    });
    return tomTat(moi);
  });
  khiBam('doc-dung', kq, () => {
    phienDoc.dung();
    return Promise.resolve('Đã bấm Dừng: máy giữ mô hình lần trước.');
  });
  khiBam('doc-doc-thu', kq, () => moduleDoc.duDoan(canMoHinh(), lay<HTMLInputElement>('doc-cau-moi').value));
  khiBam('doc-xuat', kq, async () => {
    const file = await taoFileHlm({ chucNang: 'doc', goi: await moduleDoc.dongGoiMoHinh(canMoHinh()) });
    const url = taiVe(file, 'doc.hlm');
    setTimeout(() => URL.revokeObjectURL(url), 0);
    return { kichThuoc: file.length };
  });
  khiBam('doc-nhap-hlm', kq, async () => {
    const truoc = lanXoa;
    const { duLieu: tep } = await docTep(lay<HTMLInputElement>('doc-tep-hlm'));
    const moi = await moduleDoc.moGoiMoHinh((await docFileHlm(tep, { chucNang: 'doc' })).goi);
    if (lanXoa !== truoc) {
      // Đã Kết thúc trong lúc mở file: không để mô hình sống lại.
      moduleDoc.giaiPhong(moi);
      return 'Đã Kết thúc trong lúc mở file, bỏ mô hình vừa mở';
    }
    phienDoc.datMoHinh(moi);
    return { daNhap: true, ...tomTat(moi) };
  });
  khiBam('doc-xoa-het', kq, async () => {
    await xoaHetDoc();
    return 'Đã xóa dữ liệu và mô hình Đọc trên trang';
  });
}
