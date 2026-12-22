import { strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { docFileHlm, taoFileHlm } from '../../../src/chung/hlm/index.js';
import type { GoiMoHinh } from '../../../src/chung/khuon-module.js';
import {
  chayThu,
  datO,
  luatMacDinh,
  moduleTuChoi,
  thamSoMacDinh,
  type BanCo,
  type DuLieuTuChoi,
  type LoaiO,
} from '../../../src/modules/tu-choi/index.js';

function ve(...dong: string[]): BanCo {
  const ky: Record<string, LoaiO> = { '.': 'trong', '#': 'vat-can', X: 'xe', D: 'dich' };
  return { o: dong.map((d) => [...d].map((c) => ky[c] ?? 'trong')) };
}
const BAN = ve('X.#...', '..#.#.', '..#.#.', '....#D', '.##.#.', '......');
const duLieu = (them: Partial<DuLieuTuChoi> = {}): DuLieuTuChoi => ({
  ban: BAN,
  luat: luatMacDinh(),
  thamSo: thamSoMacDinh(BAN, 11),
  ...them,
});
const dungMoi = () => new AbortController().signal;

describe('NFR-14, P2: Tự chơi theo khuôn module', () => {
  it('UC-K1: kiểm tra bàn cờ, luật, tham số trước khi học', () => {
    expect(moduleTuChoi.kiemTraDuLieu(duLieu())).toEqual({ hopLe: true, loi: [] });
    const sai = moduleTuChoi.kiemTraDuLieu(
      duLieu({ ban: ve('.....', '.....', '.....', '.....', '....D'), luat: { toiDich: Number.NaN, moiBuoc: -1, dam: -50 } }),
    );
    expect(sai.loi.map((l) => l.ma)).toEqual(['BR-C02', 'UC-C2']);
  });

  it('NFR-04: huấn luyện báo tiến độ từng lượt và dừng được', async () => {
    const buoc: number[] = [];
    const moHinh = await moduleTuChoi.huanLuyen(duLieu(), (p) => buoc.push(p.buoc), dungMoi());
    expect(buoc).toHaveLength(200);
    expect(moHinh.bangQ.gia).toHaveLength(6 * 6 * 4);
    const dk = new AbortController();
    await expect(moduleTuChoi.huanLuyen(duLieu(), (p) => p.buoc === 3 && dk.abort(), dk.signal)).rejects.toMatchObject({
      ma: 'DA-DUNG',
    });
  });

  it('dữ liệu sai thì huấn luyện từ chối bằng lỗi có mã', async () => {
    await expect(moduleTuChoi.huanLuyen(duLieu({ luat: { toiDich: 1e9, moiBuoc: -1, dam: -50 } }), () => undefined, dungMoi())).rejects.toMatchObject({
      ma: 'UC-C2',
    });
  });

  it('UC-C5: dự đoán là chạy thử trên bàn hiện tại, kèm cảnh báo khi bàn đã đổi (7a)', async () => {
    const moHinh = await moduleTuChoi.huanLuyen(duLieu(), () => undefined, dungMoi());
    const ket = await moduleTuChoi.duDoan(moHinh, BAN);
    expect(ket.luot.ketThuc).toBe('toi-dich');
    expect(ket.canhBao).toBeNull();
    const doi = await moduleTuChoi.duDoan(moHinh, datO(BAN, { hang: 5, cot: 3 }, 'vat-can'));
    expect(doi.canhBao?.ma).toBe('UC-C5');
  });

  it('P12: huấn luyện tiếp từ mô hình cũ', async () => {
    const cu = await moduleTuChoi.huanLuyen(duLieu({ thamSo: { ...thamSoMacDinh(BAN, 1), soLuot: 20 } }), () => undefined, dungMoi());
    const tiep = await moduleTuChoi.huanLuyen(duLieu({ moHinhCu: cu }), () => undefined, dungMoi());
    const tuDau = await moduleTuChoi.huanLuyen(duLieu(), () => undefined, dungMoi());
    expect([...tiep.bangQ.gia]).not.toEqual([...tuDau.bangQ.gia]); // có dùng sổ cũ làm điểm xuất phát
  });
});

describe('BR-C06, BA 8.4: xuất rồi nhập lại ở máy khác, xe chạy thử đúng như máy gốc', () => {
  it('file chứa sổ ghi nhớ kèm bàn cờ, luật, tham số và hạt giống', async () => {
    const moHinh = await moduleTuChoi.huanLuyen(duLieu(), () => undefined, dungMoi());
    const goi = await moduleTuChoi.dongGoiMoHinh(moHinh);
    expect(goi.moHinhNen).toBeNull();
    const noiDung = JSON.parse(new TextDecoder().decode(goi.tep['tu-choi.json'])) as Record<string, unknown>;
    expect(Object.keys(noiDung).sort()).toEqual(['ban', 'bangQ', 'luat', 'phienBan', 'thamSo']);
    expect(noiDung.thamSo).toMatchObject({ hatGiong: 11, soLuot: 200 });
  });

  it('P8: qua file .hlm rồi mở lại thì sổ ghi nhớ giống hệt, chạy thử giống hệt', async () => {
    const moHinh = await moduleTuChoi.huanLuyen(duLieu(), () => undefined, dungMoi());
    const file = await taoFileHlm({ chucNang: 'tu-choi', goi: await moduleTuChoi.dongGoiMoHinh(moHinh) });
    const moLai = await moduleTuChoi.moGoiMoHinh((await docFileHlm(file, { chucNang: 'tu-choi' })).goi);
    expect([...moLai.bangQ.gia]).toEqual([...moHinh.bangQ.gia]);
    expect(moLai.ban).toEqual(moHinh.ban);
    expect(chayThu(moLai.ban, moLai.bangQ, moLai.luat)).toEqual(chayThu(moHinh.ban, moHinh.bangQ, moHinh.luat));
  });

  it('P8: mô hình học hợp lệ với luật và gamma cực đoan vẫn xuất rồi mở lại được', async () => {
    const ban = ve('X.........', '..........', '..........', '..........', '..........', '..........', '..........', '..........', '..........', '.........D');
    const moHinh = await moduleTuChoi.huanLuyen(
      { ban, luat: { toiDich: 1000, moiBuoc: 1000, dam: -1000 }, thamSo: { ...thamSoMacDinh(ban, 3), gamma: 0.9999, soLuot: 5000 } },
      () => undefined,
      dungMoi(),
    );
    expect(Math.max(...moHinh.bangQ.gia)).toBeGreaterThan(1e6);
    const moLai = await moduleTuChoi.moGoiMoHinh(await moduleTuChoi.dongGoiMoHinh(moHinh));
    expect([...moLai.bangQ.gia]).toEqual([...moHinh.bangQ.gia]);
  });
});

describe('BR-X06, quy tắc 1.5: nội dung model/ của Tự chơi là không đáng tin', () => {
  const goiTu = (noiDung: unknown): GoiMoHinh => ({
    tep: { 'tu-choi.json': strToU8(typeof noiDung === 'string' ? noiDung : JSON.stringify(noiDung)) },
    tenLop: [],
    moHinhNen: null,
  });
  const hopLe = async () => JSON.parse(new TextDecoder().decode((await moduleTuChoi.dongGoiMoHinh(await moduleTuChoi.huanLuyen(duLieu(), () => undefined, dungMoi()))).tep['tu-choi.json'])) as Record<string, unknown>;

  it('mở được gói hợp lệ', async () => {
    await expect(moduleTuChoi.moGoiMoHinh(goiTu(await hopLe()))).resolves.toBeTruthy();
  });

  it.each([
    ['thiếu tệp', null],
    ['không phải JSON', '{ban'],
    ['thừa trường lạ', { them: 1 }],
    ['phiên bản lạ', { phienBan: 2 }],
    ['ô lạ trên bàn', { ban: [['xe', 'trong', 'trong', 'trong', 'trong', 'nuoc']] }],
    ['bàn quá lớn', { ban: Array.from({ length: 11 }, () => Array<string>(11).fill('trong')) }],
    ['bàn không có đích', { ban: Array.from({ length: 6 }, (_, i) => Array<string>(6).fill(i === 0 ? 'xe' : 'trong')) }],
    ['sổ ghi nhớ sai số phần tử', { bangQ: [1, 2, 3] }],
    ['sổ ghi nhớ có số vượt ngưỡng', { bangQ: Array<number>(144).fill(0).fill(2e12, 0, 1) }],
    ['sổ ghi nhớ có chữ thay vì số', { bangQ: Array<number | string>(144).fill(0).fill('Infinity', 0, 1) }],
    ['luật ngoài giới hạn', { luat: { toiDich: 1e9, moiBuoc: -1, dam: -50 } }],
    ['tham số sai', { thamSo: { soLuot: 0 } }],
  ])('từ chối: %s', async (_moTa, sua) => {
    const goc = await hopLe();
    let goi: GoiMoHinh;
    if (sua === null) goi = { tep: {}, tenLop: [], moHinhNen: null };
    else if (typeof sua === 'string') goi = goiTu(sua);
    else {
      const thamSoGoc = goc.thamSo as Record<string, unknown>;
      const moi = { ...goc, ...sua } as Record<string, unknown>;
      if ('thamSo' in sua) moi.thamSo = { ...thamSoGoc, ...(sua.thamSo as object) };
      goi = goiTu(moi);
    }
    await expect(moduleTuChoi.moGoiMoHinh(goi)).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it('tệp quá lớn bị chặn trước khi đọc JSON (kể cả khi JSON hợp lệ)', async () => {
    const json = JSON.stringify(await hopLe());
    const lon = strToU8(json + ' '.repeat(CAU_HINH.tuChoi.moHinhToiDa + 1 - json.length));
    await expect(moduleTuChoi.moGoiMoHinh({ tep: { 'tu-choi.json': lon }, tenLop: [], moHinhNen: null })).rejects.toMatchObject({
      ma: 'BR-X06',
    });
  });
});
