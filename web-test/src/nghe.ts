/**
 * Trang Nghe của trang test (việc 2F.1): bật micro, ghi mẫu 1 giây, tải nhiều file âm thanh, xem mỗi mẫu đã đổi
 * về 16 kHz một kênh (hình sóng âm, nghe lại), xem file nào bị bỏ và vì sao. Trang test tự mở micro (thư viện
 * không mở). Tên file hiện bằng textContent.
 */
import { ghiMauAm, nhanNhieuTepAm, songAm, type DoanAm } from '@huan-luyen-may/thu-vien';
import { chay, lay, tao } from './giao-dien.js';

const TAN_SO_MAU = 16_000;
const SO_COT_SONG = 200;
const CAO_SONG = 40;

let mau: { nguon: string; mau: DoanAm }[] = [];
let luongMicro: MediaStream | undefined;
let dungGhi: AbortController | undefined;
let dungDoc: AbortController | undefined;
let nguCanhPhat: AudioContext | undefined;
/** Tăng mỗi lần Xóa hết hay Kết thúc: việc chờ lâu về sau đó thì bỏ kết quả. */
let lanXoa = 0;
/** Tăng mỗi lần tắt micro: lời xin quyền micro về sau đó thì tắt luồng ngay. */
let lanMicro = 0;

function capNhatNutMicro(): void {
  lay<HTMLButtonElement>('nghe-bat-micro').textContent = luongMicro ? 'Tắt micro' : 'Bật micro';
  lay<HTMLButtonElement>('nghe-ghi').disabled = luongMicro === undefined;
}

function tatMicro(): void {
  lanMicro++;
  for (const r of luongMicro?.getTracks() ?? []) r.stop();
  luongMicro = undefined;
  capNhatNutMicro();
}

function veSong(diem: Float32Array): HTMLCanvasElement {
  const canvas = tao('canvas', undefined, { width: String(SO_COT_SONG), height: String(CAO_SONG) });
  const nguCanh = canvas.getContext('2d');
  if (nguCanh === null) return canvas;
  const { thap, cao } = songAm(diem, SO_COT_SONG);
  nguCanh.fillStyle = '#2563eb';
  for (let c = 0; c < cao.length; c++) {
    const tren = ((1 - cao[c]!) * CAO_SONG) / 2;
    const duoi = ((1 - thap[c]!) * CAO_SONG) / 2;
    nguCanh.fillRect(c, tren, 1, Math.max(1, duoi - tren));
  }
  return canvas;
}

function ngheLai(diem: Float32Array): void {
  nguCanhPhat ??= new AudioContext();
  const bo = nguCanhPhat.createBuffer(1, diem.length, TAN_SO_MAU);
  bo.copyToChannel(diem as Float32Array<ArrayBuffer>, 0);
  const nguon = nguCanhPhat.createBufferSource();
  nguon.buffer = bo;
  nguon.connect(nguCanhPhat.destination);
  nguon.start();
}

function veDanhSach(): void {
  const o = lay('nghe-ds-mau');
  o.replaceChildren();
  o.append(tao('p', `${mau.length} mẫu, mỗi mẫu ${TAN_SO_MAU} điểm (1 giây, 16 kHz, một kênh).`));
  mau.forEach((m, i) => {
    const hang = tao('div', undefined, { class: 'hang' });
    const nutNghe = tao('button', 'Nghe lại');
    nutNghe.addEventListener('click', () => ngheLai(m.mau.diem));
    const nutXoa = tao('button', 'Xóa');
    nutXoa.addEventListener('click', () => {
      mau = mau.filter((x) => x !== m);
      veDanhSach();
    });
    hang.append(tao('span', `#${i + 1} ${m.nguon} (${m.mau.diem.length} điểm)`), veSong(m.mau.diem), nutNghe, nutXoa);
    o.append(hang);
  });
}

/** Kết thúc hay Xóa hết: dừng ghi, tắt micro, bỏ mọi mẫu (tiếng của học sinh) khỏi bộ nhớ. */
export function xoaHetNghe(): void {
  lanXoa++;
  dungGhi?.abort();
  dungDoc?.abort();
  tatMicro();
  mau = [];
  void nguCanhPhat?.close().catch(() => {});
  nguCanhPhat = undefined;
  lay<HTMLProgressElement>('nghe-tien-do').value = 0;
  veDanhSach();
}

export function khoiTaoNghe(): void {
  const ketQua = lay('kq-nghe');
  const tienDo = lay<HTMLProgressElement>('nghe-tien-do');

  lay('nghe-bat-micro').addEventListener('click', () => {
    if (luongMicro) {
      dungGhi?.abort();
      tatMicro();
      return;
    }
    chay(ketQua, async () => {
      const lan = ++lanMicro;
      const luong = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (lan !== lanMicro) {
        for (const r of luong.getTracks()) r.stop();
        return 'Đã tắt micro trước khi bật xong';
      }
      luongMicro = luong;
      capNhatNutMicro();
      return 'Micro đã bật. Bấm "Ghi 1 giây".';
    });
  });

  lay('nghe-ghi').addEventListener('click', () => {
    chay(ketQua, async () => {
      if (!luongMicro) throw new Error('Bấm Bật micro trước.');
      dungGhi?.abort();
      const dung = new AbortController();
      dungGhi = dung;
      const lan = lanXoa;
      tienDo.value = 0;
      const m = await ghiMauAm(luongMicro, { tinHieuDung: dung.signal, khiTienTrien: (t) => (tienDo.value = t) });
      if (lan !== lanXoa) return undefined;
      mau.push({ nguon: 'micro', mau: m });
      veDanhSach();
      return `Đã ghi 1 mẫu. Tổng ${mau.length} mẫu.`;
    });
  });

  lay('nghe-dung-ghi').addEventListener('click', () => dungGhi?.abort());

  const oTep = lay<HTMLInputElement>('nghe-tep');
  oTep.addEventListener('change', () => {
    const tep = [...(oTep.files ?? [])];
    oTep.value = '';
    if (tep.length === 0) return;
    chay(ketQua, async () => {
      dungDoc?.abort();
      const dung = new AbortController();
      dungDoc = dung;
      const lan = lanXoa;
      const kq = await nhanNhieuTepAm(tep, { tinHieuDung: dung.signal });
      if (lan !== lanXoa) return undefined;
      for (const m of kq.mau) mau.push({ nguon: m.tenTep, mau: m.mau });
      veDanhSach();
      return { soFile: tep.length, soMauMoi: kq.mau.length, fileBiBo: kq.loi, daDung: kq.daDung };
    });
  });

  lay('nghe-xoa-het').addEventListener('click', () => xoaHetNghe());

  capNhatNutMicro();
  veDanhSach();
}
