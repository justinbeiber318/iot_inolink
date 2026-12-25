/**
 * Trang Nghe của trang test (việc 2F.1, 2F.2, 2F.3): bật micro (từ chối quyền thì hiện câu của `loiMicro`), lớp
 * "Tiếng ồn nền" có sẵn không xóa được, thêm lớp, ghi mẫu 1 giây hay 8 mẫu liền, tải nhiều file vào từng lớp,
 * xem hình sóng và nghe lại mẫu 16 kHz, kiểm tra dữ liệu, huấn luyện bằng YAMNet (Dừng thì giữ mô hình cũ), nghe
 * thử liên tục bằng micro hay nghe thử từng giây của file, có ngưỡng tin cậy (2F.4); tự lưu lớp và mẫu trên máy, xuất và nhập
 * file .hlm (2F.5). Trang test tự mở micro (thư viện
 * không mở). Tên lớp và tên file hiện bằng textContent.
 */
import {
  batDauNgheThu,
  docFileHlm,
  doiTenLopAm,
  ghiMauAm,
  giaiPhongMoHinhNghe,
  huanLuyenNghe,
  kiemTraDuLieuNghe,
  laLopNen,
  LoiHuanLuyenMay,
  loiMicro,
  moduleNghe,
  ngheThu,
  nhanNhieuTepAm,
  songAm,
  taoBoTuLuuNghe,
  taoDuLieuNghe,
  taoFileHlm,
  taoHatGiong,
  themLopAm,
  themMauAm,
  xoaHetMauLop,
  xoaLopAm,
  xoaMauAm,
  type BoTuLuuNghe,
  type DuLieuNghe,
  type KetQuaNgheThu,
  type KhoBai,
  type MoHinhNghe,
  type NgheThuLienTuc,
} from '@huan-luyen-may/thu-vien';
import { chay, docTep, khiBam, lay, taiVe, tao } from './giao-dien.js';

/** Trang Nghe dùng chung kho bài của trang Kho bài (main.ts), như trang Nhìn. */
export interface KetNoiKhoNghe {
  khoHienTai(): KhoBai | undefined;
  /** Mở kho vùng đang gõ ở trang Kho bài nếu chưa mở. */
  moKhoNeuChua(): Promise<KhoBai>;
  capNhatNhan(): void;
  sauKhiXuat(url: string, banSuaLucXuat: number | undefined): Promise<unknown>;
}

const TAN_SO_MAU = 16_000;
const SO_COT_SONG = 160;
const CAO_SONG = 36;
const SO_MAU_GHI_LIEN = 8;

let duLieu: DuLieuNghe = taoDuLieuNghe();
let luongMicro: MediaStream | undefined;
let dungGhi: AbortController | undefined;
let dungDoc: AbortController | undefined;
let nguCanhPhat: AudioContext | undefined;
let dungHoc: AbortController | undefined;
let moHinh: MoHinhNghe | undefined;
const hatGiong = taoHatGiong();
let ngheLienTuc: NgheThuLienTuc | undefined;
/** Bấm tắt lúc micro đang mở cho nghe thử: lời mở về sau đó thì dừng ngay. */
let dungMoNghe: AbortController | undefined;
/** Tăng mỗi lần Xóa hết hay Kết thúc: việc chờ lâu về sau đó thì bỏ kết quả. */
let lanXoa = 0;
/** Tăng mỗi lần tắt micro: lời xin quyền micro về sau đó thì tắt luồng ngay. */
let lanMicro = 0;
/** Có khi học sinh bấm Bắt đầu bài mới hay Lấy lại mẫu (2F.5): mỗi thay đổi lớp, mẫu đều tự lưu. */
let boLuu: BoTuLuuNghe | undefined;
/** Lần tự lưu gần nhất (không bao giờ bị từ chối). Đổi bộ tự lưu thì chờ lần này xong, để hai bộ không ghi chồng. */
let dangLuu: Promise<void> = Promise.resolve();
let ketNoi: KetNoiKhoNghe | undefined;
/** Tăng mỗi lần bấm Bắt đầu mới hay Lấy lại: bấm chồng thì chỉ lượt sau bật tự lưu, không có hai bộ cùng ghi. */
let lanDoiBo = 0;

function ghiTrangThaiLuu(chu: string): void {
  lay('nghe-trang-thai-luu').textContent = chu;
}

/** Đổi lớp và mẫu: vẽ lại và tự lưu trên máy (P66). */
function datDuLieu(moi: DuLieuNghe): void {
  duLieu = moi;
  veLop();
  const bo = boLuu;
  if (bo === undefined) return;
  const soMau = moi.reduce((n, l) => n + l.mau.length, 0);
  ghiTrangThaiLuu('Đang lưu…');
  dangLuu = bo.luu(moi).then(
    () => {
      if (boLuu === bo) ghiTrangThaiLuu(`Đã lưu trên máy: ${moi.length} lớp, ${soMau} mẫu`);
      ketNoi?.capNhatNhan();
    },
    (loi: unknown) => {
      if (boLuu === bo) ghiTrangThaiLuu(`Chưa lưu được: ${loi instanceof LoiHuanLuyenMay ? `${loi.ma} ${loi.thongBao}` : 'lỗi lạ'}`);
    },
  );
}

function ketQua(): HTMLElement {
  return lay('kq-nghe');
}

function capNhatNutMicro(): void {
  lay<HTMLButtonElement>('nghe-bat-micro').textContent = luongMicro ? 'Tắt micro' : 'Bật micro';
}

function nguongDangChon(): number {
  return Number(lay<HTMLInputElement>('nghe-nguong').value) / 100;
}

function capNhatNutNgheThu(): void {
  lay<HTMLButtonElement>('nghe-bat-nghe-thu').textContent = ngheLienTuc || dungMoNghe ? 'Tắt nghe thử' : 'Bật nghe thử';
}

/** Dừng nghe thử liên tục (nếu có); xong khi lượt đang dở đã trả và micro của vòng đã đóng. */
async function dungNgheThu(): Promise<void> {
  dungMoNghe?.abort();
  dungMoNghe = undefined;
  const t = ngheLienTuc;
  ngheLienTuc = undefined;
  capNhatNutNgheThu();
  await t?.dung();
}

/** Vẽ % từng lớp và câu kết luận theo ngưỡng (BR-N06). Tên lớp hiện bằng textContent. */
function veKetQuaThu(kq: KetQuaNgheThu, tenLop: readonly string[]): void {
  const o = lay('nghe-ket-qua-thu');
  const dau = kq.phanTram[kq.lopDungDau] ?? 0;
  const cau = kq.vuotNguong ? `Máy nghe thấy: ${kq.tenLopDungDau} (${dau.toFixed(0)}%)` : `Máy chưa chắc chắn (cao nhất ${kq.tenLopDungDau} ${dau.toFixed(0)}%)`;
  o.replaceChildren(tao('p', cau));
  tenLop.forEach((ten, i) => {
    const hang = tao('div', undefined, { class: 'hang' });
    hang.append(tao('progress', undefined, { max: '100', value: String(kq.phanTram[i] ?? 0) }), tao('span', `${ten}: ${(kq.phanTram[i] ?? 0).toFixed(1)}%`));
    o.append(hang);
  });
}

function tatMicro(): void {
  void dungNgheThu();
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

/**
 * Đổi dữ liệu rồi vẽ lại. Lỗi của thư viện (tên trùng, xóa lớp nền…) hiện ở ô kết quả. Dừng lượt ghi, lượt đọc
 * file đang chạy trước, để mẫu không vào nhầm lớp sau khi đổi tên hay xóa.
 */
function doi(viec: () => DuLieuNghe): void {
  dungGhi?.abort();
  dungDoc?.abort();
  chay(ketQua(), () => {
    datDuLieu(viec());
    return Promise.resolve(undefined);
  });
}

/** Ghi `soMau` mẫu 1 giây liền nhau vào lớp có tên `ten` (tìm lại theo tên vì danh sách có thể đổi). */
function ghiVaoLop(ten: string, soMau: number): void {
  chay(ketQua(), async () => {
    if (!luongMicro) throw new Error('Bấm Bật micro trước (Bước 0).');
    dungGhi?.abort();
    const dung = new AbortController();
    dungGhi = dung;
    const lan = lanXoa;
    const tienDo = lay<HTMLProgressElement>('nghe-tien-do');
    const luong = luongMicro;
    try {
      for (let k = 0; k < soMau; k++) {
        lay('nghe-trang-thai-ghi').textContent = `Đang ghi mẫu ${k + 1}/${soMau} cho lớp ${ten}…`;
        tienDo.value = 0;
        const m = await ghiMauAm(luong, { tinHieuDung: dung.signal, khiTienTrien: (t) => (tienDo.value = t) });
        if (lan !== lanXoa || dung.signal.aborted) return undefined;
        const chiSo = duLieu.findIndex((l) => l.ten === ten);
        if (chiSo < 0) return 'Lớp đã bị xóa trong lúc ghi';
        datDuLieu(themMauAm(duLieu, chiSo, [m]));
      }
      return `Đã ghi ${soMau} mẫu vào lớp ${ten}.`;
    } finally {
      // Dừng, lỗi hay xong đều xóa dòng trạng thái; lượt ghi mới đã thay chỗ thì để lượt đó tự lo.
      if (dungGhi === dung) {
        lay('nghe-trang-thai-ghi').textContent = '';
        tienDo.value = 0;
      }
    }
  });
}

function taiVaoLop(ten: string, tep: File[]): void {
  chay(ketQua(), async () => {
    dungDoc?.abort();
    const dung = new AbortController();
    dungDoc = dung;
    const lan = lanXoa;
    const kq = await nhanNhieuTepAm(tep, { tinHieuDung: dung.signal });
    if (lan !== lanXoa) return undefined;
    const chiSo = duLieu.findIndex((l) => l.ten === ten);
    if (chiSo < 0) return 'Lớp đã bị xóa trong lúc đọc file';
    datDuLieu(
      themMauAm(
        duLieu,
        chiSo,
        kq.mau.map((m) => m.mau),
      ),
    );
    return { lop: ten, soFile: tep.length, soMauMoi: kq.mau.length, fileBiBo: kq.loi, daDung: kq.daDung };
  });
}

function veLop(): void {
  const o = lay('nghe-ds-lop');
  o.replaceChildren();
  const tong = duLieu.reduce((n, l) => n + l.mau.length, 0);
  o.append(tao('p', `${duLieu.length} lớp, ${tong} mẫu. Mỗi mẫu ${TAN_SO_MAU} điểm (1 giây, 16 kHz, một kênh).`));
  duLieu.forEach((lop, i) => {
    const khung = tao('div', undefined, { class: 'the' });
    const nen = laLopNen(lop.ten);
    khung.append(tao('h3', `${lop.ten} (${lop.mau.length} mẫu)${nen ? ', lớp nền: không xóa, không đổi tên được' : ''}`));

    const hang = tao('div', undefined, { class: 'hang' });
    const nutGhi = tao('button', 'Ghi 1 giây');
    nutGhi.addEventListener('click', () => ghiVaoLop(lop.ten, 1));
    const nutGhi8 = tao('button', `Ghi ${SO_MAU_GHI_LIEN} mẫu liền`);
    nutGhi8.addEventListener('click', () => ghiVaoLop(lop.ten, SO_MAU_GHI_LIEN));
    const oTep = tao('input', undefined, { type: 'file', accept: 'audio/*,.wav,.mp3,.m4a,.ogg,.flac,.webm', multiple: '' });
    oTep.addEventListener('change', () => {
      const tep = [...(oTep.files ?? [])];
      oTep.value = '';
      if (tep.length > 0) taiVaoLop(lop.ten, tep);
    });
    const oTen = tao('input', undefined, { type: 'text', placeholder: 'Tên mới', size: '10' });
    const nutDoiTen = tao('button', 'Đổi tên');
    nutDoiTen.addEventListener('click', () => doi(() => doiTenLopAm(duLieu, i, oTen.value)));
    const nutXoaMau = tao('button', 'Xóa hết mẫu');
    nutXoaMau.addEventListener('click', () => doi(() => xoaHetMauLop(duLieu, i)));
    const nutXoaLop = tao('button', 'Xóa lớp');
    nutXoaLop.addEventListener('click', () => doi(() => xoaLopAm(duLieu, i)));
    hang.append(nutGhi, nutGhi8, oTep, oTen, nutDoiTen, nutXoaMau, nutXoaLop);
    khung.append(hang);

    const dsMau = tao('div', undefined, { class: 'hang' });
    lop.mau.forEach((m, j) => {
      const o1 = tao('span', undefined, { class: 'hang' });
      const nutNghe = tao('button', '▶');
      nutNghe.title = 'Nghe lại';
      nutNghe.addEventListener('click', () => ngheLai(m.diem));
      const nutXoa = tao('button', '✕');
      nutXoa.title = 'Xóa mẫu';
      nutXoa.addEventListener('click', () => doi(() => xoaMauAm(duLieu, i, j)));
      o1.append(tao('span', `#${j + 1}`), veSong(m.diem), nutNghe, nutXoa);
      dsMau.append(o1);
    });
    khung.append(dsMau);
    o.append(khung);
  });
}

/** Kết thúc hay Xóa hết: dừng ghi, tắt micro, về dữ liệu mới (chỉ lớp nền), bỏ mọi tiếng khỏi bộ nhớ. */
export function xoaHetNghe(): void {
  lanXoa++;
  // Bỏ tự lưu trước: kho sắp bị xóa, không ghi gì thêm (BR-S03).
  boLuu = undefined;
  ghiTrangThaiLuu('Chưa tự lưu');
  dungGhi?.abort();
  dungDoc?.abort();
  dungHoc?.abort();
  dungHoc = undefined;
  tatMicro();
  duLieu = taoDuLieuNghe();
  lay('nghe-ket-qua-thu').replaceChildren();
  lay('kq-nghe-thu').replaceChildren();
  if (moHinh !== undefined) giaiPhongMoHinhNghe(moHinh);
  moHinh = undefined;
  lay('nghe-tien-do-hoc').textContent = '';
  lay('kq-nghe-hoc').replaceChildren();
  void nguCanhPhat?.close().catch(() => {});
  nguCanhPhat = undefined;
  lay<HTMLProgressElement>('nghe-tien-do').value = 0;
  lay('nghe-trang-thai-ghi').textContent = '';
  lay('nghe-ds-loi').replaceChildren();
  veLop();
}

export function khoiTaoNghe(ketNoiKho: KetNoiKhoNghe): void {
  ketNoi = ketNoiKho;
  lay('nghe-bat-micro').addEventListener('click', () => {
    if (luongMicro) {
      dungGhi?.abort();
      tatMicro();
      return;
    }
    chay(ketQua(), async () => {
      const lan = ++lanMicro;
      let luong: MediaStream;
      try {
        // Trang không có HTTPS thì không có mediaDevices: lỗi TypeError, loiMicro báo NFR-08.
        luong = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (loi) {
        throw loiMicro(loi);
      }
      if (lan !== lanMicro) {
        for (const r of luong.getTracks()) r.stop();
        return 'Đã tắt micro trước khi bật xong';
      }
      luongMicro = luong;
      capNhatNutMicro();
      return 'Micro đã bật. Bấm "Ghi 1 giây" hay "Ghi 8 mẫu liền" ở lớp muốn ghi.';
    });
  });

  lay('nghe-dung-ghi').addEventListener('click', () => {
    dungGhi?.abort();
    dungDoc?.abort();
  });

  lay('nghe-them-lop').addEventListener('click', () => {
    const o = lay<HTMLInputElement>('nghe-ten-lop');
    // Đọc tên trước khi xóa ô: `doi` chạy việc ở nhịp sau, lúc đó ô đã trống.
    const ten = o.value;
    doi(() => themLopAm(duLieu, ten));
    o.value = '';
  });

  lay('nghe-kiem-tra').addEventListener('click', () => {
    const loi = kiemTraDuLieuNghe(duLieu);
    const o = lay('nghe-ds-loi');
    o.replaceChildren(
      loi.length === 0 ? tao('p', 'Dữ liệu đủ để huấn luyện.') : tao('p', `${loi.length} lỗi:`),
    );
    const ds = tao('ul');
    for (const l of loi) ds.append(tao('li', `${l.ma}: ${l.thongBao}`));
    o.append(ds);
  });

  lay('nghe-huan-luyen').addEventListener('click', () => {
    chay(lay('kq-nghe-hoc'), async () => {
      // Kiểm tra trước để hiện đủ lỗi một lượt (UC-K1); huấn luyện vẫn tự kiểm tra lại.
      const loi = kiemTraDuLieuNghe(duLieu);
      if (loi.length > 0) return { hopLe: false, loi };
      dungHoc?.abort();
      const dieuKhien = new AbortController();
      dungHoc = dieuKhien;
      const lan = lanXoa;
      const tienDo = lay('nghe-tien-do-hoc');
      const batDau = performance.now();
      const moi = await huanLuyenNghe(duLieu, {
        hatGiong,
        tinHieuDung: dieuKhien.signal,
        khiTienTrien: (p) => {
          tienDo.textContent = p.moTa;
        },
        khiChuyenBackend: (tu, sang) => {
          tienDo.textContent = `Backend ${tu} hỏng, chuyển sang ${sang} và học lại từ đầu`;
        },
      }).catch((e: unknown) => {
        // Đã Xóa hết hay Kết thúc: không ghi lỗi vào ô vừa xóa.
        if (lan !== lanXoa) return undefined;
        if (dungHoc === dieuKhien) tienDo.textContent = 'Đã dừng hoặc lỗi: giữ mô hình cũ';
        throw e;
      });
      if (moi === undefined) return undefined;
      // Bị lượt mới thay hay đã Kết thúc, Xóa hết: bỏ mô hình này, giữ mô hình đang có (quy tắc 6).
      if (lan !== lanXoa || dungHoc !== dieuKhien) {
        giaiPhongMoHinhNghe(moi);
        return 'Lượt học này đã bị thay hoặc đã xóa: bỏ kết quả';
      }
      // Mô hình cũ sắp bị giải phóng: dừng nghe thử trước (quy tắc 6).
      // Lặp: học sinh có thể bấm Bật nghe thử (trên mô hình cũ) trong lúc đang chờ dừng.
      while (ngheLienTuc || dungMoNghe) await dungNgheThu();
      if (lan !== lanXoa || dungHoc !== dieuKhien) {
        giaiPhongMoHinhNghe(moi);
        return 'Lượt học này đã bị thay hoặc đã xóa: bỏ kết quả';
      }
      if (moHinh !== undefined) giaiPhongMoHinhNghe(moHinh);
      moHinh = moi;
      tienDo.textContent = `Học xong, độ chính xác trên mẫu đã ghi ${(moi.doChinhXac * 100).toFixed(0)}%.`;
      return {
        backend: moi.backend,
        doChinhXac: moi.doChinhXac,
        matMatDau: moi.matMat[0],
        matMatCuoi: moi.matMat.at(-1),
        tenLop: moi.tenLop,
        thoiGianMs: Math.round(performance.now() - batDau),
      };
    });
  });

  lay('nghe-dung-hoc').addEventListener('click', () => dungHoc?.abort());

  lay('nghe-bat-nghe-thu').addEventListener('click', () => {
    if (ngheLienTuc || dungMoNghe) {
      void dungNgheThu();
      return;
    }
    chay(lay('kq-nghe-thu'), async () => {
      const m = moHinh;
      if (m === undefined) return 'Chưa có mô hình: huấn luyện ở Bước 2 trước';
      if (luongMicro === undefined) return 'Chưa bật micro: bấm "Bật micro" ở Bước 0 trước';
      const mo = new AbortController();
      dungMoNghe = mo;
      capNhatNutNgheThu();
      const tay = await batDauNgheThu(m, luongMicro, {
        nguongTinCay: nguongDangChon(),
        tinHieuDung: mo.signal,
        khiCoKetQua: (kq) => veKetQuaThu(kq, m.tenLop),
        khiLoi: (loi) => {
          ngheLienTuc = undefined;
          capNhatNutNgheThu();
          lay('kq-nghe-thu').replaceChildren(tao('p', `${loi.ma}: ${loi.thongBao}`));
        },
      })
        .catch((e: unknown) => {
          // Bấm tắt, Xóa hết lúc micro đang mở: không ghi lỗi vào ô vừa xóa.
          if (mo.signal.aborted) return undefined;
          throw e;
        })
        .finally(() => {
          if (dungMoNghe === mo) dungMoNghe = undefined;
          capNhatNutNgheThu();
        });
      if (tay === undefined) return undefined;
      // Bị tắt, Xóa hết hay mô hình mới thay trong lúc đang mở: dừng ngay.
      if (mo.signal.aborted || moHinh !== m) {
        await tay.dung();
        return undefined;
      }
      ngheLienTuc = tay;
      capNhatNutNgheThu();
      return 'Đang nghe thử. Bấm "Tắt nghe thử" để dừng; đổi ngưỡng thì tắt rồi bật lại.';
    });
  });

  const tepThu = lay<HTMLInputElement>('nghe-tep-thu');
  tepThu.addEventListener('change', () => {
    const tep = tepThu.files === null ? [] : [...tepThu.files];
    tepThu.value = '';
    chay(lay('kq-nghe-thu'), async () => {
      const m = moHinh;
      if (m === undefined) return 'Chưa có mô hình: huấn luyện ở Bước 2 trước';
      if (tep.length === 0) return undefined;
      const lan = lanXoa;
      const nguong = nguongDangChon();
      const kq = await nhanNhieuTepAm(tep);
      const tungGiay = [];
      for (const [i, x] of kq.mau.entries()) {
        if (lan !== lanXoa || moHinh !== m) return undefined;
        const k = await ngheThu(m, x.mau, nguong).catch((e: unknown) => {
          // Xóa hết, Kết thúc hay học lại giữa chừng (mô hình đã giải phóng): không ghi gì vào ô vừa xóa.
          if (lan !== lanXoa || moHinh !== m) return undefined;
          throw e;
        });
        if (k === undefined || lan !== lanXoa || moHinh !== m) return undefined;
        if (i === kq.mau.length - 1) veKetQuaThu(k, m.tenLop);
        tungGiay.push(`Giây ${i + 1}: ${k.vuotNguong ? k.tenLopDungDau : 'chưa chắc chắn'} (${(k.phanTram[k.lopDungDau] ?? 0).toFixed(0)}%)`);
      }
      return { tungGiay, fileBiBo: kq.loi };
    });
  });

  lay('nghe-xoa-het').addEventListener('click', () => xoaHetNghe());

  // ---------- 2F.5: tự lưu mẫu trên máy, xuất, nhập ----------
  khiBam('nghe-bat-dau-luu', ketQua(), async () => {
    const lan = lanXoa;
    const luot = ++lanDoiBo;
    boLuu = undefined;
    ghiTrangThaiLuu('Chưa tự lưu');
    await dangLuu;
    const kho = await ketNoiKho.moKhoNeuChua();
    await kho.batDauMoi('nghe');
    if (lan !== lanXoa) return 'Đã Kết thúc trong lúc mở kho: không tự lưu';
    if (luot !== lanDoiBo) return 'Đã bấm nút khác trong lúc mở kho: bỏ lượt này';
    boLuu = taoBoTuLuuNghe(kho);
    datDuLieu(duLieu); // mẫu đang có trên trang được lưu luôn
    ketNoiKho.capNhatNhan();
    return 'Đã bắt đầu bài Nghe mới trên máy. Từ giờ thêm, xóa mẫu hay lớp đều tự lưu.';
  });

  khiBam('nghe-lay-lai', ketQua(), async () => {
    const lan = lanXoa;
    const luot = ++lanDoiBo;
    boLuu = undefined;
    ghiTrangThaiLuu('Chưa tự lưu');
    await dangLuu;
    // Lượt ghi, lượt đọc file đang dở thuộc dữ liệu cũ: dừng, để mẫu không vào bài vừa lấy lại.
    dungGhi?.abort();
    dungDoc?.abort();
    const kho = await ketNoiKho.moKhoNeuChua();
    if (kho.tinhTrang().loai === 'co-bai-cu') await kho.tiepTuc();
    const bo = taoBoTuLuuNghe(kho);
    const ket = await bo.khoiPhuc();
    if (lan !== lanXoa) return 'Đã Kết thúc trong lúc lấy lại mẫu: bỏ kết quả';
    if (luot !== lanDoiBo) return 'Đã bấm nút khác trong lúc lấy lại mẫu: bỏ lượt này';
    boLuu = bo;
    duLieu = ket.duLieu;
    veLop();
    const soMau = ket.duLieu.reduce((n, l) => n + l.mau.length, 0);
    ghiTrangThaiLuu(`Đã lấy lại từ máy: ${ket.duLieu.length} lớp, ${soMau} mẫu`);
    ketNoiKho.capNhatNhan();
    return { soLop: ket.duLieu.length, soMau, soMauHong: ket.soMauHong };
  });

  khiBam('nghe-xuat', lay('kq-nghe-xuat'), async () => {
    const m = moHinh;
    if (m === undefined) return 'Chưa có mô hình: huấn luyện ở Bước 2 hay nhập file trước';
    const kho = ketNoiKho.khoHienTai();
    const banSuaLucXuat = kho?.tinhTrang().loai === 'dang-mo' ? kho.banSua() : undefined;
    const file = await taoFileHlm({ chucNang: 'nghe', goi: await moduleNghe.dongGoiMoHinh(m) });
    const url = taiVe(file, 'bai-nghe.hlm');
    return { kichThuocByte: file.length, tenLop: m.tenLop, khoBai: await ketNoiKho.sauKhiXuat(url, banSuaLucXuat) };
  });

  const tepNhap = lay<HTMLInputElement>('nghe-nhap');
  tepNhap.addEventListener('change', () => {
    chay(lay('kq-nghe-xuat'), async () => {
      if (tepNhap.files?.length !== 1) return undefined;
      const lan = lanXoa;
      const { duLieu: noiDung } = await docTep(tepNhap);
      tepNhap.value = '';
      const ket = await docFileHlm(noiDung, { chucNang: 'nghe' });
      const moi = await moduleNghe.moGoiMoHinh(ket.goi);
      // Mô hình cũ sắp bị giải phóng: dừng nghe thử trước (lặp: có thể bấm Bật nghe thử trong lúc chờ).
      while (ngheLienTuc || dungMoNghe) await dungNgheThu();
      // Kết thúc trong lúc nhập: bỏ mô hình mới (quy tắc 6).
      if (lan !== lanXoa) {
        moduleNghe.giaiPhong(moi);
        return 'Đã Kết thúc trong lúc nhập: bỏ mô hình';
      }
      // Lượt học đang chạy không được thay mô hình vừa nhập.
      dungHoc?.abort();
      dungHoc = undefined;
      if (moHinh !== undefined) giaiPhongMoHinhNghe(moHinh);
      moHinh = moi;
      lay('nghe-tien-do-hoc').textContent = `Đã nhập mô hình ${moi.tenLop.join(', ')}. Sang bước 3 để nghe thử.`;
      return { tenLop: moi.tenLop, doChinhXac: moi.doChinhXac, coMau: ket.manifest.hasSamples };
    });
  });

  capNhatNutMicro();
  veLop();
}
