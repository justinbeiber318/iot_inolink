/**
 * Trang Nhìn của trang test (việc 2D.1, 2D.2, 2D.3): tải nhiều ảnh hoặc chụp webcam, xem ảnh 224×224 thư viện đã cắt,
 * xem ảnh nào bị bỏ và vì sao; nạp MobileNet, rút đặc trưng, xem ảnh nào giống ảnh đầu. Thẻ 2D.3 đi theo 3 bước:
 * tạo lớp và thêm ảnh ngay trong khung từng lớp, huấn luyện (có Dừng, giữ mô hình cũ), nhìn thử ảnh hay webcam. Trang test tự mở camera (thư viện không mở). Tên file hiện bằng textContent.
 */
import {
  backendDangDung,
  batDauNhinThu,
  giaiPhongMoHinhNhin,
  huanLuyenNhin,
  kiemTraDuLieuNhin,
  LoiHuanLuyenMay,
  loiCamera,
  nhinThu,
  taoHatGiong,
  themAnh,
  themLopAnh,
  xoaLopAnh,
  type DuLieuNhin,
  type KetQuaNhinThu,
  type MoHinhNhin,
  type NhinThuLienTuc,
  MO_HINH_NEN_ANH,
  napMoHinhNen,
  nhanKhungHinh,
  nhanNhieuTepAnh,
  nhuongLuot,
  rutDacTrungAnh,
  type AnhVuong,
  type LoiDuLieu,
} from '@huan-luyen-may/thu-vien';
import { chay, khiBam, lay, tao } from './giao-dien.js';

let anhDaNhan: { ten: string; anh: AnhVuong }[] = [];
let luongCamera: MediaStream | undefined;
let dungDoc: AbortController | undefined;
let dungRut: AbortController | undefined;
/** Tăng mỗi lần Xóa hết hay Kết thúc: việc chờ lâu về sau đó thì bỏ kết quả. */
let lanXoa = 0;
/** Tăng mỗi lần tắt camera: lời xin quyền camera về sau đó thì tắt luồng ngay. */
let lanCamera = 0;
let dangBatCamera = false;

let duLieu: DuLieuNhin = [];
let moHinh: MoHinhNhin | undefined;
let dungHoc: AbortController | undefined;
let nhinLienTuc: NhinThuLienTuc | undefined;
const hatGiong = taoHatGiong();

function canMoHinh(): MoHinhNhin {
  if (moHinh === undefined) throw new LoiHuanLuyenMay({ ma: 'UC-H4', thongBao: 'Chưa có mô hình: hãy huấn luyện trước.' });
  return moHinh;
}

function veLop(): void {
  const khung = lay('nhin-ds-lop');
  khung.replaceChildren();
  if (duLieu.length === 0) {
    khung.append(tao('p', 'Chưa có lớp nào: gõ tên rồi bấm Thêm lớp.', { class: 'ghi-chu' }));
    return;
  }
  const kqLop = lay('kq-nhin-lop');
  for (const lop of duLieu) {
    const the = tao('div', undefined, { class: 'the' });
    // Ảnh của lớp nào thì thêm ngay ở khung lớp đó. Tìm lớp lại theo tên (tên không trùng) lúc ảnh về.
    const chonTep = tao('input', undefined, { type: 'file', multiple: '', accept: 'image/*' });
    chonTep.addEventListener('change', () => {
      const tep = chonTep.files;
      chay(kqLop, () => themAnhTuTep(lop.ten, tep));
    });
    const chup = tao('button', 'Chụp 8 ảnh bằng webcam');
    chup.addEventListener('click', () => chay(kqLop, () => chupVaoLop(lop.ten)));
    const xoa = tao('button', 'Xóa lớp');
    xoa.addEventListener('click', () => {
      const i = duLieu.findIndex((l) => l.ten === lop.ten);
      if (i >= 0) duLieu = xoaLopAnh(duLieu, i);
      veLop();
    });
    const nhanTep = tao('label', 'Thêm ảnh từ máy (chọn được nhiều) ');
    nhanTep.append(chonTep);
    const dong = tao('div', undefined, { class: 'hang' });
    dong.append(tao('strong', `${lop.ten}: ${lop.anh.length} ảnh`), nhanTep, chup, xoa);
    const luoi = tao('div', undefined, { class: 'luoi-anh' });
    for (const a of lop.anh.slice(0, 12)) luoi.append(veAnh(a));
    if (lop.anh.length > 12) luoi.append(tao('span', `… và ${lop.anh.length - 12} ảnh nữa`, { class: 'ghi-chu' }));
    the.append(dong, luoi);
    khung.append(the);
  }
}

/** Đọc nhiều ảnh một lúc vào lớp tên `tenLop`. Ảnh lỗi bị bỏ, báo tên file (luồng 2b). */
async function themAnhTuTep(tenLop: string, tep: FileList | null): Promise<unknown> {
  if (tep === null || tep.length === 0) return undefined;
  const lan = lanXoa;
  const ket = await nhanNhieuTepAnh(tep, {
    khiTienTrien: (p) => {
      lay('nhin-tien-do-lop').textContent = `${p.moTa} ${p.buoc}/${p.tongBuoc}`;
    },
  });
  if (lan !== lanXoa) return 'Đã xóa trong lúc đọc ảnh: bỏ kết quả';
  const chiSo = duLieu.findIndex((l) => l.ten === tenLop);
  if (chiSo < 0) return 'Lớp đã bị xóa trong lúc đọc ảnh: bỏ kết quả';
  duLieu = themAnh(duLieu, chiSo, ket.anh.map((a) => a.anh));
  veLop();
  return ket.loi.length === 0
    ? `Đã thêm ${ket.anh.length} ảnh vào lớp ${tenLop}`
    : { lop: tenLop, soAnhThem: ket.anh.length, soAnhBo: ket.loi.length, anhBiBo: tomTatLoi(ket.loi) };
}

/** Như bấm giữ nút chụp: 8 khung, mỗi khung cách 200 ms. Camera chưa bật thì tự bật. */
async function chupVaoLop(tenLop: string): Promise<string> {
  await batCamera();
  const video = lay<HTMLVideoElement>('nhin-video');
  const lan = lanXoa;
  const loat = [];
  for (let i = 0; i < 8; i++) {
    lay('nhin-tien-do-lop').textContent = `Đang chụp ${i + 1}/8 vào lớp ${tenLop}`;
    loat.push(nhanKhungHinh(video));
    await new Promise((r) => setTimeout(r, 200));
    if (lan !== lanXoa) return 'Đã xóa trong lúc chụp: bỏ ảnh';
  }
  lay('nhin-tien-do-lop').textContent = '';
  const chiSo = duLieu.findIndex((l) => l.ten === tenLop);
  if (chiSo < 0) return 'Lớp đã bị xóa trong lúc chụp: bỏ ảnh';
  duLieu = themAnh(duLieu, chiSo, loat);
  veLop();
  return `Đã chụp 8 ảnh vào lớp ${tenLop}`;
}

/** Bật camera nếu chưa bật. Lỗi xin quyền thành lỗi có mã (luồng 2a). */
async function batCamera(): Promise<void> {
  if (luongCamera !== undefined) return;
  if (dangBatCamera) throw new LoiHuanLuyenMay({ ma: 'UC-H2', thongBao: 'Camera đang bật, chờ một chút rồi bấm lại.' });
  const lan = lanCamera;
  dangBatCamera = true;
  let luong: MediaStream;
  try {
    luong = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  } catch (loi) {
    throw loiCamera(loi);
  } finally {
    dangBatCamera = false;
  }
  // Bấm Tắt camera, Xóa hết hay Kết thúc trong lúc chờ quyền: tắt luồng vừa có, không để camera sáng.
  if (lan !== lanCamera) {
    for (const track of luong.getTracks()) track.stop();
    throw new LoiHuanLuyenMay({ ma: 'UC-H2', thongBao: 'Camera đã bị tắt trong lúc đang bật.' });
  }
  luongCamera = luong;
  const video = lay<HTMLVideoElement>('nhin-video');
  video.srcObject = luong;
  await video.play();
}

function ganNhanNutWebcam(): void {
  lay('nhin-thu-webcam').textContent = nhinLienTuc === undefined ? 'Nhìn thử bằng webcam' : 'Dừng nhìn thử webcam';
}

function tomTatNhinThu(kq: KetQuaNhinThu, tenLop: readonly string[]): string {
  const dau = kq.phanTram[kq.lopDungDau] ?? 0;
  const cau = kq.vuotNguong ? `Máy thấy: ${kq.tenLopDungDau} (${dau.toFixed(1)}%)` : `Máy chưa chắc chắn (cao nhất ${kq.tenLopDungDau} ${dau.toFixed(1)}%)`;
  return `${cau} | ${tenLop.map((t, i) => `${t} ${(kq.phanTram[i] ?? 0).toFixed(1)}%`).join(' · ')}`;
}

function nguongDangChon(): number {
  // Ô để trống thì dùng ngưỡng mặc định 80% (BR-H05), không thành 0%.
  const chu = lay<HTMLInputElement>('nhin-nguong').value.trim();
  return chu === '' ? 0.8 : Number(chu) / 100;
}

async function dungNhinLienTuc(): Promise<void> {
  const v = nhinLienTuc;
  nhinLienTuc = undefined;
  ganNhanNutWebcam();
  await v?.dung();
}

/** Vẽ ảnh RGB 224×224 lên một canvas nhỏ để xem. */
function veAnh(anh: AnhVuong): HTMLCanvasElement {
  const canvas = tao('canvas', undefined, { width: String(anh.canh), height: String(anh.canh), class: 'anh-nho' });
  const nguCanh = canvas.getContext('2d');
  if (nguCanh === null) return canvas;
  const anhRgba = nguCanh.createImageData(anh.canh, anh.canh);
  for (let i = 0, j = 0; i < anh.diem.length; i += 3, j += 4) {
    anhRgba.data[j] = anh.diem[i]!;
    anhRgba.data[j + 1] = anh.diem[i + 1]!;
    anhRgba.data[j + 2] = anh.diem[i + 2]!;
    anhRgba.data[j + 3] = 255;
  }
  nguCanh.putImageData(anhRgba, 0, 0);
  return canvas;
}

function veDanhSach(): void {
  const khung = lay('nhin-ds-anh');
  khung.replaceChildren();
  if (anhDaNhan.length === 0) {
    khung.append(tao('span', 'Chưa có ảnh.', { class: 'ghi-chu' }));
    return;
  }
  for (const { ten, anh } of anhDaNhan) {
    const o = tao('figure', undefined, { class: 'o-anh' });
    o.append(veAnh(anh), tao('figcaption', ten));
    khung.append(o);
  }
}

function tomTatLoi(loi: readonly LoiDuLieu[]): string[] {
  return loi.map((l) => `${l.ma}: ${l.thongBao}`);
}

/** Độ giống hai dãy đặc trưng (cosin), từ 0 đến 1 với đặc trưng MobileNet (đều không âm). */
function doGiong(a: Float32Array, b: Float32Array): number {
  let tich = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    tich += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return na === 0 || nb === 0 ? 0 : tich / Math.sqrt(na * nb);
}

function tatCamera(): void {
  lanCamera++;
  for (const track of luongCamera?.getTracks() ?? []) track.stop();
  luongCamera = undefined;
  lay<HTMLVideoElement>('nhin-video').srcObject = null;
  lay<HTMLVideoElement>('nhin-video-thu').srcObject = null;
}

/** Xóa ảnh đã nhận, dừng việc đọc ảnh và tắt camera. Gọi khi Kết thúc bài. */
export async function xoaHetNhin(): Promise<void> {
  lanXoa++;
  dungDoc?.abort();
  dungRut?.abort();
  dungHoc?.abort();
  tatCamera();
  anhDaNhan = [];
  duLieu = [];
  veDanhSach();
  veLop();
  await dungNhinLienTuc();
  if (moHinh !== undefined) giaiPhongMoHinhNhin(moHinh);
  moHinh = undefined;
}

export function khoiTaoNhin(): void {
  const kq = lay('kq-nhin');
  veDanhSach();

  khiBam('nhin-doc-tep', kq, async () => {
    const tep = lay<HTMLInputElement>('nhin-tep').files;
    if (tep === null || tep.length === 0) return 'Chưa chọn ảnh';
    const lan = lanXoa;
    dungDoc?.abort();
    const dieuKhien = new AbortController();
    dungDoc = dieuKhien;
    const batDau = performance.now();
    const ket = await nhanNhieuTepAnh(tep, {
      tinHieuDung: dieuKhien.signal,
      khiTienTrien: (p) => {
        lay('nhin-tien-do').textContent = `${p.moTa} ${p.buoc}/${p.tongBuoc}`;
      },
    });
    if (lan !== lanXoa) return 'Đã xóa trong lúc đọc: bỏ kết quả';
    // Bấm Đọc ảnh lần nữa thì lượt này bị thay: bỏ kết quả, tránh ảnh trùng.
    if (dungDoc !== dieuKhien) return 'Lượt đọc này đã bị lượt mới thay: bỏ kết quả';
    anhDaNhan = [...anhDaNhan, ...ket.anh.map((a) => ({ ten: a.tenTep, anh: a.anh }))];
    veDanhSach();
    return {
      soAnhNhan: ket.anh.length,
      soAnhBo: ket.loi.length,
      daDung: ket.daDung,
      thoiGianMs: Math.round(performance.now() - batDau),
      anhBiBo: tomTatLoi(ket.loi),
    };
  });

  khiBam('nhin-dung', kq, () => {
    dungDoc?.abort();
    return Promise.resolve(undefined);
  });

  khiBam('nhin-bat-camera', kq, async () => {
    if (luongCamera !== undefined) return 'Camera đang bật';
    await batCamera();
    return 'Đã bật camera';
  });

  khiBam('nhin-tat-camera', kq, () => {
    tatCamera();
    return Promise.resolve('Đã tắt camera');
  });

  khiBam('nhin-chup', kq, () => {
    const video = lay<HTMLVideoElement>('nhin-video');
    const batDau = performance.now();
    const anh = nhanKhungHinh(video);
    anhDaNhan = [...anhDaNhan, { ten: `webcam ${anhDaNhan.length + 1}`, anh }];
    veDanhSach();
    return Promise.resolve({ khungGoc: `${video.videoWidth}×${video.videoHeight}`, thoiGianMs: Math.round(performance.now() - batDau) });
  });

  khiBam('nhin-nap-mobilenet', kq, async () => {
    const batDau = performance.now();
    const tt = await napMoHinhNen(MO_HINH_NEN_ANH, {
      khiCoTienTrien: (p) => {
        lay('nhin-tien-do-dt').textContent = `${p.moTa} ${p.buoc}/${p.tongBuoc}`;
      },
    });
    return { ...tt, thoiGianMs: Math.round(performance.now() - batDau) };
  });

  khiBam('nhin-rut-dac-trung', kq, async () => {
    if (anhDaNhan.length === 0) return 'Chưa có ảnh: hãy tải ảnh hoặc chụp webcam trước';
    const lan = lanXoa;
    dungRut?.abort();
    const dieuKhien = new AbortController();
    dungRut = dieuKhien;
    const ds = anhDaNhan;
    const batDau = performance.now();
    const dacTrung = await rutDacTrungAnh(
      ds.map((a) => a.anh),
      {
        tinHieuDung: dieuKhien.signal,
        nhuongLuot,
        khiTienTrien: (p) => {
          lay('nhin-tien-do-dt').textContent = `${p.moTa} ${p.buoc}/${p.tongBuoc}`;
        },
        khiChuyenBackend: (tu, sang) => {
          lay('nhin-tien-do-dt').textContent = `Backend ${tu} hỏng, chuyển sang ${sang} và chạy lại`;
        },
      },
    );
    if (lan !== lanXoa) return 'Đã xóa trong lúc rút đặc trưng: bỏ kết quả';
    const thoiGianMs = Math.round(performance.now() - batDau);
    const dau = dacTrung[0]!;
    return {
      backend: backendDangDung(),
      soAnh: ds.length,
      thoiGianMs,
      msMoiAnh: Math.round(thoiGianMs / ds.length),
      ghiChu: 'Bấm lần nữa: ảnh đã rút không chạy lại, thời gian gần 0',
      tungAnh: ds.map((a, i) => ({
        ten: a.ten,
        soSo: dacTrung[i]!.length,
        namSoDau: Array.from(dacTrung[i]!.subarray(0, 5), (v) => Number(v.toFixed(3))),
        giongAnhDauPhanTram: Math.round(doGiong(dau, dacTrung[i]!) * 100),
      })),
    };
  });

  khiBam('nhin-dung-dt', kq, () => {
    dungRut?.abort();
    return Promise.resolve(undefined);
  });

  khiBam('nhin-xoa-het', kq, async () => {
    await xoaHetNhin();
    return 'Đã xóa hết ảnh, lớp, mô hình và tắt camera';
  });

  veLop();
  const kqLop = lay('kq-nhin-lop');

  khiBam('nhin-them-lop', kqLop, () => {
    const o = lay<HTMLInputElement>('nhin-ten-lop');
    duLieu = themLopAnh(duLieu, o.value);
    o.value = '';
    veLop();
    return Promise.resolve(`Đã thêm lớp ${duLieu.at(-1)!.ten}. Giờ thêm ảnh trong khung của lớp đó.`);
  });

  khiBam('nhin-huan-luyen', kqLop, async () => {
    // Kiểm tra trước để hiện đủ lỗi một lượt (UC-K1); huấn luyện vẫn tự kiểm tra lại.
    const loi = kiemTraDuLieuNhin(duLieu);
    if (loi.length > 0) return { hopLe: false, loi };
    dungHoc?.abort();
    const dieuKhien = new AbortController();
    dungHoc = dieuKhien;
    const lan = lanXoa;
    const batDau = performance.now();
    const moi = await huanLuyenNhin(duLieu, {
      hatGiong,
      tinHieuDung: dieuKhien.signal,
      khiTienTrien: (p) => {
        lay('nhin-tien-do-hoc').textContent = p.moTa;
      },
      khiChuyenBackend: (tu, sang) => {
        lay('nhin-tien-do-hoc').textContent = `Backend ${tu} hỏng, chuyển sang ${sang} và học lại từ đầu`;
      },
    });
    // Bị lượt mới thay hay đã Kết thúc: bỏ mô hình này, giữ mô hình đang có.
    if (lan !== lanXoa || dungHoc !== dieuKhien) {
      giaiPhongMoHinhNhin(moi);
      return 'Lượt học này đã bị thay hoặc đã xóa: bỏ kết quả';
    }
    await dungNhinLienTuc();
    // Kết thúc, Xóa hết hay lượt học mới chen vào lúc chờ dừng nhìn thử: bỏ mô hình mới (quy tắc 6).
    if (lan !== lanXoa || dungHoc !== dieuKhien) {
      giaiPhongMoHinhNhin(moi);
      return 'Lượt học này đã bị thay hoặc đã xóa: bỏ kết quả';
    }
    if (moHinh !== undefined) giaiPhongMoHinhNhin(moHinh);
    moHinh = moi;
    lay('nhin-tien-do-hoc').textContent = `Học xong, độ chính xác ${(moi.doChinhXac * 100).toFixed(0)}%. Sang bước 3 để nhìn thử.`;
    return {
      backend: moi.backend,
      doChinhXac: moi.doChinhXac,
      matMatCuoi: moi.matMat.at(-1),
      tenLop: moi.tenLop,
      thoiGianMs: Math.round(performance.now() - batDau),
    };
  });

  khiBam('nhin-dung-hoc', kqLop, () => {
    dungHoc?.abort();
    return Promise.resolve(undefined);
  });

  // Chọn ảnh xong là nhìn thử luôn, không cần bấm thêm nút.
  const tepThu = lay<HTMLInputElement>('nhin-tep-thu');
  tepThu.addEventListener('change', () => {
    const tep = tepThu.files;
    chay(kqLop, async () => {
      const m = canMoHinh();
      if (tep === null || tep.length === 0) return undefined;
      const nguong = nguongDangChon();
      const ket = await nhanNhieuTepAnh(tep);
      const tungAnh = [];
      for (const { tenTep, anh } of ket.anh) {
        tungAnh.push({ tenTep, ketQua: tomTatNhinThu(await nhinThu(m, anh, nguong), m.tenLop) });
      }
      return { soAnh: tungAnh.length, tungAnh, anhBiBo: tomTatLoi(ket.loi) };
    });
  });

  // Một nút bật/tắt nhìn thử webcam; camera chưa bật thì tự bật.
  khiBam('nhin-thu-webcam', kqLop, async () => {
    if (nhinLienTuc !== undefined) {
      await dungNhinLienTuc();
      return 'Đã dừng nhìn thử';
    }
    const m = canMoHinh();
    const lan = lanXoa;
    await batCamera();
    // Kết thúc hay học mô hình mới trong lúc chờ camera: không chạy trên mô hình cũ.
    if (lan !== lanXoa || moHinh !== m) return 'Mô hình đã đổi hoặc đã xóa: bấm Nhìn thử webcam lại';
    if (nhinLienTuc !== undefined) return 'Đang nhìn thử rồi';
    const video = lay<HTMLVideoElement>('nhin-video');
    // Hiện hình camera ngay cạnh kết quả để dễ đối chiếu (cùng một luồng, không mở camera lần hai).
    const videoThu = lay<HTMLVideoElement>('nhin-video-thu');
    videoThu.srcObject = luongCamera ?? null;
    await videoThu.play();
    if (lan !== lanXoa || moHinh !== m || nhinLienTuc !== undefined) return 'Mô hình đã đổi hoặc đã xóa: bấm Nhìn thử webcam lại';
    let soKhung = 0;
    const batDau = performance.now();
    nhinLienTuc = batDauNhinThu(m, {
      layKhung: () => nhanKhungHinh(video),
      nguongTinCay: nguongDangChon(),
      khiCoKetQua: (kq) => {
        soKhung++;
        const giay = (performance.now() - batDau) / 1000;
        lay('nhin-ket-qua-truc-tiep').textContent = `${tomTatNhinThu(kq, m.tenLop)} | ${(soKhung / giay).toFixed(1)} khung/giây`;
      },
      khiLoi: (loi) => {
        nhinLienTuc = undefined;
        ganNhanNutWebcam();
        lay('nhin-ket-qua-truc-tiep').textContent = `Dừng nhìn thử: ${loi.ma} ${loi.thongBao}`;
      },
    });
    ganNhanNutWebcam();
    return 'Đang nhìn thử bằng webcam. Bấm nút lần nữa để dừng.';
  });
}
