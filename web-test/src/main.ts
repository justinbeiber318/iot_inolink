/**
 * Trang test tạm (quy tắc 8): nút bấm gọi thẳng hàm của thư viện và hiện dữ liệu vào ra. Không đặt
 * logic nghiệp vụ ở đây. Chữ do học sinh hay file lạ đặt luôn hiện bằng textContent (I4).
 */
import {
  CAC_CHUC_NANG,
  cayDeVe,
  chayTungPhan,
  chiaNhom,
  chiaNhomAnh,
  chuanBiBangChiaNhom,
  chuanBiBangDuDoan,
  datTenNhom,
  dieuTietTienTrien,
  docBang,
  docFileHlm,
  goiYK,
  goiYKAnh,
  kiemTraCauHinhMay,
  LoiHuanLuyenMay,
  moduleChiaNhom,
  moduleDuDoan,
  moKho,
  nhanNhieuTepAnh,
  nhanTepAnh,
  phanTichCot,
  taoBang,
  taoFileHlm,
  taoHatGiong,
  taoKhachLuuBai,
  taoPhienHuanLuyen,
  TEN_CHUC_NANG,
  xepAnhMoi,
  xepMauMoi,
  type AnhCoTen,
  type Bang,
  type CayQuyetDinh,
  type DuLieuDuDoan,
  type GoiMoHinh,
  type IdChucNang,
  type KetQuaChiaNhom,
  type KhoBai,
  type MoHinhDuDoan,
} from '@huan-luyen-may/thu-vien';
import { docTep, ghiKetQua, khiBam, lay, nhan, tao, taiVe } from './giao-dien.js';
import { moduleGia, type MoHinhGia } from './module-gia.js';
import { khoiTaoDoc, xoaHetDoc } from './doc.js';
import { khoiTaoDoMay } from './do-may.js';
import { khoiTaoNghe, xoaHetNghe } from './nghe.js';
import { khoiTaoNhin, xoaHetNhin } from './nhin.js';
import { khoiTaoTuChoi } from './tu-choi.js';

// ---------- Menu: mỗi lần hiện một trang ----------
for (const nut of document.querySelectorAll<HTMLButtonElement>('#menu button[data-trang]')) {
  nut.addEventListener('click', () => {
    for (const khac of document.querySelectorAll('#menu button')) khac.classList.toggle('dang-chon', khac === nut);
    for (const trang of document.querySelectorAll('.trang')) trang.classList.toggle('an', trang.id !== nut.dataset.trang);
  });
}

const enc = new TextEncoder();

// ---------- Kiểm tra máy khi mở trang (NFR-05) ----------
// WASM lấy từ /tfjs-wasm/ của chính trang (quy tắc 7). Mở `/?backend=wasm` để thử như máy không GPU (NFR-01).
{
  const chiWasm = new URLSearchParams(location.search).get('backend') === 'wasm';
  const oCauHinh = lay('cau-hinh-may');
  kiemTraCauHinhMay({ duongDanWasm: '/tfjs-wasm/', ...(chiWasm ? { thuTu: ['wasm'] as const } : {}) })
    .then((kq) => {
      const loi = kq.loi.map((l) => l.thongBao).join(' ');
      oCauHinh.textContent = kq.duDieuKien ? `Máy chạy được, dùng ${kq.backend ?? '?'}` : `Máy chưa đủ điều kiện: ${loi}`;
    })
    .catch((loi: unknown) => {
      oCauHinh.textContent = `Không kiểm tra được máy: ${loi instanceof Error ? loi.message : String(loi)}`;
    });
}

// ---------- 1. Chọn chức năng ----------
const chonChucNang = lay<HTMLSelectElement>('chuc-nang');
for (const id of CAC_CHUC_NANG) chonChucNang.append(tao('option', `${TEN_CHUC_NANG[id]} (${id})`, { value: id }));
const chucNang = () => chonChucNang.value as IdChucNang;

// ---------- 2. Kho bài ----------
const kqKho = lay('kq-kho');
let kho: KhoBai | undefined;
const canKho = (): KhoBai => {
  if (kho === undefined) throw new LoiHuanLuyenMay({ ma: 'BR-S05', thongBao: 'Hãy bấm Mở kho trước.' });
  return kho;
};
const TEN_TINH_TRANG = { trong: 'Chưa có bài', 'co-bai-cu': 'Có bài cũ, chờ chọn', 'dang-mo': 'Đang mở bài' } as const;
const TEN_CANH_BAO = { khong: 'Đã lưu', 'chua-luu': 'Chưa lưu', 'chua-xuat-mau': 'Đã xuất, chưa kèm mẫu' } as const;

/** Nhãn trạng thái ở đầu trang Kho bài. */
function capNhatNhanKho(): void {
  const o = lay('nhan-kho');
  if (kho === undefined) {
    o.replaceChildren(nhan('Chưa mở kho'));
    return;
  }
  const tt = kho.tinhTrang();
  const cb = kho.canhBaoKhiKetThuc();
  o.replaceChildren(
    nhan(`Vùng: ${kho.vung}`),
    nhan(TEN_TINH_TRANG[tt.loai] + (tt.loai === 'trong' ? '' : ` · ${TEN_CHUC_NANG[tt.chucNang]}`), tt.loai === 'dang-mo' ? 'xanh' : tt.loai === 'co-bai-cu' ? 'vang' : ''),
    ...(tt.loai === 'trong' ? [] : [nhan(TEN_CANH_BAO[cb], cb === 'khong' ? 'xanh' : cb === 'chua-luu' ? 'do' : 'vang')]),
    nhan(`Bản sửa: ${kho.banSua()}`),
  );
}
capNhatNhanKho();

const trangThaiKho = (them: Record<string, unknown> = {}) => {
  const k = canKho();
  capNhatNhanKho();
  return { vung: k.vung, tinhTrang: k.tinhTrang(), trangThaiXuat: k.trangThaiXuat(), banSua: k.banSua(), canhBao: k.canhBaoKhiKetThuc(), ...them };
};

khiBam('mo-kho', kqKho, async () => {
  const moi = await moKho(lay<HTMLInputElement>('vung').value); // lỗi thì kho cũ giữ nguyên
  kho?.dong();
  kho = moi;
  return trangThaiKho();
});
khiBam('tiep-tuc', kqKho, async () => {
  await canKho().tiepTuc();
  return trangThaiKho();
});
khiBam('bat-dau-moi', kqKho, async () => {
  await canKho().batDauMoi(chucNang());
  return trangThaiKho();
});
khiBam('ghi', kqKho, async () => {
  await canKho().ghi(lay<HTMLInputElement>('khoa').value, JSON.parse(lay<HTMLInputElement>('gia-tri').value) as unknown);
  return trangThaiKho();
});
khiBam('doc', kqKho, async () => trangThaiKho({ giaTri: await canKho().doc(lay<HTMLInputElement>('khoa').value) }));
khiBam('xoa', kqKho, async () => {
  await canKho().xoa(lay<HTMLInputElement>('khoa').value);
  return trangThaiKho();
});
khiBam('cac-khoa', kqKho, async () => trangThaiKho({ cacKhoa: await canKho().cacKhoa() }));
khiBam('danh-dau-xuat', kqKho, async () => {
  const k = canKho();
  const daDanhDau = await k.danhDauDaXuat({ kemMau: lay<HTMLInputElement>('kem-mau-xuat').checked, banSua: k.banSua() });
  return trangThaiKho({ daDanhDau });
});
khiBam('kiem-tra-ket-thuc', kqKho, async () => trangThaiKho({ kiemTraTruocKhiKetThuc: await canKho().kiemTraTruocKhiKetThuc() }));
khiBam('ket-thuc', kqKho, async () => ({ ketThuc: await ketThucBai(), ...(kho === undefined ? {} : trangThaiKho()) }));
// BR-S02: tắt tab khi chưa lưu thì trình duyệt hỏi bằng câu mặc định.
window.addEventListener('beforeunload', (su) => {
  if (kho?.canhBaoKhiKetThuc() === 'chua-luu') {
    su.preventDefault();
    su.returnValue = ''; // Chrome trước bản 119 cần dòng này mới hiện cảnh báo
  }
});

// ---------- 3. Đọc bảng ----------
const kqBang = lay('kq-bang');
let bang: Bang | undefined;

function veBang(b: Bang, oLoi: ReadonlySet<string> = new Set()): void {
  const bangHtml = tao('table');
  const dauBang = tao('tr');
  dauBang.append(tao('th', 'Dòng'), ...b.tenCot.map((ten) => tao('th', ten)));
  bangHtml.append(dauBang);
  b.dong.forEach((dong, i) => {
    const soDong = b.soDongTrongFile[i] ?? 0;
    const tr = tao('tr');
    tr.append(tao('td', String(soDong), { class: 'so-dong' }));
    dong.forEach((o, cot) => {
      const td = tao('td', o === null ? '' : String(o));
      if (oLoi.has(`${soDong}|${b.tenCot[cot] ?? ''}`)) td.classList.add('o-loi');
      tr.append(td);
    });
    bangHtml.append(tr);
  });
  lay('bang').replaceChildren(bangHtml);
}

function veChonCot(b: Bang): void {
  const khung = lay('chon-cot');
  khung.replaceChildren();
  for (const cot of phanTichCot(b)) {
    const the = tao('label');
    const vao = tao('input', undefined, { type: 'checkbox', name: 'cot-vao', value: cot.ten });
    const doan = tao('input', undefined, { type: 'radio', name: 'cot-doan', value: cot.ten });
    const phu = `${cot.kieu === 'so' ? 'số' : 'chữ'}, ${cot.soGiaTri} giá trị${cot.lamDauVaoDuoc ? '' : ', không làm đầu vào được'}`;
    the.append(vao, doan, tao('strong', cot.ten), tao('span', phu, { class: 'phu' }));
    khung.append(the);
  }
}

khiBam('doc-bang', kqBang, async () => {
  const { ten, duLieu } = await docTep(lay<HTMLInputElement>('tep-bang'));
  bang = await docBang(duLieu, ten);
  veBang(bang);
  veChonCot(bang);
  return { tenCot: bang.tenCot, soDong: bang.dong.length, cotTrongFile: bang.cotTrongFile };
});
khiBam('tao-bang', kqBang, () => {
  // UC-D1 gõ tay: dòng đầu là tên cột, các ô cách nhau dấu chấm phẩy.
  const [dau = '', ...dong] = lay<HTMLTextAreaElement>('bang-go-tay').value.split('\n').filter((d) => d.trim() !== '');
  bang = taoBang(
    dau.split(';').map((s) => s.trim()),
    dong.map((d) => d.split(';').map((s) => (s.trim() === '' ? null : s.trim()))),
  );
  veBang(bang);
  veChonCot(bang);
  return Promise.resolve({ tenCot: bang.tenCot, soDong: bang.dong.length });
});
khiBam('kiem-tra-bang', kqBang, () => {
  if (bang === undefined) return Promise.reject(new Error('Hãy đọc bảng trước.'));
  const cotVao = [...document.querySelectorAll<HTMLInputElement>('input[name="cot-vao"]:checked')].map((o) => o.value);
  const cotDoan = document.querySelector<HTMLInputElement>('input[name="cot-doan"]:checked')?.value ?? '';
  const boDong = lay<HTMLInputElement>('bo-dong')
    .value.split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  const { ketQua, bang: duLieu } = chuanBiBangDuDoan(bang, { cotVao, cotDoan, boDong });
  chonDuDoan = duLieu === null ? undefined : { bang, chon: { cotVao, cotDoan, boDong } };
  veBang(bang, new Set(ketQua.loi.flatMap((l) => (l.viTri?.dong === undefined ? [] : [`${l.viTri.dong}|${l.viTri.cot ?? ''}`]))));
  return Promise.resolve(
    ketQua.hopLe
      ? { hopLe: true, cotVao: duLieu?.cotVao, lop: duLieu?.lop, soDong: duLieu?.x.length, haiDongDau: duLieu?.x.slice(0, 2) }
      : { hopLe: false, loi: ketQua.loi.map((l) => ({ ma: l.ma, thongBao: l.thongBao, viTri: l.viTri })) },
  );
});

let chonDuDoan: Pick<DuLieuDuDoan, 'bang' | 'chon'> | undefined;
// NFR-04: huấn luyện qua phiên, chia nhỏ việc xây cây (P39), bấm Dừng thì giữ cây cũ.
const phienDuDoan = taoPhienHuanLuyen(moduleDuDoan);
const thanhCay = lay('thanh-tien-do-cay');
const canCay = (): MoHinhDuDoan => {
  const moHinh = phienDuDoan.moHinh();
  if (moHinh === undefined) throw new LoiHuanLuyenMay({ ma: 'UC-D5', thongBao: 'Chưa có cây: hãy huấn luyện hoặc nhập file.' });
  return moHinh;
};
/** Cây thành từng dòng thụt theo tầng; nút đã đi qua có dấu ★ (UC-D4, UC-D5). */
function cayThanhChu(cay: CayQuyetDinh, duongDi: readonly number[] = []): string[] {
  const nut = cayDeVe(cay);
  const ra: string[] = [];
  const viet = (id: number, nhan: string): void => {
    const n = nut[id];
    if (n === undefined) return;
    const dau = `${'    '.repeat(n.tang)}${duongDi.includes(id) ? '★ ' : ''}${nhan}[${id}] `;
    const phan = `${n.soDong} dòng, ${n.lop} ${Math.round(Math.max(...n.xacSuat) * 100)}%`;
    ra.push(n.cauHoi === null ? `${dau}→ ${phan}` : `${dau}${n.cauHoi.chu} (${phan})`);
    if (n.co !== null) viet(n.co, 'Có: ');
    if (n.khong !== null) viet(n.khong, 'Không: ');
  };
  viet(0, '');
  return ra;
}
khiBam('huan-luyen-cay', kqBang, async () => {
  if (chonDuDoan === undefined) throw new Error('Hãy bấm Kiểm tra bảng Dự đoán trước, và bảng phải hợp lệ.');
  const duLieu: DuLieuDuDoan = {
    ...chonDuDoan,
    hatGiong: Number(lay<HTMLInputElement>('hat-giong-cay').value),
    doSau: Number(lay<HTMLSelectElement>('do-sau').value),
  };
  // Không gọi kiemTraDuLieu trước: huanLuyen tự kiểm và báo lỗi có mã, chuẩn bị bảng lớn chỉ chạy một lần.
  thanhCay.style.width = '0';
  const moHinh = await phienDuDoan.huanLuyen(duLieu, (p) => (thanhCay.style.width = `${(100 * p.buoc) / p.tongBuoc}%`));
  return ketQuaCay(moHinh);
});
function ketQuaCay({ cay, danhGia: dg }: MoHinhDuDoan) {
  return {
    doChinhXac: dg.doChinhXac === null ? 'không có dòng kiểm tra' : `${(dg.doChinhXac * 100).toFixed(1)}% (${dg.soDung}/${dg.soDongKiemTra})`,
    bangNhamLan: Object.fromEntries(
      dg.lop.map((that, i) => [`thật ${that}`, Object.fromEntries(dg.lop.map((doan, k) => [`đoán ${doan}`, dg.maTranNham[i]?.[k]]))]),
    ),
    doQuanTrong: [...dg.doQuanTrong].sort((a, b) => b.giaTri - a.giaTri).map((c) => `${c.cot}: ${(c.giaTri * 100).toFixed(1)}%`),
    dongKiemTra: dg.dong.map((d) => `dòng ${d.soDongTrongFile}: thật ${d.that}, đoán ${d.doan} ${d.dung ? '✓' : '✗'}`),
    cay: cayThanhChu(cay),
  };
}
khiBam('dung-cay', kqBang, () => {
  phienDuDoan.dung();
  return Promise.resolve('Đã bấm Dừng: máy giữ cây lần trước.');
});
khiBam('xuat-du-doan', kqBang, async () => {
  const file = await taoFileHlm({ chucNang: 'du-doan', goi: await moduleDuDoan.dongGoiMoHinh(canCay()) });
  const url = taiVe(file, 'du-doan.hlm');
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return { kichThuoc: file.length };
});
khiBam('nhap-du-doan', kqBang, async () => {
  const { duLieu } = await docTep(lay<HTMLInputElement>('tep-du-doan'));
  const moHinh = await moduleDuDoan.moGoiMoHinh((await docFileHlm(duLieu, { chucNang: 'du-doan' })).goi);
  phienDuDoan.datMoHinh(moHinh);
  return { daNhap: true, ...ketQuaCay(moHinh) };
});
khiBam('du-doan-cay', kqBang, async () => {
  const moHinh = canCay();
  const { cay } = moHinh;
  const dong = lay<HTMLInputElement>('dong-moi').value.split(';').map((s) => (s.trim() === '' ? null : s));
  const { ketQua, duDoan } = await moduleDuDoan.duDoan(moHinh, dong);
  if (duDoan === null) return ketQua;
  return {
    ketQua: duDoan.lop,
    xacSuat: Object.fromEntries(cay.lop.map((l, i) => [l, `${((duDoan.xacSuat[i] ?? 0) * 100).toFixed(1)}%`])),
    duongDi: duDoan.duongDi,
    cay: cayThanhChu(cay, duDoan.duongDi),
  };
});

// UC-G1 đến UC-G4 trên bảng số: chuẩn bị bảng, gợi ý K, chia có tiến độ và Dừng, chia lại, đặt tên, xếp mẫu mới.
let ketQuaChiaNhom: KetQuaChiaNhom | undefined;
let dungChiaNhom: AbortController | undefined;
const thanhChiaNhom = lay('thanh-tien-do-chia-nhom');
const baoChiaNhom = dieuTietTienTrien((p) => {
  thanhChiaNhom.style.width = `${(100 * p.buoc) / p.tongBuoc}%`;
  ghiKetQua(kqBang, `${p.moTa}: ${p.buoc}/${p.tongBuoc}`);
});
function bangChiaNhom() {
  if (bang === undefined) throw new Error('Hãy đọc bảng trước.');
  const cot = [...document.querySelectorAll<HTMLInputElement>('input[name="cot-vao"]:checked')].map((o) => o.value);
  const boDong = lay<HTMLInputElement>('bo-dong')
    .value.split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  return chuanBiBangChiaNhom(bang, { cot, boDong });
}
function tomTatChiaNhom(kq: KetQuaChiaNhom) {
  return {
    soVong: kq.soVong,
    silhouette: kq.silhouette,
    hatGiong: kq.hatGiong,
    nhom: kq.tam.map((t, c) => ({
      ten: kq.tenNhom[c],
      tamTheoDonViGoc: Object.fromEntries(kq.cot.map((ten, j) => [ten, Number(((t[j] ?? 0) * (kq.chuanHoa.doLech[j] ?? 1) + (kq.chuanHoa.trungBinh[j] ?? 0)).toFixed(3))])),
      cacDong: kq.soDongTrongFile.filter((_, i) => kq.nhan[i] === c),
    })),
    tamTungVongTrenMatPhang: kq.cacVongPCA.map((vong) => vong.map(([a, b]) => [Number(a.toFixed(2)), Number(b.toFixed(2))])),
  };
}
async function chayChiaNhom(hatGiong: number) {
  const { ketQua, bang: duLieu } = bangChiaNhom();
  if (duLieu === null) return ketQua;
  dungChiaNhom?.abort();
  dungChiaNhom = new AbortController();
  thanhChiaNhom.style.width = '0';
  lay<HTMLInputElement>('hat-giong-chia-nhom').value = String(hatGiong);
  const k = Number(lay<HTMLInputElement>('k-chia-nhom').value);
  ketQuaChiaNhom = await chiaNhom({ bang: duLieu, k, hatGiong }, { tinHieuDung: dungChiaNhom.signal, khiCoTienTrien: baoChiaNhom });
  return tomTatChiaNhom(ketQuaChiaNhom);
}
khiBam('chia-nhom-bang', kqBang, () => chayChiaNhom(Number(lay<HTMLInputElement>('hat-giong-chia-nhom').value)));
// BA 4a: tâm ban đầu chọn ngẫu nhiên nên mỗi lần chia có thể khác; Chia lại là đổi hạt giống.
khiBam('chia-lai', kqBang, () => chayChiaNhom(taoHatGiong()));
khiBam('dung-chia-nhom', kqBang, () => {
  dungChiaNhom?.abort();
  return Promise.resolve('Đã bấm Dừng: giữ kết quả chia lần trước.');
});
khiBam('goi-y-k', kqBang, async () => {
  const { ketQua, bang: duLieu } = bangChiaNhom();
  if (duLieu === null) return ketQua;
  dungChiaNhom?.abort();
  dungChiaNhom = new AbortController();
  const goiY = await goiYK(duLieu, Number(lay<HTMLInputElement>('hat-giong-chia-nhom').value), {
    tinHieuDung: dungChiaNhom.signal,
    khiCoTienTrien: baoChiaNhom,
  });
  lay<HTMLInputElement>('k-chia-nhom').value = String(goiY.kTot);
  return goiY;
});
khiBam('dat-ten-nhom', kqBang, () => {
  if (ketQuaChiaNhom === undefined) throw new Error('Hãy chia nhóm trước.');
  const { ketQua, tenNhom } = datTenNhom(ketQuaChiaNhom.tenNhom, Number(lay<HTMLInputElement>('so-nhom-dat-ten').value) - 1, lay<HTMLInputElement>('ten-nhom-moi').value);
  if (tenNhom === null) return Promise.resolve(ketQua);
  ketQuaChiaNhom = { ...ketQuaChiaNhom, tenNhom };
  return Promise.resolve({ tenNhom });
});
khiBam('xep-mau-moi', kqBang, () => {
  if (ketQuaChiaNhom === undefined) throw new Error('Hãy chia nhóm trước.');
  const dong = lay<HTMLInputElement>('mau-moi-chia-nhom').value.split(';').map((s) => (s.trim() === '' ? null : s));
  const { ketQua, xep } = xepMauMoi(ketQuaChiaNhom, dong);
  return Promise.resolve(xep ?? ketQua);
});
// UC-G1 ảnh (2E.2): đọc nhiều ảnh (ảnh lỗi bị bỏ, báo tên file, luồng 2b), rút đặc trưng MobileNet rồi chia.
async function docAnhChiaNhom(): Promise<{ anh: AnhCoTen[]; anhBiBo: string[] }> {
  const tep = lay<HTMLInputElement>('anh-chia-nhom').files;
  if (tep === null || tep.length === 0) throw new Error('Hãy chọn ảnh trước.');
  const ket = await nhanNhieuTepAnh(tep, { khiTienTrien: baoChiaNhom });
  return { anh: [...ket.anh], anhBiBo: ket.loi.map((l) => l.thongBao) };
}
khiBam('chia-nhom-anh', kqBang, async () => {
  const { anh, anhBiBo } = await docAnhChiaNhom();
  dungChiaNhom?.abort();
  dungChiaNhom = new AbortController();
  thanhChiaNhom.style.width = '0';
  const k = Number(lay<HTMLInputElement>('k-chia-nhom').value);
  const hatGiong = Number(lay<HTMLInputElement>('hat-giong-chia-nhom').value);
  const kq = await chiaNhomAnh({ anh, k, hatGiong }, { tinHieuDung: dungChiaNhom.signal, khiCoTienTrien: baoChiaNhom });
  ketQuaChiaNhom = kq;
  return {
    anhBiBo,
    silhouette: kq.silhouette,
    nhom: kq.tenNhom.map((ten, c) => ({ ten, cacAnh: kq.tenAnh.filter((_, i) => kq.nhan[i] === c) })),
  };
});
khiBam('goi-y-k-anh', kqBang, async () => {
  const { anh } = await docAnhChiaNhom();
  dungChiaNhom?.abort();
  dungChiaNhom = new AbortController();
  const goiY = await goiYKAnh(anh, Number(lay<HTMLInputElement>('hat-giong-chia-nhom').value), {
    tinHieuDung: dungChiaNhom.signal,
    khiCoTienTrien: baoChiaNhom,
  });
  lay<HTMLInputElement>('k-chia-nhom').value = String(goiY.kTot);
  return goiY;
});
khiBam('xep-anh-moi', kqBang, async () => {
  if (ketQuaChiaNhom?.loai !== 'anh') throw new Error('Hãy chia nhóm ảnh (hoặc nhập file chia nhóm ảnh) trước.');
  const tep = lay<HTMLInputElement>('anh-moi-chia-nhom').files?.[0];
  if (tep === undefined) throw new Error('Hãy chọn một ảnh.');
  return xepAnhMoi(ketQuaChiaNhom, await nhanTepAnh(tep));
});
// BR-G04: xuất kèm chuẩn hóa, PCA, tên nhóm; nhập thì xếp mẫu mới được ngay (BA 9.4 tiêu chí 4).
khiBam('xuat-chia-nhom', kqBang, async () => {
  if (ketQuaChiaNhom === undefined) throw new Error('Hãy chia nhóm trước.');
  const file = await taoFileHlm({ chucNang: 'chia-nhom', goi: await moduleChiaNhom.dongGoiMoHinh(ketQuaChiaNhom) });
  const url = taiVe(file, 'chia-nhom.hlm');
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return { kichThuoc: file.length };
});
khiBam('nhap-chia-nhom', kqBang, async () => {
  const { duLieu } = await docTep(lay<HTMLInputElement>('tep-chia-nhom'));
  ketQuaChiaNhom = await moduleChiaNhom.moGoiMoHinh((await docFileHlm(duLieu, { chucNang: 'chia-nhom' })).goi);
  return { daNhap: true, cot: ketQuaChiaNhom.cot, tenNhom: ketQuaChiaNhom.tenNhom, k: ketQuaChiaNhom.k };
});

// ---------- 4. File .hlm ----------
const kqHlm = lay('kq-hlm');

function docGoiJson(): GoiMoHinh {
  const tho = JSON.parse(lay<HTMLTextAreaElement>('goi-json').value) as {
    tep: Record<string, string>;
    tenLop: string[];
    moHinhNen: string | null;
  };
  return {
    tep: Object.fromEntries(Object.entries(tho.tep).map(([ten, chu]) => [ten, enc.encode(chu)])),
    tenLop: tho.tenLop,
    moHinhNen: tho.moHinhNen,
  };
}

/** Sau khi xuất: ghi nhớ object URL để Kết thúc thu hồi, và đánh dấu đã xuất nếu kho đang mở bài. */
async function sauKhiXuat(
  url: string,
  kemMau: boolean,
  banSuaLucXuat: number | undefined,
  chucNangXuat: IdChucNang,
): Promise<unknown> {
  if (kho === undefined) {
    setTimeout(() => URL.revokeObjectURL(url), 0);
    return 'Kho chưa mở: không đánh dấu đã xuất.';
  }
  kho.ghiNhoObjectUrl(url);
  const tinhTrang = kho.tinhTrang();
  if (banSuaLucXuat === undefined || tinhTrang.loai !== 'dang-mo') return 'Kho chưa mở bài: không đánh dấu đã xuất.';
  if (tinhTrang.chucNang !== chucNangXuat) return 'File xuất không phải của bài trong kho: không đánh dấu đã xuất.';
  return { daDanhDauDaXuat: await kho.danhDauDaXuat({ kemMau, banSua: banSuaLucXuat }) };
}

khiBam('xuat-hlm', kqHlm, async () => {
  const kemMau = lay<HTMLInputElement>('kem-mau').checked;
  const banSuaLucXuat = kho?.tinhTrang().loai === 'dang-mo' ? kho.banSua() : undefined;
  const mauTho = JSON.parse(lay<HTMLTextAreaElement>('mau-json').value) as Record<string, string>;
  const file = await taoFileHlm({
    chucNang: chucNang(),
    goi: docGoiJson(),
    mau: Object.fromEntries(Object.entries(mauTho).map(([ten, chu]) => [ten, enc.encode(chu)])),
    kemDuLieuMau: kemMau,
  });
  const url = taiVe(file, `bai-${chucNang()}.hlm`);
  return { kichThuoc: file.length, khoBai: await sauKhiXuat(url, kemMau, banSuaLucXuat, chucNang()) };
});
khiBam('nhap-hlm', kqHlm, async () => {
  const { duLieu } = await docTep(lay<HTMLInputElement>('tep-hlm'));
  const locChucNang = lay<HTMLInputElement>('loc-chuc-nang').checked;
  const ket = await docFileHlm(duLieu, locChucNang ? { chucNang: chucNang() } : {});
  return { manifest: ket.manifest, tepMoHinh: ket.goi.tep, mau: ket.mau };
});

// UC-S1, 3.2: lưu bài lên máy chủ qua server thật (ở đây là proxy của Vite giữ khóa API), cùng một định dạng .hlm.
const khachLuuBai = taoKhachLuuBai({ duongDanGoc: '/api/luu-bai/v1' });
const maBai = () => lay<HTMLInputElement>('ma-bai').value.trim();
async function fileTuGoiJson(): Promise<Uint8Array> {
  const mauTho = JSON.parse(lay<HTMLTextAreaElement>('mau-json').value) as Record<string, string>;
  return taoFileHlm({
    chucNang: chucNang(),
    goi: docGoiJson(),
    mau: Object.fromEntries(Object.entries(mauTho).map(([ten, chu]) => [ten, enc.encode(chu)])),
    kemDuLieuMau: lay<HTMLInputElement>('kem-mau').checked,
  });
}
/** BR-S01: lưu (mới hay ghi đè) lên máy chủ cũng chuyển bài sang "Đã lưu", như xuất file. */
async function luuLenMayChu<T>(luu: (file: Uint8Array) => Promise<T>): Promise<T & { daDanhDau: unknown }> {
  const banSuaLucLuu = kho?.tinhTrang().loai === 'dang-mo' ? kho.banSua() : undefined;
  const kemMau = lay<HTMLInputElement>('kem-mau').checked;
  const ket = await luu(await fileTuGoiJson());
  const tinhTrang = kho?.tinhTrang();
  const daDanhDau =
    kho !== undefined && banSuaLucLuu !== undefined && tinhTrang?.loai === 'dang-mo' && tinhTrang.chucNang === chucNang()
      ? await kho.danhDauDaXuat({ kemMau, banSua: banSuaLucLuu })
      : 'kho chưa mở bài của chức năng này: không đánh dấu đã lưu';
  return { ...ket, daDanhDau };
}
khiBam('luu-may-chu', kqHlm, async () => {
  const ket = await luuLenMayChu((file) => khachLuuBai.luuMoi(file));
  lay<HTMLInputElement>('ma-bai').value = ket.ma;
  return ket;
});
khiBam('ghi-de-may-chu', kqHlm, () => luuLenMayChu((file) => khachLuuBai.ghiDe(maBai(), file)));
khiBam('mo-may-chu', kqHlm, async () => {
  const ket = await docFileHlm(await khachLuuBai.mo(maBai()), { chucNang: chucNang() });
  return { manifest: ket.manifest, tepMoHinh: Object.keys(ket.goi.tep), coMau: ket.mau !== null };
});
khiBam('xoa-may-chu', kqHlm, async () => {
  await khachLuuBai.xoa(maBai());
  return 'Đã xóa bài trên máy chủ.';
});

// ---------- 5. Module giả ----------
const kqGia = lay('kq-gia');
// NFR-04, BA 6a: phiên lo việc dừng, bấm chồng, giữ mô hình cũ và dọn mô hình bị bỏ (P39).
const nhanTrangThaiGia = lay('trang-thai-gia');
const thanhGia = lay('thanh-tien-do-gia');
const TEN_TRANG_THAI = { nghi: 'Nghỉ', 'dang-chay': 'Đang huấn luyện', 'dang-dung': 'Đang dừng' } as const;
const phienGia = taoPhienHuanLuyen(moduleGia, {
  khiDoiTrangThai: (t) => nhanTrangThaiGia.replaceChildren(nhan(TEN_TRANG_THAI[t], t === 'nghi' ? '' : 'vang')),
});
nhanTrangThaiGia.replaceChildren(nhan(TEN_TRANG_THAI.nghi));
const duLieuGia = () =>
  lay<HTMLInputElement>('du-lieu-gia')
    .value.split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map(Number);
const canMoHinh = (): MoHinhGia => {
  const moHinh = phienGia.moHinh();
  if (moHinh === undefined) throw new LoiHuanLuyenMay({ ma: 'UC-K1', thongBao: 'Chưa có mô hình: hãy huấn luyện hoặc nhập file.' });
  return moHinh;
};

khiBam('kiem-tra-gia', kqGia, () => Promise.resolve(moduleGia.kiemTraDuLieu(duLieuGia())));
khiBam('huan-luyen-gia', kqGia, async () => {
  const duLieu = duLieuGia();
  const kiemTra = moduleGia.kiemTraDuLieu(duLieu);
  if (!kiemTra.hopLe) return kiemTra;
  thanhGia.style.width = '0';
  const cho = phienGia.huanLuyen(duLieu, (p) => {
    thanhGia.style.width = `${(100 * p.buoc) / p.tongBuoc}%`;
    ghiKetQua(kqGia, `Đang huấn luyện: bước ${p.buoc}/${p.tongBuoc} (bấm Dừng để giữ mô hình cũ)`);
  });
  const moi = await cho;
  if (kho?.tinhTrang().loai === 'dang-mo') await kho.ghi('mo-hinh-gia', moi);
  return { moHinh: moi };
});
khiBam('dung-gia', kqGia, () => {
  phienGia.dung();
  return Promise.resolve(undefined);
});
khiBam('du-doan-gia', kqGia, async () => ({
  ketQua: await moduleGia.duDoan(canMoHinh(), Number(lay<HTMLInputElement>('so-moi').value)),
}));
khiBam('xuat-gia', kqGia, async () => {
  const banSuaLucXuat = kho?.tinhTrang().loai === 'dang-mo' ? kho.banSua() : undefined;
  const file = await taoFileHlm({ chucNang: moduleGia.id, goi: await moduleGia.dongGoiMoHinh(canMoHinh()) });
  const url = taiVe(file, 'module-gia.hlm');
  return { kichThuoc: file.length, khoBai: await sauKhiXuat(url, false, banSuaLucXuat, moduleGia.id) };
});
khiBam('nhap-gia', kqGia, async () => {
  const { duLieu } = await docTep(lay<HTMLInputElement>('tep-gia'));
  const ket = await docFileHlm(duLieu, { chucNang: moduleGia.id });
  const moi = await moduleGia.moGoiMoHinh(ket.goi); // quy tắc 6: mở gói xong mới thay mô hình đang có
  phienGia.datMoHinh(moi);
  if (kho?.tinhTrang().loai === 'dang-mo') await kho.ghi('mo-hinh-gia', moi);
  return { manifest: ket.manifest, moHinh: moi };
});
khiBam('ket-thuc-gia', kqGia, async () => ({ ketThuc: await ketThucBai(), kho: kho === undefined ? 'chưa mở' : kho.tinhTrang() }));

// ---------- 5b. Thử không đơ trang (NFR-04) ----------
const kqNang = lay('kq-nang');
const dongHoNang = lay('dong-ho-nang');
const thanhNang = lay('thanh-tien-do-nang');
const mocTrang = performance.now();
let dieuKhienNang: AbortController | undefined;
const chayDongHo = (): void => {
  dongHoNang.textContent = `Đồng hồ của trang: ${((performance.now() - mocTrang) / 1000).toFixed(1)} giây (đứng yên nghĩa là trang đang đơ)`;
  requestAnimationFrame(chayDongHo);
};
requestAnimationFrame(chayDongHo);
const banMotMs = (): void => {
  const den = performance.now() + 1;
  while (performance.now() < den) {
    // bận CPU 1 ms, giả một bước huấn luyện
  }
};
khiBam('chay-nang', kqNang, async () => {
  const SO_BUOC = 5000;
  dieuKhienNang?.abort();
  const dieuKhienLanNay = new AbortController();
  dieuKhienNang = dieuKhienLanNay;
  const bao = dieuTietTienTrien((p) => (thanhNang.style.width = `${(100 * p.buoc) / p.tongBuoc}%`));
  const motBuoc = (i: number): void => {
    banMotMs();
    bao({ buoc: i + 1, tongBuoc: SO_BUOC, moTa: 'Đang bận' });
  };
  const batDau = performance.now();
  if (lay<HTMLInputElement>('khong-chia-nho').checked) {
    for (let i = 0; i < SO_BUOC; i++) motBuoc(i);
  } else {
    await chayTungPhan(SO_BUOC, motBuoc, { tinHieuDung: dieuKhienLanNay.signal });
  }
  return { soBuoc: SO_BUOC, matMs: Math.round(performance.now() - batDau) };
});
khiBam('dung-nang', kqNang, () => {
  dieuKhienNang?.abort();
  return Promise.resolve(undefined);
});

/**
 * Một cách Kết thúc cho cả trang (BR-S02, P6, BR-S03, quy tắc 6): dừng huấn luyện đang chạy, hỏi
 * hoặc nhắc theo trạng thái lưu, giải phóng mô hình trong bộ nhớ, rồi xóa bài trên máy.
 */
async function ketThucBai(): Promise<string> {
  const canhBao = kho === undefined ? 'khong' : await kho.kiemTraTruocKhiKetThuc();
  if (canhBao === 'chua-luu' && !confirm('Bạn chưa lưu bài. Thoát không lưu? (BR-S02, trang test chỉ hỏi có/không)')) {
    return 'Quay lại, bài giữ nguyên';
  }
  if (canhBao === 'chua-xuat-mau') alert('Mẫu chưa được lưu. Muốn học tiếp buổi sau, hãy xuất kèm dữ liệu mẫu (P6, BR-S04).');
  // dong() giải phóng mô hình ngay; xóa bài trên máy luôn, không chờ module trả luồng.
  const choModuleTraLuong = phienGia.dong();
  const choDocTraLuong = xoaHetDoc();
  const choNhinTraLuong = xoaHetNhin();
  xoaHetNghe();
  // Kết quả chia nhóm (tên ảnh, nhóm từng mẫu) là dữ liệu học sinh trong bộ nhớ.
  dungChiaNhom?.abort();
  ketQuaChiaNhom = undefined;
  await kho?.ketThuc();
  await choModuleTraLuong;
  await choDocTraLuong;
  await choNhinTraLuong;
  capNhatNhanKho();
  return 'Đã dừng huấn luyện, giải phóng mô hình và xóa bài trên máy';
}

// ---------- 6. Tự chơi ----------
khoiTaoTuChoi();

// ---------- 7. Đọc: dữ liệu câu ----------
khoiTaoDoc();

// ---------- 9. Đo máy (4.3) ----------
khoiTaoDoMay();

// ---------- 8. Nhìn: nhận ảnh ----------
khoiTaoNhin({
  khoHienTai: () => kho,
  moKhoNeuChua: async () => {
    kho ??= await moKho(lay<HTMLInputElement>('vung').value);
    capNhatNhanKho();
    return kho;
  },
  capNhatNhan: capNhatNhanKho,
  sauKhiXuat: (url, banSuaLucXuat) => sauKhiXuat(url, false, banSuaLucXuat, 'nhin'),
});

// ---------- 9. Nghe: thu âm ----------
khoiTaoNghe({
  khoHienTai: () => kho,
  moKhoNeuChua: async () => {
    kho ??= await moKho(lay<HTMLInputElement>('vung').value);
    capNhatNhanKho();
    return kho;
  },
  capNhatNhan: capNhatNhanKho,
  sauKhiXuat: (url, banSuaLucXuat) => sauKhiXuat(url, false, banSuaLucXuat, 'nghe'),
});
