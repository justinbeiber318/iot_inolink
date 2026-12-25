import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import { moKho, type KhoBai, type TuyChonKho } from '../../../src/chung/luu-tru/index.js';
import { doiTenLopAm, taoDuLieuNghe, themLopAm, themMauAm, xoaLopAm, xoaMauAm, type DuLieuNghe } from '../../../src/modules/nghe/du-lieu.js';
import { taoBoTuLuuNghe, KHOA_LOP_NGHE, TIEN_TO_MAU_NGHE } from '../../../src/modules/nghe/luu-tam.js';
import { duLieuBaLop, mauAm } from './mau-nghe.js';

/** Một "máy" giả: mở kho nhiều lần trên cùng IndexedDB, như tải lại trang. */
function mayGia() {
  const tuyChon: TuyChonKho = { idb: new IDBFactory() };
  const dangMo: KhoBai[] = [];
  return {
    mo: async () => {
      const kho = await moKho(undefined, tuyChon);
      dangMo.push(kho);
      return kho;
    },
    dongHet: () => dangMo.forEach((k) => k.dong()),
  };
}
let may = mayGia();
afterEach(() => {
  may.dongHet();
  may = mayGia();
  vi.restoreAllMocks();
});

async function khoNghe(): Promise<KhoBai> {
  const kho = await may.mo();
  await kho.batDauMoi('nghe');
  return kho;
}
/** Tải lại trang: đóng kho cũ, mở lại, chọn Tiếp tục. */
async function taiLai(kho: KhoBai): Promise<KhoBai> {
  kho.dong();
  const moi = await may.mo();
  await moi.tiepTuc();
  return moi;
}

const tomTat = (d: DuLieuNghe) => d.map((l) => ({ ten: l.ten, mau: l.mau.map((a) => Array.from(a.diem.subarray(0, 6))) }));
const soMauTrongKho = async (kho: KhoBai) => (await kho.cacKhoa()).filter((k) => k.startsWith(TIEN_TO_MAU_NGHE)).length;

async function loiCua(p: Promise<unknown>): Promise<LoiHuanLuyenMay> {
  try {
    await p;
  } catch (loi) {
    if (loi instanceof LoiHuanLuyenMay) return loi;
    throw loi;
  }
  throw new Error('Lẽ ra phải ném lỗi');
}

describe('P66: tải lại trang giữa chừng không mất mẫu đã ghi', () => {
  it('lưu lớp và mẫu, tải lại trang thì khôi phục đúng thứ tự lớp, thứ tự mẫu, từng số của tiếng', async () => {
    const kho = await khoNghe();
    const d = duLieuBaLop(3);
    await taoBoTuLuuNghe(kho).luu(d);

    const kho2 = await taiLai(kho);
    const ket = await taoBoTuLuuNghe(kho2).khoiPhuc();
    expect(ket.soMauHong).toBe(0);
    expect(ket.duLieu.map((l) => l.ten)).toEqual(['Tiếng ồn nền', 'Trầm', 'Cao']);
    ket.duLieu.forEach((lop, i) =>
      lop.mau.forEach((a, k) => {
        expect(a.diem).toBeInstanceOf(Float32Array);
        expect(a.diem).toEqual(d[i]!.mau[k]!.diem);
      }),
    );
  });

  it('BR-N01: bài mới chưa lưu gì thì khôi phục ra bài mới chỉ có lớp Tiếng ồn nền', async () => {
    const ket = await taoBoTuLuuNghe(await khoNghe()).khoiPhuc();
    expect(ket).toEqual({ duLieu: taoDuLieuNghe(), soMauHong: 0 });
  });

  it('chỉ ghi mẫu mới: mẫu đã lưu không ghi lại; mẫu bị xóa thì xóa khỏi máy', async () => {
    const kho = await khoNghe();
    const bo = taoBoTuLuuNghe(kho);
    let d = duLieuBaLop(2);
    await bo.luu(d);
    expect(await soMauTrongKho(kho)).toBe(6);

    const ghi = vi.spyOn(kho, 'ghi');
    d = themMauAm(d, 0, [mauAm(0, 50)]);
    await bo.luu(d);
    // Một mẫu mới và danh sách lớp, không ghi lại 6 mẫu cũ.
    expect(ghi.mock.calls.map(([k]) => (k.startsWith(TIEN_TO_MAU_NGHE) ? 'mau' : k))).toEqual(['mau', KHOA_LOP_NGHE]);

    d = xoaMauAm(d, 0, 0);
    d = xoaLopAm(d, 2);
    await bo.luu(d);
    expect(await soMauTrongKho(kho)).toBe(4);

    const ket = await taoBoTuLuuNghe(await taiLai(kho)).khoiPhuc();
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
  });

  it('đổi tên lớp, lớp rỗng cũng được lưu', async () => {
    const kho = await khoNghe();
    let d = themLopAm(duLieuBaLop(1), 'Chưa có mẫu');
    d = doiTenLopAm(d, 1, 'Còi xe');
    await taoBoTuLuuNghe(kho).luu(d);
    const ket = await taoBoTuLuuNghe(await taiLai(kho)).khoiPhuc();
    expect(ket.duLieu.map((l) => [l.ten, l.mau.length])).toEqual([
      ['Tiếng ồn nền', 1],
      ['Còi xe', 1],
      ['Cao', 1],
      ['Chưa có mẫu', 0],
    ]);
  });

  it('sau khi khôi phục, lưu tiếp không ghi lại mẫu cũ', async () => {
    const kho = await khoNghe();
    await taoBoTuLuuNghe(kho).luu(duLieuBaLop(2));
    const kho2 = await taiLai(kho);
    const bo = taoBoTuLuuNghe(kho2);
    const { duLieu } = await bo.khoiPhuc();
    const ghi = vi.spyOn(kho2, 'ghi');
    await bo.luu(duLieu);
    expect(ghi.mock.calls.map(([k]) => k)).toEqual([KHOA_LOP_NGHE]);
  });

  it('gọi lưu dồn dập: lần cuối thắng, không ghi chồng, không sót', async () => {
    const kho = await khoNghe();
    const bo = taoBoTuLuuNghe(kho);
    let d: DuLieuNghe = duLieuBaLop(1);
    const cho: Promise<void>[] = [];
    for (let i = 0; i < 5; i++) {
      d = themMauAm(d, 1, [mauAm(1, 200 + i)]);
      cho.push(bo.luu(d));
    }
    await Promise.all(cho);
    const ket = await taoBoTuLuuNghe(await taiLai(kho)).khoiPhuc();
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
  });

  it('lỗi lúc ghi (máy hết chỗ) thì báo lỗi có mã; lần lưu sau ghi lại đủ', async () => {
    const kho = await khoNghe();
    const bo = taoBoTuLuuNghe(kho);
    const d = duLieuBaLop(2);
    const ghiThat = kho.ghi.bind(kho);
    let lan = 0;
    vi.spyOn(kho, 'ghi').mockImplementation((k, v) => {
      if (++lan === 3) return Promise.reject(new LoiHuanLuyenMay({ ma: 'NFR-06', thongBao: 'Máy hết chỗ lưu bài.' }));
      return ghiThat(k, v);
    });
    expect((await loiCua(bo.luu(d))).ma).toBe('NFR-06');
    await bo.luu(d);
    const ket = await taoBoTuLuuNghe(await taiLai(kho)).khoiPhuc();
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
  });

  it('hai lần lưu liền nhau, lần ghi đầu hỏng: lần sau vẫn ghi đủ, không báo xong khi chưa ghi', async () => {
    const kho = await khoNghe();
    const bo = taoBoTuLuuNghe(kho);
    const d1 = duLieuBaLop(1);
    const d2 = themMauAm(d1, 0, [mauAm(0, 77)]);
    const ghiThat = kho.ghi.bind(kho);
    let lan = 0;
    vi.spyOn(kho, 'ghi').mockImplementation((k, v) => {
      if (++lan === 2) return Promise.reject(new LoiHuanLuyenMay({ ma: 'NFR-06', thongBao: 'Máy hết chỗ lưu bài.' }));
      return ghiThat(k, v);
    });
    // Gọi hai lần trước khi lần đầu kịp chạy: lần đầu ghi bản mới nhất (d2) và hỏng, lần sau phải ghi lại.
    const p1 = bo.luu(d1);
    const p2 = bo.luu(d2);
    expect((await loiCua(p1)).ma).toBe('NFR-06');
    await p2;
    const ket = await taoBoTuLuuNghe(await taiLai(kho)).khoiPhuc();
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d2));
  });

  it('khôi phục gọi lúc đang lưu thì chờ lưu xong: không đọc dở, không xóa nhầm mẫu vừa ghi', async () => {
    const kho = await khoNghe();
    const bo = taoBoTuLuuNghe(kho);
    const d = duLieuBaLop(2);
    const dangLuu = bo.luu(d);
    const ket = await bo.khoiPhuc();
    await dangLuu;
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
    expect(await soMauTrongKho(kho)).toBe(6);
  });

  it('cùng bộ tự lưu qua một lần Bắt đầu mới hay Kết thúc: ghi lại đủ mẫu, không trỏ tới mẫu đã bị xóa', async () => {
    const kho = await khoNghe();
    const bo = taoBoTuLuuNghe(kho);
    let d = duLieuBaLop(2);
    await bo.luu(d);
    await kho.batDauMoi('nghe');
    d = themMauAm(d, 0, [mauAm(0, 60)]);
    await bo.luu(d);
    let ket = await taoBoTuLuuNghe(await taiLai(kho)).khoiPhuc();
    expect(ket.soMauHong).toBe(0);
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));

    const kho2 = await may.mo();
    await kho2.tiepTuc();
    const bo2 = taoBoTuLuuNghe(kho2);
    await bo2.luu(d);
    await kho2.ketThuc();
    expect((await loiCua(bo2.luu(d))).ma).toBe('BR-S05');
    await kho2.batDauMoi('nghe');
    await bo2.luu(d);
    ket = await taoBoTuLuuNghe(await taiLai(kho2)).khoiPhuc();
    expect(ket.soMauHong).toBe(0);
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
  });

  it('khôi phục rồi lưu tiếp trên cùng bộ sau khi danh sách hỏng: ghi lại mẫu đã bị dọn', async () => {
    const kho = await khoNghe();
    const bo = taoBoTuLuuNghe(kho);
    const d = duLieuBaLop(1);
    await bo.luu(d);
    await kho.ghi(KHOA_LOP_NGHE, 'hỏng');
    expect((await bo.khoiPhuc()).duLieu).toEqual(taoDuLieuNghe());
    await bo.luu(d);
    const ket = await taoBoTuLuuNghe(await taiLai(kho)).khoiPhuc();
    expect(ket.soMauHong).toBe(0);
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
  });

  it('mẫu là một khúc của bộ đệm lớn hơn: chỉ ghi đúng phần của mẫu, không ghi cả bộ đệm', async () => {
    const kho = await khoNghe();
    const goc = mauAm(1, 9).diem;
    const lon = new Float32Array(goc.length + 100);
    lon.set(goc, 50);
    const d = themMauAm(taoDuLieuNghe(), 0, [{ diem: lon.subarray(50, 50 + goc.length) }]);
    await taoBoTuLuuNghe(kho).luu(d);
    const ket = await taoBoTuLuuNghe(await taiLai(kho)).khoiPhuc();
    expect(ket.soMauHong).toBe(0);
    const diem = ket.duLieu[0]?.mau[0]?.diem;
    expect(diem).toEqual(goc);
    expect(diem?.buffer.byteLength).toBe(goc.byteLength);
  });

  it('BR-S03: Kết thúc thì không còn mẫu nào trên máy', async () => {
    const kho = await khoNghe();
    await taoBoTuLuuNghe(kho).luu(duLieuBaLop(2));
    await kho.ketThuc();
    kho.dong();
    const kho2 = await may.mo();
    expect(kho2.tinhTrang()).toEqual({ loai: 'trong' });
    await kho2.batDauMoi('nghe');
    expect(await kho2.cacKhoa()).toEqual([]);
  });
});

describe('BR-S05: chỉ dùng kho của bài Nghe đang mở', () => {
  it('kho chưa mở bài hay bài của chức năng khác thì báo lỗi, không ghi', async () => {
    const chuaMo = await may.mo();
    expect((await loiCua(taoBoTuLuuNghe(chuaMo).luu([]))).ma).toBe('BR-S05');
    const khac = await may.mo();
    await khac.batDauMoi('nhin');
    expect((await loiCua(taoBoTuLuuNghe(khac).luu(duLieuBaLop(1)))).ma).toBe('BR-S05');
    expect((await loiCua(taoBoTuLuuNghe(khac).khoiPhuc())).ma).toBe('BR-S05');
    expect(await khac.cacKhoa()).toEqual([]);
  });
});

describe('dữ liệu trên máy có thể hỏng: khôi phục không tin mù', () => {
  async function khoDaLuu(): Promise<KhoBai> {
    const kho = await khoNghe();
    await taoBoTuLuuNghe(kho).luu(duLieuBaLop(2));
    return kho;
  }
  const idMau = async (kho: KhoBai) => (await kho.cacKhoa()).filter((k) => k.startsWith(TIEN_TO_MAU_NGHE)).sort();

  it('mẫu mất, sai cỡ hay sai kiểu thì bỏ mẫu đó và đếm số mẫu hỏng, mẫu khác vẫn về', async () => {
    const kho = await khoDaLuu();
    const [a, b, c, e] = await idMau(kho);
    await kho.xoa(a!);
    await kho.ghi(b!, new Float32Array(10));
    await kho.ghi(c!, 'không phải tiếng');
    await kho.ghi(e!, new Uint8Array(CAU_HINH.nghe.tanSoLayMau));
    const ket = await taoBoTuLuuNghe(kho).khoiPhuc();
    expect(ket.soMauHong).toBe(4);
    expect(ket.duLieu.reduce((n, l) => n + l.mau.length, 0)).toBe(2);
    expect(ket.duLieu.map((l) => l.ten)).toEqual(['Tiếng ồn nền', 'Trầm', 'Cao']);
  });

  it('BR-N01: danh sách lớp sai cấu trúc thì về bài mới (chỉ lớp nền), dọn mẫu mồ côi', async () => {
    for (const hong of [
      'chuỗi',
      { phienBan: 2, lop: [] },
      { phienBan: 1, lop: [{ ten: 'A', mau: ['../x'] }] },
      { phienBan: 1, lop: [{ ten: 'A', mau: [] }], la: 1 },
      { phienBan: 1, lop: [{ ten: 'A', anh: [] }] },
      { phienBan: 1, lop: Array.from({ length: CAU_HINH.fileHlm.soLopToiDa + 1 }, (_, i) => ({ ten: `L${i}`, mau: [] })) },
    ]) {
      const kho = await khoDaLuu();
      await kho.ghi(KHOA_LOP_NGHE, hong);
      const ket = await taoBoTuLuuNghe(kho).khoiPhuc();
      expect(ket.duLieu, JSON.stringify(hong).slice(0, 40)).toEqual(taoDuLieuNghe());
      expect(await idMau(kho)).toEqual([]);
    }
  });

  it('tên lớp sai (trống, trùng) thì bỏ lớp đó, mẫu của nó tính là hỏng', async () => {
    const kho = await khoDaLuu();
    const ds = (await kho.doc<{ phienBan: number; lop: { ten: string; mau: string[] }[] }>(KHOA_LOP_NGHE))!;
    await kho.ghi(KHOA_LOP_NGHE, { ...ds, lop: [ds.lop[0], { ...ds.lop[1], ten: 'tiếng ồn NỀN' }, { ...ds.lop[2], ten: '' }] });
    const ket = await taoBoTuLuuNghe(kho).khoiPhuc();
    expect(ket.duLieu.map((l) => l.ten)).toEqual(['Tiếng ồn nền']);
    expect(ket.soMauHong).toBe(4);
  });

  it('BR-N01: danh sách trên máy thiếu lớp nền thì thêm lớp nền rỗng vào đầu, lớp khác giữ nguyên', async () => {
    const kho = await khoDaLuu();
    const ds = (await kho.doc<{ phienBan: number; lop: { ten: string; mau: string[] }[] }>(KHOA_LOP_NGHE))!;
    await kho.ghi(KHOA_LOP_NGHE, { ...ds, lop: ds.lop.slice(1) });
    const ket = await taoBoTuLuuNghe(kho).khoiPhuc();
    expect(ket.duLieu.map((l) => [l.ten, l.mau.length])).toEqual([
      ['Tiếng ồn nền', 0],
      ['Trầm', 2],
      ['Cao', 2],
    ]);
    // Hai mẫu của lớp nền cũ không thuộc lớp nào nữa: bị dọn khỏi máy.
    expect(await idMau(kho)).toHaveLength(4);
  });

  it('BR-N01: đã đủ 100 lớp mà thiếu lớp nền thì bỏ lớp cuối để có chỗ cho lớp nền; lần lưu sau vẫn khôi phục được', async () => {
    const kho = await khoNghe();
    const toiDa = CAU_HINH.fileHlm.soLopToiDa;
    const ds = { phienBan: 1, lop: Array.from({ length: toiDa }, (_, i) => ({ ten: `L${i}`, mau: [] as string[] })) };
    ds.lop[0]!.mau.push('dau');
    ds.lop[toiDa - 1]!.mau.push('cuoi');
    await kho.ghi(`${TIEN_TO_MAU_NGHE}dau`, mauAm(0, 1).diem);
    await kho.ghi(`${TIEN_TO_MAU_NGHE}cuoi`, mauAm(1, 2).diem);
    await kho.ghi(KHOA_LOP_NGHE, ds);
    const bo = taoBoTuLuuNghe(kho);
    const ket = await bo.khoiPhuc();
    expect(ket.duLieu).toHaveLength(toiDa);
    expect(ket.duLieu[0]?.ten).toBe('Tiếng ồn nền');
    expect(ket.duLieu.at(-1)?.ten).toBe(`L${toiDa - 2}`);
    expect(ket.soMauHong).toBe(1);
    // Mẫu của lớp bị bỏ được dọn; mẫu của lớp còn lại vẫn trên máy.
    expect(await kho.cacKhoa()).not.toContain(`${TIEN_TO_MAU_NGHE}cuoi`);
    await bo.luu(ket.duLieu);
    const lai = await taoBoTuLuuNghe(await taiLai(kho)).khoiPhuc();
    expect(lai.duLieu).toHaveLength(toiDa);
    expect(lai.duLieu[1]?.mau).toHaveLength(1);
  });

  it('một mẫu nằm ở hai lớp thì cả hai lớp đều có (mẫu không bao giờ bị sửa tại chỗ)', async () => {
    const kho = await khoDaLuu();
    const ds = (await kho.doc<{ phienBan: number; lop: { ten: string; mau: string[] }[] }>(KHOA_LOP_NGHE))!;
    await kho.ghi(KHOA_LOP_NGHE, { ...ds, lop: [ds.lop[0], { ...ds.lop[1], mau: [ds.lop[0]!.mau[0]!] }] });
    const ket = await taoBoTuLuuNghe(kho).khoiPhuc();
    expect(ket.duLieu.map((l) => l.mau.length)).toEqual([2, 1]);
    expect(ket.soMauHong).toBe(0);
  });

  it('quá tổng 500 mẫu thì chỉ nhận 500 mẫu đầu', async () => {
    const kho = await khoNghe();
    const ds = { phienBan: 1, lop: [{ ten: 'Tiếng ồn nền', mau: [] as string[] }, { ten: 'B', mau: [] as string[] }] };
    const mot = mauAm(0, 1).diem;
    for (let i = 0; i < CAU_HINH.nghe.tongMauToiDa + 2; i++) {
      const id = `a${i}`;
      ds.lop[i % 2]!.mau.push(id);
      await kho.ghi(`${TIEN_TO_MAU_NGHE}${id}`, mot);
    }
    await kho.ghi(KHOA_LOP_NGHE, ds);
    const ket = await taoBoTuLuuNghe(kho).khoiPhuc();
    expect(ket.duLieu.reduce((n, l) => n + l.mau.length, 0)).toBe(CAU_HINH.nghe.tongMauToiDa);
    expect(ket.soMauHong).toBe(2);
  }, 60_000);
});
