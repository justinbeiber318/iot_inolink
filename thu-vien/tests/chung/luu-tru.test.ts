import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../src/chung/cau-hinh.js';
import { moKho, type KhoBai, type TuyChonKho } from '../../src/chung/luu-tru/index.js';

const GIO = 60 * 60 * 1000;

/** Một "máy" giả: một IndexedDB và một đồng hồ dùng chung cho mọi lần mở kho trên máy đó. */
function mayGia() {
  let bayGio = Date.UTC(2026, 11, 22, 8, 0);
  const tuyChon: TuyChonKho = { idb: new IDBFactory(), bayGio: () => bayGio };
  const dangMo: KhoBai[] = [];
  return {
    mo: async (vung?: string) => {
      const kho = await moKho(vung, tuyChon);
      dangMo.push(kho);
      return kho;
    },
    troiQua: (ms: number) => {
      bayGio += ms;
    },
    dongHet: () => dangMo.forEach((k) => k.dong()),
  };
}

const may = { hienTai: mayGia() };
afterEach(() => may.hienTai.dongHet());
const moi = () => (may.hienTai = mayGia());

describe('NFR-06: tự lưu, tải lại trang không mất bài', () => {
  it('ghi mẫu và mô hình, đóng rồi mở lại vẫn còn sau khi chọn Tiếp tục', async () => {
    const m = moi();
    const kho = await m.mo();
    await kho.batDauMoi('nghe');
    await kho.ghi('mau/vo-tay/1', new Uint8Array([1, 2, 3]));
    await kho.ghi('mo-hinh', { lop: ['Tiếng ồn nền', 'Vỗ tay'] });
    kho.dong();

    const lanSau = await m.mo();
    expect(lanSau.tinhTrang()).toMatchObject({ loai: 'co-bai-cu', chucNang: 'nghe' });
    await lanSau.tiepTuc();
    expect([...((await lanSau.doc<Uint8Array>('mau/vo-tay/1')) ?? [])]).toEqual([1, 2, 3]);
    expect(await lanSau.doc('mo-hinh')).toEqual({ lop: ['Tiếng ồn nền', 'Vỗ tay'] });
    expect((await lanSau.cacKhoa()).sort()).toEqual(['mau/vo-tay/1', 'mo-hinh']);
  });

  it('xóa một khóa', async () => {
    const kho = await moi().mo();
    await kho.batDauMoi('du-doan');
    await kho.ghi('bang', [1]);
    await kho.xoa('bang');
    expect(await kho.doc('bang')).toBeUndefined();
  });
});

describe('P7, BR-S05: vùng khách, học sinh sau không thấy bài học sinh trước', () => {
  it('còn bài cũ thì chỉ báo có bài, không trả nội dung trước khi chọn', async () => {
    const m = moi();
    const a = await m.mo();
    await a.batDauMoi('nhin');
    await a.ghi('mau/tao/1', new Uint8Array([9]));
    a.dong();

    const b = await m.mo();
    const tinhTrang = b.tinhTrang();
    expect(tinhTrang).toEqual({ loai: 'co-bai-cu', chucNang: 'nhin', suDungLuc: new Date(Date.UTC(2026, 11, 22, 8, 0)) });
    await expect(b.doc('mau/tao/1')).rejects.toMatchObject({ ma: 'BR-S05' });
    await expect(b.cacKhoa()).rejects.toMatchObject({ ma: 'BR-S05' });
    await expect(b.ghi('x', 1)).rejects.toMatchObject({ ma: 'BR-S05' });
  });

  it('Bắt đầu mới là xóa hết bài cũ', async () => {
    const m = moi();
    const a = await m.mo();
    await a.batDauMoi('nhin');
    await a.ghi('mau/tao/1', new Uint8Array([9]));
    a.dong();

    const b = await m.mo();
    await b.batDauMoi('du-doan');
    expect(b.tinhTrang()).toEqual({ loai: 'dang-mo', chucNang: 'du-doan' });
    expect(await b.cacKhoa()).toEqual([]);
    expect(await b.doc('mau/tao/1')).toBeUndefined();
  });

  it('quá 4 giờ không dùng thì tự xóa khi mở lại', async () => {
    const m = moi();
    const a = await m.mo();
    await a.batDauMoi('nghe');
    await a.ghi('mau/1', new Uint8Array([1]));
    a.dong();

    m.troiQua(CAU_HINH.luuTru.vungKhachHetHanGio * GIO + 1);
    const b = await m.mo();
    expect(b.tinhTrang()).toEqual({ loai: 'trong' });
    await b.batDauMoi('nghe');
    expect(await b.cacKhoa()).toEqual([]);
  });

  it('4.5, BR-S05: tab để ở màn hình "có bài cũ" quá 4 giờ rồi bấm Tiếp tục thì không mở bài cũ, xóa luôn', async () => {
    const m = moi();
    const a = await m.mo();
    await a.batDauMoi('nghe');
    await a.ghi('mau/1', new Uint8Array([1]));
    a.dong();
    const b = await m.mo();
    expect(b.tinhTrang()).toMatchObject({ loai: 'co-bai-cu' });
    m.troiQua(CAU_HINH.luuTru.vungKhachHetHanGio * GIO + 1);
    await expect(b.tiepTuc()).rejects.toMatchObject({ ma: 'BR-S05' });
    expect(b.tinhTrang()).toEqual({ loai: 'trong' });
    await b.batDauMoi('nghe');
    expect(await b.cacKhoa()).toEqual([]);
  });

  it('BR-S05: vùng tài khoản để lâu rồi Tiếp tục vẫn mở được', async () => {
    const m = moi();
    const a = await m.mo('tk-1');
    await a.batDauMoi('nghe');
    await a.ghi('mau/1', new Uint8Array([1]));
    a.dong();
    const b = await m.mo('tk-1');
    m.troiQua(CAU_HINH.luuTru.vungKhachHetHanGio * GIO + 1);
    await b.tiepTuc();
    expect(await b.cacKhoa()).toEqual(['mau/1']);
  });

  it('chưa quá 4 giờ thì vẫn giữ, và mỗi lần ghi tính lại từ đầu', async () => {
    const m = moi();
    const a = await m.mo();
    await a.batDauMoi('nghe');
    m.troiQua(3 * GIO);
    await a.ghi('mau/1', new Uint8Array([1]));
    a.dong();

    m.troiQua(3 * GIO);
    const b = await m.mo();
    expect(b.tinhTrang().loai).toBe('co-bai-cu');
  });

  it('BR-S05: vùng tài khoản không tự xóa sau 4 giờ, chỉ vùng khách', async () => {
    const m = moi();
    const hs = await m.mo('hs-001');
    await hs.batDauMoi('nghe');
    hs.dong();
    m.troiQua(5 * GIO);
    expect((await m.mo('hs-001')).tinhTrang().loai).toBe('co-bai-cu');
  });

  it('mỗi tài khoản một vùng riêng: vùng khách không thấy, Kết thúc vùng khách không xóa vùng khác', async () => {
    const m = moi();
    const hs1 = await m.mo('hs-001');
    await hs1.batDauMoi('du-doan');
    await hs1.ghi('bang', [1, 2]);

    const khach = await m.mo();
    expect(khach.tinhTrang()).toEqual({ loai: 'trong' });
    await khach.batDauMoi('nghe');
    await khach.ketThuc();

    hs1.dong();
    const hs1LanSau = await m.mo('hs-001');
    await hs1LanSau.tiepTuc();
    expect(await hs1LanSau.doc('bang')).toEqual([1, 2]);
  });

  it.each(['', 'a/b', '../x', 'khách', 'a'.repeat(65)])('tên vùng không hợp lệ %j thì báo lỗi', async (vung) => {
    await expect(moKho(vung, { idb: new IDBFactory() })).rejects.toMatchObject({ ma: 'BR-S05' });
  });
});

describe('BR-S01, P6, BR-S02: trạng thái đã lưu và cảnh báo khi Kết thúc', () => {
  it('bài mới chưa lưu thì Kết thúc phải cảnh báo', async () => {
    const kho = await moi().mo();
    await kho.batDauMoi('nghe');
    expect(kho.trangThaiXuat()).toEqual({ daXuatMoHinh: false, daXuatCaMau: false });
    expect(kho.canhBaoKhiKetThuc()).toBe('chua-luu');
  });

  it('BA 10.6: xuất file kèm mẫu xong, bấm Kết thúc thì không cảnh báo', async () => {
    const kho = await moi().mo();
    await kho.batDauMoi('nghe');
    await kho.ghi('mau/1', new Uint8Array([1]));
    expect(await kho.danhDauDaXuat({ kemMau: true, banSua: kho.banSua() })).toBe(true);
    expect(kho.canhBaoKhiKetThuc()).toBe('khong');
  });

  it('P6, BA 10.6: xuất không kèm mẫu thì không chặn thoát, nhưng nhắc mẫu chưa được lưu', async () => {
    const kho = await moi().mo();
    await kho.batDauMoi('nghe');
    await kho.ghi('mau/1', new Uint8Array([1]));
    await kho.danhDauDaXuat({ kemMau: false, banSua: kho.banSua() });
    expect(kho.trangThaiXuat()).toEqual({ daXuatMoHinh: true, daXuatCaMau: false });
    expect(kho.canhBaoKhiKetThuc()).toBe('chua-xuat-mau');
  });

  it('BR-S01: thêm mẫu trong lúc đang xuất thì xuất xong vẫn là chưa lưu', async () => {
    const kho = await moi().mo();
    await kho.batDauMoi('nghe');
    const banLucXuat = kho.banSua();
    await kho.ghi('mau/2', new Uint8Array([2])); // học sinh thêm mẫu khi file đang được lưu lên tài khoản
    expect(await kho.danhDauDaXuat({ kemMau: false, banSua: banLucXuat })).toBe(false);
    expect(kho.canhBaoKhiKetThuc()).toBe('chua-luu');
  });

  it('BR-S01: tab khác vừa thêm mẫu thì tab này không đánh dấu đã lưu bằng bản cũ', async () => {
    const m = moi();
    const tab1 = await m.mo();
    await tab1.batDauMoi('nghe');
    const tab2 = await m.mo();
    await tab2.tiepTuc();
    const banTab2 = tab2.banSua();
    await tab1.ghi('mau/1', new Uint8Array([1]));
    expect(await tab2.danhDauDaXuat({ kemMau: true, banSua: banTab2 })).toBe(false);
    tab1.dong();
    tab2.dong();
    const lanSau = await m.mo();
    await lanSau.tiepTuc();
    expect(lanSau.canhBaoKhiKetThuc()).toBe('chua-luu');
  });

  it('P6: đã xuất kèm mẫu rồi xuất thêm bản không kèm mẫu, không đổi gì, thì vẫn là đã xuất cả mẫu', async () => {
    const kho = await moi().mo();
    await kho.batDauMoi('nghe');
    await kho.danhDauDaXuat({ kemMau: true, banSua: kho.banSua() });
    await kho.danhDauDaXuat({ kemMau: false, banSua: kho.banSua() });
    expect(kho.trangThaiXuat()).toEqual({ daXuatMoHinh: true, daXuatCaMau: true });
  });

  it('BA 10.6: thêm 1 mẫu sau khi đã xuất file thì Kết thúc lại cảnh báo', async () => {
    const kho = await moi().mo();
    await kho.batDauMoi('nghe');
    await kho.danhDauDaXuat({ kemMau: true, banSua: kho.banSua() });
    expect(kho.trangThaiXuat()).toEqual({ daXuatMoHinh: true, daXuatCaMau: true });
    await kho.ghi('mau/2', new Uint8Array([2]));
    expect(kho.trangThaiXuat()).toEqual({ daXuatMoHinh: false, daXuatCaMau: false });
    expect(kho.canhBaoKhiKetThuc()).toBe('chua-luu');
  });

  it('xóa mẫu cũng là thay đổi', async () => {
    const kho = await moi().mo();
    await kho.batDauMoi('nghe');
    await kho.ghi('mau/1', new Uint8Array([1]));
    await kho.danhDauDaXuat({ kemMau: false, banSua: kho.banSua() });
    await kho.xoa('mau/1');
    expect(kho.canhBaoKhiKetThuc()).toBe('chua-luu');
  });

  it('trạng thái đã xuất được giữ khi tải lại trang', async () => {
    const m = moi();
    const kho = await m.mo();
    await kho.batDauMoi('nghe');
    await kho.danhDauDaXuat({ kemMau: false, banSua: kho.banSua() });
    kho.dong();
    const lanSau = await m.mo();
    await lanSau.tiepTuc();
    expect(lanSau.trangThaiXuat()).toEqual({ daXuatMoHinh: true, daXuatCaMau: false });
  });

  it('chưa có bài thì không có gì để cảnh báo', async () => {
    const kho = await moi().mo();
    expect(kho.canhBaoKhiKetThuc()).toBe('khong');
  });
});

describe('BR-S03, quy tắc 6: ketThuc() xóa sạch', () => {
  it('sau khi Kết thúc, mở lại không còn gì', async () => {
    const m = moi();
    const kho = await m.mo();
    await kho.batDauMoi('nghe');
    await kho.ghi('mau/1', new Uint8Array([1]));
    await kho.ghi('mo-hinh', { a: 1 });
    await kho.ketThuc();
    expect(kho.tinhTrang()).toEqual({ loai: 'trong' });
    kho.dong();

    const lanSau = await m.mo();
    expect(lanSau.tinhTrang()).toEqual({ loai: 'trong' });
    await lanSau.batDauMoi('nghe');
    expect(await lanSau.cacKhoa()).toEqual([]);
  });

  it('BA 10.6: học sinh A Kết thúc, học sinh B mở trang không thấy mẫu, mô hình nào của A', async () => {
    const m = moi();
    const a = await m.mo();
    await a.batDauMoi('nhin');
    await a.ghi('mau/tao/1', new Uint8Array([7]));
    await a.ketThuc();
    a.dong();

    const b = await m.mo();
    expect(b.tinhTrang()).toEqual({ loai: 'trong' });
  });

  it('thu hồi mọi object URL đã ghi nhớ', async () => {
    const thuHoi = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const kho = await moi().mo();
    await kho.batDauMoi('nhin');
    kho.ghiNhoObjectUrl('blob:a');
    kho.ghiNhoObjectUrl('blob:b');
    await kho.ketThuc();
    expect(thuHoi.mock.calls.map(([url]) => url).sort()).toEqual(['blob:a', 'blob:b']);
    thuHoi.mockRestore();
  });

  it('sau khi Kết thúc, đọc ghi phải chọn Bắt đầu mới trước', async () => {
    const kho = await moi().mo();
    await kho.batDauMoi('nghe');
    await kho.ketThuc();
    await expect(kho.ghi('x', 1)).rejects.toMatchObject({ ma: 'BR-S05' });
  });

  it('tab khác đang mở cùng vùng không chặn việc xóa, và tab đó biết bài đã kết thúc', async () => {
    const m = moi();
    const tab1 = await m.mo();
    await tab1.batDauMoi('nghe');
    await tab1.ghi('mau/1', new Uint8Array([1]));
    const tab2 = await m.mo();
    await tab2.tiepTuc();

    await tab1.ketThuc();
    expect(tab2.tinhTrang()).toEqual({ loai: 'trong' });
    await expect(tab2.ghi('mau/2', new Uint8Array([2]))).rejects.toMatchObject({
      ma: 'BR-S05',
      thongBao: expect.stringMatching(/kết thúc ở cửa sổ khác/) as unknown,
    });
    tab1.dong();
    const lanSau = await m.mo();
    expect(lanSau.tinhTrang()).toEqual({ loai: 'trong' });
  });
});

describe('NFR-06: trình duyệt không cho lưu', () => {
  it('không có IndexedDB thì báo rõ, không sập', async () => {
    await expect(moKho('khach', { idb: null })).rejects.toMatchObject({ ma: 'NFR-06' });
  });
});

describe('nhiều việc cùng lúc và nhiều tab (BR-S03, BR-S01, P7)', () => {
  it('BR-S03: bấm Kết thúc lúc đang tự lưu thì bài không sống lại, mở lại không còn gì', async () => {
    const m = moi();
    const kho = await m.mo();
    await kho.batDauMoi('nghe');
    const dangLuu = kho.ghi('mau/1', new Uint8Array([1])).catch((e: unknown) => e); // chưa chờ xong
    await kho.ketThuc();
    expect(await dangLuu).toMatchObject({ ma: 'BR-S05' });
    expect(kho.tinhTrang()).toEqual({ loai: 'trong' });
    expect(kho.canhBaoKhiKetThuc()).toBe('khong');
    await expect(kho.tiepTuc()).rejects.toMatchObject({ ma: 'BR-S05' });
    kho.dong();
    expect((await m.mo()).tinhTrang()).toEqual({ loai: 'trong' });
  });

  it('tab khác Kết thúc lúc tab này đang ghi: tab này về trống, không tự mâu thuẫn', async () => {
    const m = moi();
    const tab1 = await m.mo();
    await tab1.batDauMoi('nghe');
    const tab2 = await m.mo();
    await tab2.tiepTuc();
    const dangLuu = tab2.ghi('mau/2', new Uint8Array([2])).catch((e: unknown) => e);
    await tab1.ketThuc();
    expect(await dangLuu).toMatchObject({ ma: 'BR-S05' });
    expect(tab2.tinhTrang()).toEqual({ loai: 'trong' });
  });

  it('tab bị Kết thúc ở nơi khác vẫn Bắt đầu mới được', async () => {
    const m = moi();
    const tab1 = await m.mo();
    await tab1.batDauMoi('nghe');
    const tab2 = await m.mo();
    await tab1.ketThuc();
    await tab2.batDauMoi('nhin');
    await tab2.ghi('mau/1', new Uint8Array([1]));
    expect(await tab2.cacKhoa()).toEqual(['mau/1']);
  });

  it('tab khác Bắt đầu mới thì tab này không ghi trộn mẫu vào bài mới, và được báo để chọn lại', async () => {
    const m = moi();
    const tab1 = await m.mo();
    await tab1.batDauMoi('nghe');
    await tab1.ghi('mau/nghe/1', new Uint8Array([1]));
    const tab2 = await m.mo();
    await tab2.batDauMoi('nhin');
    await tab2.ghi('mau/nhin/1', new Uint8Array([2]));

    await expect(tab1.ghi('mau/nghe/2', new Uint8Array([3]))).rejects.toMatchObject({
      ma: 'BR-S05',
      thongBao: expect.stringMatching(/bắt đầu lại ở cửa sổ khác/) as unknown,
    });
    await expect(tab1.doc('mau/nhin/1')).rejects.toMatchObject({ ma: 'BR-S05' });
    expect(tab1.tinhTrang()).toMatchObject({ loai: 'co-bai-cu', chucNang: 'nhin' });
    expect(await tab2.cacKhoa()).toEqual(['mau/nhin/1']);
  });

  it('kiemTraTruocKhiKetThuc đọc lại máy: tab khác vừa thêm mẫu thì tab này cũng cảnh báo', async () => {
    const m = moi();
    const tabA = await m.mo();
    await tabA.batDauMoi('nghe');
    await tabA.danhDauDaXuat({ kemMau: true, banSua: tabA.banSua() });
    const tabB = await m.mo();
    await tabB.tiepTuc();
    expect(tabB.canhBaoKhiKetThuc()).toBe('khong');
    await tabA.ghi('mau/moi', new Uint8Array([1]));
    expect(await tabB.kiemTraTruocKhiKetThuc()).toBe('chua-luu');
  });

  it('tab cũ mở lại và Tiếp tục không ghi đè trạng thái "chưa lưu" bằng bản cũ trong bộ nhớ', async () => {
    const m = moi();
    const tabA = await m.mo();
    await tabA.batDauMoi('nghe');
    await tabA.danhDauDaXuat({ kemMau: true, banSua: tabA.banSua() });
    const tabB = await m.mo(); // bộ nhớ của B: đã xuất
    await tabA.ghi('mau/moi', new Uint8Array([1])); // máy: chưa lưu
    await tabB.tiepTuc();
    expect(tabB.canhBaoKhiKetThuc()).toBe('chua-luu');
  });
});

describe('quy tắc 3: lỗi của IndexedDB có mã và câu tiếng Việt', () => {
  it('giá trị không lưu được (hàm) thì báo NOI-BO, không ném lỗi thô, không ghi dở', async () => {
    const kho = await moi().mo();
    await kho.batDauMoi('nghe');
    const loi: unknown = await kho.ghi('x', () => 1).catch((e: unknown) => e);
    expect(loi).toMatchObject({ name: 'LoiHuanLuyenMay', ma: 'NOI-BO' });
    expect(await kho.cacKhoa()).toEqual([]);
    expect(kho.banSua()).toBe(0);
  });
});

describe('P7: thông tin bài hỏng', () => {
  it('thông tin bài sai cấu trúc thì xóa cả vùng, không để mẫu nằm lại', async () => {
    const idb = new IDBFactory();
    const cs = await new Promise<IDBDatabase>((xong) => {
      const yc = idb.open('huan-luyen-may.khach', 1);
      yc.onupgradeneeded = () => {
        yc.result.createObjectStore('du-lieu');
        yc.result.createObjectStore('thong-tin');
      };
      yc.onsuccess = () => xong(yc.result);
    });
    await new Promise<void>((xong) => {
      const gd = cs.transaction(['du-lieu', 'thong-tin'], 'readwrite');
      gd.objectStore('du-lieu').put(new Uint8Array([1]), 'mau/1');
      gd.objectStore('thong-tin').put({ chucNang: 'nghe', truongLa: 1 }, 'bai');
      gd.oncomplete = () => xong();
    });
    cs.close();
    const kho = await moKho('khach', { idb });
    expect(kho.tinhTrang()).toEqual({ loai: 'trong' });
    await kho.batDauMoi('nghe');
    expect(await kho.cacKhoa()).toEqual([]);
    kho.dong();
  });
});
