import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import { moKho, type KhoBai, type TuyChonKho } from '../../../src/chung/luu-tru/index.js';
import { doiTenLopAnh, themAnh, themLopAnh, xoaAnh, xoaLopAnh, type DuLieuNhin } from '../../../src/modules/nhin/du-lieu.js';
import { taoBoTuLuuNhin, KHOA_LOP_NHIN, TIEN_TO_ANH_NHIN } from '../../../src/modules/nhin/luu-tam.js';
import { anhMau, duLieuBaLop } from './mau.js';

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

async function khoNhin(): Promise<KhoBai> {
  const kho = await may.mo();
  await kho.batDauMoi('nhin');
  return kho;
}
/** Tải lại trang: đóng kho cũ, mở lại, chọn Tiếp tục. */
async function taiLai(kho: KhoBai): Promise<KhoBai> {
  kho.dong();
  const moi = await may.mo();
  await moi.tiepTuc();
  return moi;
}

const tomTat = (d: DuLieuNhin) => d.map((l) => ({ ten: l.ten, anh: l.anh.map((a) => Array.from(a.diem.subarray(0, 6))) }));
const soAnhTrongKho = async (kho: KhoBai) => (await kho.cacKhoa()).filter((k) => k.startsWith(TIEN_TO_ANH_NHIN)).length;

async function loiCua(p: Promise<unknown>): Promise<LoiHuanLuyenMay> {
  try {
    await p;
  } catch (loi) {
    if (loi instanceof LoiHuanLuyenMay) return loi;
    throw loi;
  }
  throw new Error('Lẽ ra phải ném lỗi');
}

describe('H.4: tải lại trang giữa chừng không mất ảnh đã chụp', () => {
  it('lưu lớp và ảnh, tải lại trang thì khôi phục đúng thứ tự lớp, thứ tự ảnh, từng điểm ảnh', async () => {
    const kho = await khoNhin();
    const d = duLieuBaLop(3);
    await taoBoTuLuuNhin(kho).luu(d);

    const kho2 = await taiLai(kho);
    const ket = await taoBoTuLuuNhin(kho2).khoiPhuc();
    expect(ket.soAnhHong).toBe(0);
    expect(ket.duLieu.map((l) => l.ten)).toEqual(['Đỏ', 'Lục', 'Lam']);
    ket.duLieu.forEach((lop, i) =>
      lop.anh.forEach((a, k) => {
        expect(a.canh).toBe(224);
        expect(a.diem).toEqual(d[i]!.anh[k]!.diem);
      }),
    );
  });

  it('bài mới chưa lưu gì thì khôi phục ra rỗng', async () => {
    const ket = await taoBoTuLuuNhin(await khoNhin()).khoiPhuc();
    expect(ket).toEqual({ duLieu: [], soAnhHong: 0 });
  });

  it('chỉ ghi ảnh mới: ảnh đã lưu không ghi lại; ảnh bị xóa thì xóa khỏi máy', async () => {
    const kho = await khoNhin();
    const bo = taoBoTuLuuNhin(kho);
    let d = duLieuBaLop(2);
    await bo.luu(d);
    expect(await soAnhTrongKho(kho)).toBe(6);

    const ghi = vi.spyOn(kho, 'ghi');
    d = themAnh(d, 0, [anhMau(0, 50)]);
    await bo.luu(d);
    // Một ảnh mới và danh sách lớp, không ghi lại 6 ảnh cũ.
    expect(ghi.mock.calls.map(([k]) => (k.startsWith(TIEN_TO_ANH_NHIN) ? 'anh' : k))).toEqual(['anh', KHOA_LOP_NHIN]);

    d = xoaAnh(d, 0, 0);
    d = xoaLopAnh(d, 2);
    await bo.luu(d);
    expect(await soAnhTrongKho(kho)).toBe(4);

    const ket = await taoBoTuLuuNhin(await taiLai(kho)).khoiPhuc();
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
  });

  it('đổi tên lớp, lớp rỗng cũng được lưu', async () => {
    const kho = await khoNhin();
    let d = themLopAnh(duLieuBaLop(1), 'Chưa có ảnh');
    d = doiTenLopAnh(d, 0, 'Táo đỏ');
    await taoBoTuLuuNhin(kho).luu(d);
    const ket = await taoBoTuLuuNhin(await taiLai(kho)).khoiPhuc();
    expect(ket.duLieu.map((l) => [l.ten, l.anh.length])).toEqual([
      ['Táo đỏ', 1],
      ['Lục', 1],
      ['Lam', 1],
      ['Chưa có ảnh', 0],
    ]);
  });

  it('sau khi khôi phục, lưu tiếp không ghi lại ảnh cũ', async () => {
    const kho = await khoNhin();
    await taoBoTuLuuNhin(kho).luu(duLieuBaLop(2));
    const kho2 = await taiLai(kho);
    const bo = taoBoTuLuuNhin(kho2);
    const { duLieu } = await bo.khoiPhuc();
    const ghi = vi.spyOn(kho2, 'ghi');
    await bo.luu(duLieu);
    expect(ghi.mock.calls.map(([k]) => k)).toEqual([KHOA_LOP_NHIN]);
  });

  it('gọi lưu dồn dập: lần cuối thắng, không ghi chồng, không sót', async () => {
    const kho = await khoNhin();
    const bo = taoBoTuLuuNhin(kho);
    let d: DuLieuNhin = duLieuBaLop(1);
    const cho: Promise<void>[] = [];
    for (let i = 0; i < 5; i++) {
      d = themAnh(d, 1, [anhMau(1, 200 + i)]);
      cho.push(bo.luu(d));
    }
    await Promise.all(cho);
    const ket = await taoBoTuLuuNhin(await taiLai(kho)).khoiPhuc();
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
  });

  it('lỗi lúc ghi (máy hết chỗ) thì báo lỗi có mã; lần lưu sau ghi lại đủ', async () => {
    const kho = await khoNhin();
    const bo = taoBoTuLuuNhin(kho);
    const d = duLieuBaLop(2);
    const ghiThat = kho.ghi.bind(kho);
    let lan = 0;
    vi.spyOn(kho, 'ghi').mockImplementation((k, v) => {
      if (++lan === 3) return Promise.reject(new LoiHuanLuyenMay({ ma: 'NFR-06', thongBao: 'Máy hết chỗ lưu bài.' }));
      return ghiThat(k, v);
    });
    expect((await loiCua(bo.luu(d))).ma).toBe('NFR-06');
    await bo.luu(d);
    const ket = await taoBoTuLuuNhin(await taiLai(kho)).khoiPhuc();
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
  });

  it('hai lần lưu liền nhau, lần ghi đầu hỏng: lần sau vẫn ghi đủ, không báo xong khi chưa ghi', async () => {
    const kho = await khoNhin();
    const bo = taoBoTuLuuNhin(kho);
    const d1 = duLieuBaLop(1);
    const d2 = themAnh(d1, 0, [anhMau(0, 77)]);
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
    const ket = await taoBoTuLuuNhin(await taiLai(kho)).khoiPhuc();
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d2));
  });

  it('khôi phục gọi lúc đang lưu thì chờ lưu xong: không đọc dở, không xóa nhầm ảnh vừa ghi', async () => {
    const kho = await khoNhin();
    const bo = taoBoTuLuuNhin(kho);
    const d = duLieuBaLop(2);
    const dangLuu = bo.luu(d);
    const ket = await bo.khoiPhuc();
    await dangLuu;
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
    expect(await soAnhTrongKho(kho)).toBe(6);
  });

  it('cùng bộ tự lưu qua một lần Bắt đầu mới hay Kết thúc: ghi lại đủ ảnh, không trỏ tới ảnh đã bị xóa', async () => {
    const kho = await khoNhin();
    const bo = taoBoTuLuuNhin(kho);
    let d = duLieuBaLop(2);
    await bo.luu(d);
    await kho.batDauMoi('nhin');
    d = themAnh(d, 0, [anhMau(0, 60)]);
    await bo.luu(d);
    let ket = await taoBoTuLuuNhin(await taiLai(kho)).khoiPhuc();
    expect(ket.soAnhHong).toBe(0);
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));

    const kho2 = await may.mo();
    await kho2.tiepTuc();
    const bo2 = taoBoTuLuuNhin(kho2);
    await bo2.luu(d);
    await kho2.ketThuc();
    expect((await loiCua(bo2.luu(d))).ma).toBe('BR-S05');
    await kho2.batDauMoi('nhin');
    await bo2.luu(d);
    ket = await taoBoTuLuuNhin(await taiLai(kho2)).khoiPhuc();
    expect(ket.soAnhHong).toBe(0);
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
  });

  it('khôi phục rồi lưu tiếp trên cùng bộ sau khi danh sách hỏng: ghi lại ảnh đã bị dọn', async () => {
    const kho = await khoNhin();
    const bo = taoBoTuLuuNhin(kho);
    const d = duLieuBaLop(1);
    await bo.luu(d);
    await kho.ghi(KHOA_LOP_NHIN, 'hỏng');
    expect((await bo.khoiPhuc()).duLieu).toEqual([]);
    await bo.luu(d);
    const ket = await taoBoTuLuuNhin(await taiLai(kho)).khoiPhuc();
    expect(ket.soAnhHong).toBe(0);
    expect(tomTat(ket.duLieu)).toEqual(tomTat(d));
  });

  it('ảnh là một khúc của bộ đệm lớn hơn: chỉ ghi đúng phần của ảnh, không ghi cả bộ đệm', async () => {
    const kho = await khoNhin();
    const goc = anhMau(1, 9).diem;
    const lon = new Uint8Array(goc.length + 100);
    lon.set(goc, 50);
    let d = themLopAnh([], 'Khúc');
    d = themAnh(d, 0, [{ canh: 224, diem: lon.subarray(50, 50 + goc.length) }]);
    await taoBoTuLuuNhin(kho).luu(d);
    const ket = await taoBoTuLuuNhin(await taiLai(kho)).khoiPhuc();
    expect(ket.soAnhHong).toBe(0);
    const diem = ket.duLieu[0]?.anh[0]?.diem;
    expect(diem).toEqual(goc);
    expect(diem?.buffer.byteLength).toBe(goc.length);
  });

  it('BR-S03: Kết thúc thì không còn ảnh nào trên máy', async () => {
    const kho = await khoNhin();
    await taoBoTuLuuNhin(kho).luu(duLieuBaLop(2));
    await kho.ketThuc();
    kho.dong();
    const kho2 = await may.mo();
    expect(kho2.tinhTrang()).toEqual({ loai: 'trong' });
    await kho2.batDauMoi('nhin');
    expect(await kho2.cacKhoa()).toEqual([]);
  });
});

describe('BR-S05: chỉ dùng kho của bài Nhìn đang mở', () => {
  it('kho chưa mở bài hay bài của chức năng khác thì báo lỗi, không ghi', async () => {
    const chuaMo = await may.mo();
    expect((await loiCua(taoBoTuLuuNhin(chuaMo).luu([]))).ma).toBe('BR-S05');
    const khac = await may.mo();
    await khac.batDauMoi('doc');
    expect((await loiCua(taoBoTuLuuNhin(khac).luu(duLieuBaLop(1)))).ma).toBe('BR-S05');
    expect((await loiCua(taoBoTuLuuNhin(khac).khoiPhuc())).ma).toBe('BR-S05');
    expect(await khac.cacKhoa()).toEqual([]);
  });
});

describe('dữ liệu trên máy có thể hỏng: khôi phục không tin mù', () => {
  async function khoDaLuu(): Promise<KhoBai> {
    const kho = await khoNhin();
    await taoBoTuLuuNhin(kho).luu(duLieuBaLop(2));
    return kho;
  }
  const idAnh = async (kho: KhoBai) => (await kho.cacKhoa()).filter((k) => k.startsWith(TIEN_TO_ANH_NHIN)).sort();

  it('ảnh mất hay sai cỡ thì bỏ ảnh đó và đếm số ảnh hỏng, ảnh khác vẫn về', async () => {
    const kho = await khoDaLuu();
    const [a, b, c] = await idAnh(kho);
    await kho.xoa(a!);
    await kho.ghi(b!, new Uint8Array(10));
    await kho.ghi(c!, 'không phải ảnh');
    const ket = await taoBoTuLuuNhin(kho).khoiPhuc();
    expect(ket.soAnhHong).toBe(3);
    expect(ket.duLieu.reduce((n, l) => n + l.anh.length, 0)).toBe(3);
    expect(ket.duLieu.map((l) => l.ten)).toEqual(['Đỏ', 'Lục', 'Lam']);
  });

  it('danh sách lớp sai cấu trúc thì bắt đầu rỗng, dọn ảnh mồ côi', async () => {
    for (const hong of [
      'chuỗi',
      { phienBan: 2, lop: [] },
      { phienBan: 1, lop: [{ ten: 'A', anh: ['../x'] }] },
      { phienBan: 1, lop: [{ ten: 'A', anh: [] }], la: 1 },
      { phienBan: 1, lop: Array.from({ length: CAU_HINH.fileHlm.soLopToiDa + 1 }, (_, i) => ({ ten: `L${i}`, anh: [] })) },
    ]) {
      const kho = await khoDaLuu();
      await kho.ghi(KHOA_LOP_NHIN, hong);
      const ket = await taoBoTuLuuNhin(kho).khoiPhuc();
      expect(ket.duLieu, JSON.stringify(hong).slice(0, 40)).toEqual([]);
      expect(await idAnh(kho)).toEqual([]);
    }
  });

  it('tên lớp sai (trống, trùng) thì bỏ lớp đó, ảnh của nó tính là hỏng', async () => {
    const kho = await khoDaLuu();
    const ds = (await kho.doc<{ phienBan: number; lop: { ten: string; anh: string[] }[] }>(KHOA_LOP_NHIN))!;
    await kho.ghi(KHOA_LOP_NHIN, { ...ds, lop: [ds.lop[0], { ...ds.lop[1], ten: 'đỏ' }, { ...ds.lop[2], ten: '' }] });
    const ket = await taoBoTuLuuNhin(kho).khoiPhuc();
    expect(ket.duLieu.map((l) => l.ten)).toEqual(['Đỏ']);
    expect(ket.soAnhHong).toBe(4);
  });

  it('một ảnh nằm ở hai lớp thì cả hai lớp đều có (ảnh không bao giờ bị sửa tại chỗ)', async () => {
    const kho = await khoDaLuu();
    const ds = (await kho.doc<{ phienBan: number; lop: { ten: string; anh: string[] }[] }>(KHOA_LOP_NHIN))!;
    await kho.ghi(KHOA_LOP_NHIN, { ...ds, lop: [ds.lop[0], { ...ds.lop[1], anh: [ds.lop[0]!.anh[0]!] }] });
    const ket = await taoBoTuLuuNhin(kho).khoiPhuc();
    expect(ket.duLieu.map((l) => l.anh.length)).toEqual([2, 1]);
    expect(ket.soAnhHong).toBe(0);
  });

  it('quá tổng 500 ảnh thì chỉ nhận 500 ảnh đầu', async () => {
    const kho = await khoNhin();
    const ds = { phienBan: 1, lop: [{ ten: 'A', anh: [] as string[] }, { ten: 'B', anh: [] as string[] }] };
    const mot = anhMau(0, 1).diem;
    for (let i = 0; i < CAU_HINH.nhin.tongAnhToiDa + 2; i++) {
      const id = `a${i}`;
      ds.lop[i % 2]!.anh.push(id);
      await kho.ghi(`${TIEN_TO_ANH_NHIN}${id}`, mot);
    }
    await kho.ghi(KHOA_LOP_NHIN, ds);
    const ket = await taoBoTuLuuNhin(kho).khoiPhuc();
    expect(ket.duLieu.reduce((n, l) => n + l.anh.length, 0)).toBe(CAU_HINH.nhin.tongAnhToiDa);
    expect(ket.soAnhHong).toBe(2);
  }, 60_000);
});
