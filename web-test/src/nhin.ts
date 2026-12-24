/**
 * Trang Nhìn của trang test (việc 2D.1): tải nhiều ảnh hoặc chụp webcam, xem ảnh 224×224 thư viện đã cắt,
 * xem ảnh nào bị bỏ và vì sao. Trang test tự mở camera (thư viện không mở). Tên file hiện bằng textContent.
 */
import { nhanKhungHinh, nhanNhieuTepAnh, type AnhVuong, type LoiDuLieu } from '@huan-luyen-may/thu-vien';
import { khiBam, lay, tao } from './giao-dien.js';

let anhDaNhan: { ten: string; anh: AnhVuong }[] = [];
let luongCamera: MediaStream | undefined;
let dungDoc: AbortController | undefined;
/** Tăng mỗi lần Xóa hết hay Kết thúc: việc chờ lâu về sau đó thì bỏ kết quả. */
let lanXoa = 0;
/** Tăng mỗi lần tắt camera: lời xin quyền camera về sau đó thì tắt luồng ngay. */
let lanCamera = 0;
let dangBatCamera = false;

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

function tatCamera(): void {
  lanCamera++;
  for (const track of luongCamera?.getTracks() ?? []) track.stop();
  luongCamera = undefined;
  lay<HTMLVideoElement>('nhin-video').srcObject = null;
}

/** Xóa ảnh đã nhận, dừng việc đọc ảnh và tắt camera. Gọi khi Kết thúc bài. */
export function xoaHetNhin(): void {
  lanXoa++;
  dungDoc?.abort();
  tatCamera();
  anhDaNhan = [];
  veDanhSach();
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
    if (luongCamera !== undefined || dangBatCamera) return 'Camera đang bật';
    const lan = lanCamera;
    dangBatCamera = true;
    let luong: MediaStream;
    try {
      luong = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    } finally {
      dangBatCamera = false;
    }
    // Bấm Tắt camera, Xóa hết hay Kết thúc trong lúc chờ quyền: tắt luồng vừa có, không để camera sáng.
    if (lan !== lanCamera) {
      for (const track of luong.getTracks()) track.stop();
      return 'Đã tắt trong lúc bật camera';
    }
    luongCamera = luong;
    const video = lay<HTMLVideoElement>('nhin-video');
    video.srcObject = luong;
    await video.play();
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

  khiBam('nhin-xoa-het', kq, () => {
    xoaHetNhin();
    return Promise.resolve('Đã xóa hết ảnh và tắt camera');
  });
}
