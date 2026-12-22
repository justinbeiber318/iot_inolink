import { describe, expect, it } from 'vitest';
import {
  CAC_CHUC_NANG,
  ketQuaKiemTra,
  nemLoiNeuDaDung,
  type GoiMoHinh,
  type ModuleChucNang,
  type TienTrien,
} from '../../src/chung/khuon-module.js';
import { LoiHuanLuyenMay } from '../../src/chung/loi.js';

/** Module giả theo khuôn: học trung bình các số, đoán xem số mới lớn hơn hay nhỏ hơn. */
type DuLieuGia = readonly number[];
interface MoHinhGia {
  trungBinh: number;
  daGiaiPhong: boolean;
}

const moduleGia: ModuleChucNang<DuLieuGia, MoHinhGia, number, 'lon' | 'nho'> = {
  id: 'du-doan',
  kiemTraDuLieu(duLieu) {
    return ketQuaKiemTra(
      duLieu.length >= 2 ? [] : [{ ma: 'UC-K1', thongBao: 'Cần ít nhất 2 số', viTri: { dong: duLieu.length } }],
    );
  },
  async huanLuyen(duLieu, khiCoTienTrien, tinHieuDung) {
    let tong = 0;
    for (const [i, so] of duLieu.entries()) {
      nemLoiNeuDaDung(tinHieuDung);
      tong += so;
      khiCoTienTrien({ buoc: i + 1, tongBuoc: duLieu.length, moTa: 'Đang cộng' });
      await Promise.resolve();
    }
    return { trungBinh: tong / duLieu.length, daGiaiPhong: false };
  },
  duDoan(moHinh, mauMoi) {
    return Promise.resolve(mauMoi > moHinh.trungBinh ? 'lon' : 'nho');
  },
  dongGoiMoHinh(moHinh): Promise<GoiMoHinh> {
    return Promise.resolve({
      tep: { 'mo-hinh.json': new TextEncoder().encode(JSON.stringify(moHinh.trungBinh)) },
      tenLop: ['lon', 'nho'],
      moHinhNen: null,
    });
  },
  moGoiMoHinh(goi) {
    const tep = goi.tep['mo-hinh.json'];
    if (!tep) return Promise.reject(new LoiHuanLuyenMay({ ma: 'BR-X06', thongBao: 'File thiếu mô hình' }));
    return Promise.resolve({ trungBinh: Number(JSON.parse(new TextDecoder().decode(tep))), daGiaiPhong: false });
  },
  giaiPhong(moHinh) {
    moHinh.daGiaiPhong = true;
  },
};

describe('NFR-14, P2: khuôn module (QUYET-DINH mục 3)', () => {
  it('có đủ 6 chức năng', () => {
    expect([...CAC_CHUC_NANG].sort()).toEqual(['chia-nhom', 'doc', 'du-doan', 'nghe', 'nhin', 'tu-choi']);
  });

  it('UC-K1: kiểm tra dữ liệu trả hợp lệ hoặc danh sách lỗi có mã và vị trí', () => {
    expect(moduleGia.kiemTraDuLieu([1, 2])).toEqual({ hopLe: true, loi: [] });
    const ketQua = moduleGia.kiemTraDuLieu([1]);
    expect(ketQua.hopLe).toBe(false);
    expect(ketQua.loi).toEqual([{ ma: 'UC-K1', thongBao: 'Cần ít nhất 2 số', viTri: { dong: 1 } }]);
  });

  it('module giả chạy hết vòng huấn luyện, dự đoán, đóng gói, mở gói, giải phóng', async () => {
    const tienTrien: TienTrien[] = [];
    const moHinh = await moduleGia.huanLuyen([2, 4, 6], (p) => tienTrien.push(p), new AbortController().signal);
    expect(tienTrien.map((p) => p.buoc)).toEqual([1, 2, 3]);
    expect(await moduleGia.duDoan(moHinh, 5)).toBe('lon');

    const moLai = await moduleGia.moGoiMoHinh(await moduleGia.dongGoiMoHinh(moHinh));
    expect(await moduleGia.duDoan(moLai, 3)).toBe('nho');

    moduleGia.giaiPhong(moLai);
    expect(moLai.daGiaiPhong).toBe(true);
  });

  it('NFR-04: bấm Dừng giữa chừng thì huấn luyện dừng với lỗi DA-DUNG', async () => {
    const dieuKhien = new AbortController();
    const lanHuanLuyen = moduleGia.huanLuyen(
      [1, 2, 3, 4],
      (p) => {
        if (p.buoc === 2) dieuKhien.abort();
      },
      dieuKhien.signal,
    );
    await expect(lanHuanLuyen).rejects.toMatchObject({ ma: 'DA-DUNG' });
  });

  it('nemLoiNeuDaDung không làm gì khi chưa dừng', () => {
    expect(() => nemLoiNeuDaDung(new AbortController().signal)).not.toThrow();
  });

  it('nemLoiNeuDaDung ném LoiHuanLuyenMay khi đã dừng, kể cả khi dừng kèm lý do', () => {
    const dieuKhien = new AbortController();
    dieuKhien.abort(new Error('lý do của trang'));
    expect(() => nemLoiNeuDaDung(dieuKhien.signal)).toThrow(LoiHuanLuyenMay);
    expect(() => nemLoiNeuDaDung(dieuKhien.signal)).toThrow(expect.objectContaining({ ma: 'DA-DUNG' }));
  });
});
