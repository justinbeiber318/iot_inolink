/**
 * Trang Tự chơi của trang test: bàn cờ dạng lưới bấm được, kiểm tra, huấn luyện (biểu đồ điểm từng
 * lượt), chạy thử có hoạt ảnh. Chỉ gọi hàm của thư viện; vẽ bằng DOM và canvas có sẵn.
 */
import {
  docFileHlm,
  moduleTuChoi,
  taoFileHlm,
  banDoTriNho,
  canhBaoBanDaDoi,
  chayThu,
  datO,
  huanLuyenQ,
  kiemTraBanCo,
  luatMacDinh,
  soSanhBan,
  taoBanCo,
  thamSoMacDinh,
  type BanCo,
  type BangQ,
  type Huong,
  type KetThucLuot,
  type LoaiO,
  type ThamSoHoc,
  type ViTri,
} from '@huan-luyen-may/thu-vien';
import { docTep, ghiKetQua, ghiLoi, lay, tao, taiVe } from './giao-dien.js';

const BIEU_TUONG: Readonly<Record<LoaiO, string>> = { trong: '', 'vat-can': '', xe: '🚗', dich: '🏁' };
const MAU_KET_THUC: Readonly<Record<KetThucLuot, string>> = { 'toi-dich': '#16a34a', dam: '#dc2626', 'het-buoc': '#9ca3af' };
const MUI_TEN: Readonly<Record<Huong, string>> = { len: '↑', xuong: '↓', trai: '←', phai: '→' };
const BUOC_HOAT_ANH_MS = 250;
const BAN_MAU = ['X.#...', '..#.#.', '..#.#.', '....#D', '.##.#.', '......'];

let ban: BanCo = taoBanCo(6, 6);
let congCu: LoaiO = 'xe';
let bangQ: BangQ | undefined;
let banLucHoc: BanCo | undefined; // để báo bàn đã đổi sau huấn luyện (BA 7a)
let thamSoLucHoc: ThamSoHoc | undefined; // xuất kèm sổ ghi nhớ (BR-C06)
let hoatAnh: ReturnType<typeof setTimeout> | undefined;
const toMau = new Map<string, string>(); // khóa ô → lớp tô (đường đi, vật cản chặn, xe đang đi)

const khoa = (v: ViTri) => `${v.hang},${v.cot}`;
const kq = () => lay('kq-tu-choi');

function veLuoi(): void {
  const luoi = lay('luoi');
  const soCot = ban.o[0]?.length ?? 0;
  luoi.style.gridTemplateColumns = `repeat(${soCot}, 44px)`;
  // UC-C4: hiện mũi tên hướng có điểm cao nhất khi đã học và bàn chưa đổi kích thước.
  const hienBanDo = lay<HTMLInputElement>('hien-ban-do').checked && bangQ !== undefined && banLucHoc !== undefined;
  const banDo = hienBanDo && bangQ && !soSanhBan(banLucHoc ?? ban, ban).khacKichThuoc ? banDoTriNho(ban, bangQ) : undefined;
  luoi.replaceChildren(
    ...ban.o.flatMap((dong, hang) =>
      dong.map((loai, cot) => {
        const lop = ['o', loai, toMau.get(khoa({ hang, cot })) ?? ''].join(' ').trim();
        const triNho = banDo?.[hang]?.[cot];
        const chu = BIEU_TUONG[loai] || (triNho?.huong ? MUI_TEN[triNho.huong] : '');
        const goiY = triNho?.diem === null || triNho?.diem === undefined ? '' : `, điểm ${triNho.diem.toFixed(1)}`;
        const o = tao('div', chu, { class: `${lop}${banDo && loai === 'trong' ? ' mui-ten' : ''}`, title: `hàng ${hang + 1}, cột ${cot + 1}${goiY}` });
        o.addEventListener('click', () => {
          try {
            ban = datO(ban, { hang, cot }, congCu);
            xoaTo();
            veLuoi();
            const canhBao = banLucHoc && canhBaoBanDaDoi(banLucHoc, ban);
            if (canhBao) ghiKetQua(kq(), { hopLe: false, loi: [canhBao] });
          } catch (loi) {
            ghiLoi(kq(), loi);
          }
        });
        return o;
      }),
    ),
  );
}

function xoaTo(): void {
  dungHoatAnh();
  toMau.clear();
}

function dungHoatAnh(): void {
  if (hoatAnh !== undefined) clearTimeout(hoatAnh);
  hoatAnh = undefined;
}

function datBan(moi: BanCo): void {
  ban = moi;
  bangQ = undefined; // bàn mới: sổ cũ không dùng được
  banLucHoc = undefined;
  xoaTo();
  lay<HTMLInputElement>('so-luot').value = String(thamSoMacDinh(ban, 0).soLuot);
  lay('chu-tien-do').textContent = 'Chưa huấn luyện.';
  lay('thanh-tien-do').style.width = '0';
  veBieuDo([], []);
  veLuoi();
}

function veBieuDo(diem: readonly number[], ketThuc: readonly KetThucLuot[]): void {
  const canvas = lay<HTMLCanvasElement>('bieu-do');
  const ve = canvas.getContext('2d');
  if (ve === null) return;
  ve.clearRect(0, 0, canvas.width, canvas.height);
  if (diem.length === 0) return;
  const min = Math.min(0, ...diem);
  const max = Math.max(0, ...diem);
  const y = (d: number) => canvas.height - 8 - ((d - min) / (max - min || 1)) * (canvas.height - 16);
  ve.strokeStyle = '#cbd5e1';
  ve.beginPath();
  ve.moveTo(0, y(0));
  ve.lineTo(canvas.width, y(0));
  ve.stroke();
  const rong = canvas.width / diem.length;
  diem.forEach((d, i) => {
    ve.fillStyle = MAU_KET_THUC[ketThuc[i] ?? 'het-buoc'];
    ve.fillRect(i * rong, Math.min(y(d), y(0)), Math.max(1, rong - 0.5), Math.abs(y(d) - y(0)) || 1);
  });
}

function kiemTra(): void {
  xoaTo();
  const ket = kiemTraBanCo(ban);
  for (const v of ket.duongDi?.slice(1, -1) ?? []) toMau.set(khoa(v), 'duong');
  for (const v of ket.vatCanChan) toMau.set(khoa(v), 'chan');
  veLuoi();
  ghiKetQua(
    kq(),
    ket.hopLe ? ket : { hopLe: false, loi: ket.loi },
    ket.duongDi ? `Có đường tới đích: ngắn nhất ${ket.duongDi.length - 1} bước (tô xanh nhạt).` : 'Xong',
  );
}

function huanLuyen(): void {
  xoaTo();
  veLuoi();
  const thamSo = {
    ...thamSoMacDinh(ban, Number(lay<HTMLInputElement>('hat-giong').value)),
    soLuot: Number(lay<HTMLInputElement>('so-luot').value),
  };
  const doiKichThuoc = banLucHoc !== undefined && soSanhBan(banLucHoc, ban).khacKichThuoc;
  const soCu = bangQ === undefined || doiKichThuoc ? {} : { bangQBanDau: bangQ };
  const ket = huanLuyenQ(ban, luatMacDinh(), thamSo, soCu);
  bangQ = ket.bangQ;
  banLucHoc = ban;
  thamSoLucHoc = thamSo;
  veLuoi();
  veBieuDo(ket.tongDiemMoiLuot, ket.ketThucMoiLuot);
  const toiDich = ket.ketThucMoiLuot.filter((k) => k === 'toi-dich').length;
  lay('thanh-tien-do').style.width = '100%';
  lay('chu-tien-do').textContent = `Đã học ${thamSo.soLuot} lượt (cộng dồn sổ cũ nếu có): tới đích ${toiDich} lần.`;
  ghiKetQua(kq(), { soLuot: thamSo.soLuot, toiDich, diemLuotCuoi: ket.tongDiemMoiLuot.at(-1) }, 'Huấn luyện xong. Bấm Chạy thử để xem xe đi.');
}

function chayThuCoHoatAnh(): void {
  if (bangQ === undefined) {
    ghiKetQua(kq(), 'Chưa có sổ ghi nhớ: hãy bấm Huấn luyện trước.');
    return;
  }
  xoaTo();
  const canhBao = banLucHoc && canhBaoBanDaDoi(banLucHoc, ban);
  const luot = chayThu(ban, bangQ, luatMacDinh());
  let buoc = 0;
  const tiep = () => {
    toMau.clear();
    for (const v of luot.duong.slice(0, buoc)) toMau.set(khoa(v), 'duong');
    const dangO = luot.duong[buoc];
    if (dangO) toMau.set(khoa(dangO), 'xe-dang-o');
    veLuoi();
    buoc += 1;
    if (buoc < luot.duong.length) hoatAnh = setTimeout(tiep, BUOC_HOAT_ANH_MS);
  };
  tiep();
  const ketThuc = { 'toi-dich': 'Xe tới đích', dam: 'Xe đâm', 'het-buoc': 'Xe hết số bước' }[luot.ketThuc];
  ghiKetQua(kq(), luot, `${ketThuc} sau ${luot.huong.length} bước, tổng điểm ${luot.tongDiem}.${canhBao ? ` Lưu ý: ${canhBao.thongBao}` : ''}`);
}

/** Gắn sự kiện cho trang Tự chơi. Lỗi của thư viện hiện ở ô kết quả. */
export function khoiTaoTuChoi(): void {
  const chay = (viec: () => void) => () => {
    try {
      viec();
    } catch (loi) {
      ghiLoi(kq(), loi);
    }
  };
  for (const nut of document.querySelectorAll<HTMLButtonElement>('#cong-cu button[data-loai]')) {
    nut.addEventListener('click', () => {
      congCu = (nut.dataset.loai ?? 'trong') as LoaiO;
      for (const khac of document.querySelectorAll('#cong-cu button')) khac.classList.toggle('dang-chon', khac === nut);
    });
  }
  lay('ban-moi').addEventListener(
    'click',
    chay(() => datBan(taoBanCo(Number(lay<HTMLInputElement>('so-hang').value), Number(lay<HTMLInputElement>('so-cot').value)))),
  );
  const kyHieu: Readonly<Record<string, LoaiO>> = { '.': 'trong', '#': 'vat-can', X: 'xe', D: 'dich' };
  lay('ban-mau').addEventListener(
    'click',
    chay(() => datBan({ o: BAN_MAU.map((d) => [...d].map((c) => kyHieu[c] ?? 'trong')) })),
  );
  lay('kiem-tra-ban-co').addEventListener('click', chay(kiemTra));
  lay('huan-luyen-q').addEventListener('click', chay(huanLuyen));
  lay('dung-q').addEventListener('click', chay(dungHoatAnh));
  lay('chay-thu-q').addEventListener('click', chay(chayThuCoHoatAnh));
  lay('hien-ban-do').addEventListener('change', chay(veLuoi));
  // BR-C06: xuất sổ ghi nhớ kèm bàn cờ lúc học, luật, tham số; nhập thì thay cả bàn và sổ.
  lay('xuat-tu-choi').addEventListener('click', () => {
    if (bangQ === undefined || banLucHoc === undefined || thamSoLucHoc === undefined) {
      ghiKetQua(kq(), 'Chưa có sổ ghi nhớ để xuất: hãy huấn luyện trước.');
      return;
    }
    const moHinh = { ban: banLucHoc, luat: luatMacDinh(), thamSo: thamSoLucHoc, bangQ };
    moduleTuChoi
      .dongGoiMoHinh(moHinh)
      .then((goi) => taoFileHlm({ chucNang: 'tu-choi', goi }))
      .then((file) => {
        const url = taiVe(file, 'tu-choi.hlm');
        setTimeout(() => URL.revokeObjectURL(url), 0);
        ghiKetQua(kq(), { kichThuoc: file.length }, 'Đã xuất file tu-choi.hlm.');
      })
      .catch((loi: unknown) => ghiLoi(kq(), loi));
  });
  lay('nhap-tu-choi').addEventListener('click', () => {
    docTep(lay<HTMLInputElement>('tep-tu-choi'))
      .then(({ duLieu }) => docFileHlm(duLieu, { chucNang: 'tu-choi' }))
      .then((ket) => moduleTuChoi.moGoiMoHinh(ket.goi))
      .then((moHinh) => {
        datBan(moHinh.ban);
        bangQ = moHinh.bangQ;
        banLucHoc = moHinh.ban;
        thamSoLucHoc = moHinh.thamSo;
        veLuoi();
        ghiKetQua(kq(), { thamSo: moHinh.thamSo, luat: moHinh.luat }, 'Đã nhập bài. Bấm Chạy thử để xem xe đi như máy gốc.');
      })
      .catch((loi: unknown) => ghiLoi(kq(), loi));
  });
  datBan({ o: BAN_MAU.map((d) => [...d].map((c) => kyHieu[c] ?? 'trong')) });
}
