/**
 * Đo máy (4.3, NFR-04, NFR-15, P61): chạy mỗi chức năng một lần với dữ liệu cỡ một lớp học, ghi thời gian và
 * khung hình đứng lâu nhất (trang đơ bao lâu). Kết quả là chữ để chép vào docs/THU-MAY-THAT.md.
 * Dữ liệu do trang tự sinh theo hạt giống, không phải dữ liệu học sinh.
 */
import {
  chiaNhom,
  chuanBiBangChiaNhom,
  datO,
  giaiPhongMoHinhNhin,
  huanLuyenNhin,
  kiemTraCauHinhMay,
  luatMacDinh,
  moduleDoc,
  moduleDuDoan,
  moduleTuChoi,
  nhanTepAnh,
  taoBang,
  taoBanCo,
  thamSoMacDinh,
  themAnh,
  themCau,
  themLop,
  themLopAnh,
  type AnhVuong,
  type DuLieuNhin,
} from '@huan-luyen-may/thu-vien';
import { khiBam, lay } from './giao-dien.js';

/** Ngưỡng tạm cho máy phòng tin cũ 4 GB RAM (H4), P61. */
const NGUONG_THOI_GIAN_MS = 60_000;
const NGUONG_DUNG_KHUNG_MS = 200;
const HAT_GIONG = 1;

/** Bộ sinh số có hạt giống (LCG), chỉ để tạo dữ liệu đo giống nhau giữa các máy. */
function taoSo(hat: number): () => number {
  let s = hat >>> 0;
  return () => {
    s = (Math.imul(s, 1_664_525) + 1_013_904_223) >>> 0;
    return s / 2 ** 32;
  };
}

interface KetQuaBuoc {
  readonly ten: string;
  readonly thoiGianMs: number;
  readonly dungKhungMs: number;
  /** Giai đoạn (theo tiến độ module báo) lúc trang đứng lâu nhất. */
  readonly giaiDoanDung: string;
  readonly loi?: string;
}

/** Chạy `viec`, đo thời gian và khoảng cách lớn nhất giữa hai khung hình (requestAnimationFrame). */
async function doBuoc(ten: string, viec: (giaiDoan: (moTa: string) => void) => Promise<unknown>): Promise<KetQuaBuoc> {
  await new Promise((xong) => requestAnimationFrame(() => requestAnimationFrame(xong)));
  let dangDo = true;
  let truoc = performance.now();
  let lonNhat = 0;
  // Giai đoạn đang chạy ở khung trước: khung đứng được tính cho giai đoạn đó.
  let giaiDoan = 'chuẩn bị';
  let giaiDoanKhungTruoc = giaiDoan;
  let giaiDoanDung = giaiDoan;
  const ghiKhung = (bayGio: number): void => {
    if (bayGio - truoc > lonNhat) {
      lonNhat = bayGio - truoc;
      giaiDoanDung = giaiDoanKhungTruoc;
    }
    truoc = bayGio;
    giaiDoanKhungTruoc = giaiDoan;
  };
  const khung = (bayGio: number): void => {
    ghiKhung(bayGio);
    if (dangDo) requestAnimationFrame(khung);
  };
  requestAnimationFrame(khung);
  const batDau = performance.now();
  let loi: string | undefined;
  try {
    await viec((moTa) => {
      // Bỏ số đếm trong mô tả ("ảnh 3/36") để gộp theo giai đoạn.
      giaiDoan = moTa.replace(/\d+/g, '#');
    });
  } catch (e) {
    loi = e instanceof Error ? e.message : String(e);
  }
  const thoiGianMs = performance.now() - batDau;
  // Khung cuối: gồm cả đoạn việc đồng bộ chạy tới lúc xong.
  await new Promise((xong) => requestAnimationFrame(xong));
  dangDo = false;
  ghiKhung(performance.now());
  return { ten, thoiGianMs, dungKhungMs: lonNhat, giaiDoanDung, ...(loi === undefined ? {} : { loi }) };
}

function bangSo(soDong: number, soCot: number, cotLop: boolean): ReturnType<typeof taoBang> {
  const so = taoSo(HAT_GIONG);
  const ten = [...Array.from({ length: soCot }, (_, j) => `Cột ${j + 1}`), ...(cotLop ? ['Lớp'] : [])];
  const dong = Array.from({ length: soDong }, (_, i) => {
    const nhom = i % 3;
    const o = Array.from({ length: soCot }, () => (nhom * 10 + so() * 8).toFixed(2));
    return cotLop ? [...o, ['Thấp', 'Vừa', 'Cao'][nhom] ?? 'Thấp'] : o;
  });
  return taoBang(ten, dong);
}

async function anhTongHop(mau: string, so: () => number): Promise<AnhVuong> {
  const c = document.createElement('canvas');
  c.width = 300;
  c.height = 300;
  const g = c.getContext('2d');
  if (g === null) throw new Error('Trình duyệt không vẽ được canvas.');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 300, 300);
  g.fillStyle = mau;
  for (let i = 0; i < 6; i++) g.fillRect(so() * 240, so() * 240, 30 + so() * 60, 30 + so() * 60);
  const tep = await new Promise<Blob>((xong, hong) => c.toBlob((b) => (b === null ? hong(new Error('Không tạo được ảnh.')) : xong(b)), 'image/png'));
  return nhanTepAnh(tep);
}

async function doHet(baoTienDo: (chu: string) => void): Promise<string> {
  const cauHinh = await kiemTraCauHinhMay({});
  const dung = new AbortController().signal; // lượt đo không có nút Dừng
  const buoc: KetQuaBuoc[] = [];
  const chay = async (ten: string, viec: (giaiDoan: (moTa: string) => void) => Promise<unknown>): Promise<void> => {
    baoTienDo(`Đang đo: ${ten}…`);
    buoc.push(await doBuoc(ten, viec));
  };

  await chay('Dự đoán: cây sâu 4, 300 dòng × 4 cột', () =>
    moduleDuDoan.huanLuyen(
      { bang: bangSo(300, 4, true), chon: { cotVao: ['Cột 1', 'Cột 2', 'Cột 3', 'Cột 4'], cotDoan: 'Lớp', boDong: [] }, hatGiong: HAT_GIONG, doSau: 4 },
      () => undefined,
      dung,
    ),
  );

  await chay('Chia nhóm: K 4, 300 dòng × 3 cột', async () => {
    const { bang } = chuanBiBangChiaNhom(bangSo(300, 3, false), { cot: ['Cột 1', 'Cột 2', 'Cột 3'], boDong: [] });
    if (bang === null) throw new Error('Bảng chia nhóm không hợp lệ.');
    await chiaNhom({ bang, k: 4, hatGiong: HAT_GIONG });
  });

  await chay('Tự chơi: bàn 10×10, số lượt mặc định', () => {
    let ban = taoBanCo(10, 10);
    ban = datO(ban, { hang: 0, cot: 0 }, 'xe');
    ban = datO(ban, { hang: 9, cot: 9 }, 'dich');
    for (let h = 1; h < 9; h += 2) ban = datO(ban, { hang: h, cot: h % 4 === 1 ? 5 : 3 }, 'vat-can');
    return moduleTuChoi.huanLuyen({ ban, luat: luatMacDinh(), thamSo: thamSoMacDinh(ban, HAT_GIONG) }, () => undefined, dung);
  });

  await chay('Đọc: 4 lớp × 25 câu', async (giaiDoan) => {
    const tu = ['vui', 'buồn', 'đói', 'mệt', 'học', 'chơi', 'ăn', 'ngủ', 'bạn', 'trường', 'nhà', 'mưa', 'nắng', 'quá', 'lắm', 'rất'];
    const so = taoSo(HAT_GIONG);
    let duLieu = [] as Parameters<typeof themLop>[0];
    for (let l = 0; l < 4; l++) {
      duLieu = themLop(duLieu, `Lớp ${l + 1}`);
      for (let i = 0; i < 25; i++) {
        const cau = Array.from({ length: 5 }, (_, j) => tu[(l * 4 + Math.floor(so() * (j < 2 ? 4 : tu.length))) % tu.length]).join(' ');
        duLieu = themCau(duLieu, l, cau);
      }
    }
    const moHinh = await moduleDoc.huanLuyen({ duLieu, hatGiong: HAT_GIONG }, (t) => giaiDoan(t.moTa), dung);
    moduleDoc.giaiPhong(moHinh);
  });

  // Ảnh sinh trước, không tính vào thời gian Nhìn.
  baoTienDo('Đang tạo ảnh để đo Nhìn…');
  const so = taoSo(HAT_GIONG);
  let duLieuNhin: DuLieuNhin = [];
  for (const [l, mau] of ['#d33', '#3a3', '#33d'].entries()) {
    duLieuNhin = themLopAnh(duLieuNhin, `Màu ${l + 1}`);
    const anh: AnhVuong[] = [];
    for (let i = 0; i < 12; i++) anh.push(await anhTongHop(mau, so));
    duLieuNhin = themAnh(duLieuNhin, l, anh);
  }
  await chay('Nhìn: 3 lớp × 12 ảnh (gồm nạp MobileNet lần đầu)', async (giaiDoan) => {
    const moHinh = await huanLuyenNhin(duLieuNhin, { hatGiong: HAT_GIONG, khiTienTrien: (t) => giaiDoan(t.moTa) });
    giaiPhongMoHinhNhin(moHinh);
  });

  const giay = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
  const dong = buoc.map((b) => {
    const dat = b.loi === undefined && b.thoiGianMs <= NGUONG_THOI_GIAN_MS && b.dungKhungMs <= NGUONG_DUNG_KHUNG_MS;
    return `| ${b.ten} | ${giay(b.thoiGianMs)} | ${Math.round(b.dungKhungMs)} ms (${b.giaiDoanDung}) | ${b.loi === undefined ? (dat ? 'Đạt' : 'Chưa đạt') : `Lỗi: ${b.loi}`} |`;
  });
  return [
    `Đo máy (4.3) · ${new Date().toISOString().slice(0, 10)} · ${navigator.userAgent}`,
    `Backend: ${cauHinh.backend ?? 'không có'} · RAM: ${cauHinh.ramGB ?? '?'} GB · CPU: ${cauHinh.soLoiCpu ?? '?'} luồng · GPU: ${cauHinh.khaNang.gpu ? 'có' : 'không'}`,
    `Ngưỡng tạm (P61): xong trong ${NGUONG_THOI_GIAN_MS / 1000} s, khung đứng lâu nhất ≤ ${NGUONG_DUNG_KHUNG_MS} ms`,
    '',
    '| Bước | Thời gian | Khung đứng lâu nhất (lúc đang) | Kết quả |',
    '| --- | --- | --- | --- |',
    ...dong,
  ].join('\n');
}

export function khoiTaoDoMay(): void {
  const kq = lay('kq-do-may');
  const chu = lay('chu-do-may');
  let dangChay = false;
  khiBam('do-may', kq, async () => {
    if (dangChay) return 'Đang đo, chờ lượt này xong.';
    dangChay = true;
    try {
      const ketQua = await doHet((c) => (chu.textContent = c));
      chu.textContent = ketQua;
      return 'Đo xong. Chép đoạn chữ ở trên vào docs/THU-MAY-THAT.md.';
    } finally {
      dangChay = false;
    }
  });
}
