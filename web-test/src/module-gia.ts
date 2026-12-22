/**
 * Module giả theo khuôn chung, chỉ để thử trọn vòng ở Giai đoạn 1 (KE-HOACH: "một module giả chạy hết
 * vòng kiểm tra, huấn luyện, dự đoán, xuất, nhập, kết thúc"). Học trung bình các số rồi đoán số mới
 * lớn hay nhỏ hơn. Không phải chức năng thật, sẽ bỏ khi có module đầu tiên.
 */
import {
  ketQuaKiemTra,
  LoiHuanLuyenMay,
  nemLoiNeuDaDung,
  type GoiMoHinh,
  type ModuleChucNang,
} from '@huan-luyen-may/thu-vien';

export interface MoHinhGia {
  trungBinh: number;
}

const CHO_MOI_BUOC_MS = 300;
const cho = (ms: number) => new Promise((xong) => setTimeout(xong, ms));

export const moduleGia: ModuleChucNang<readonly number[], MoHinhGia, number, 'Lớn hơn' | 'Nhỏ hơn'> = {
  id: 'du-doan',
  kiemTraDuLieu(duLieu) {
    const loi = duLieu.flatMap((so, i) =>
      Number.isFinite(so) ? [] : [{ ma: 'UC-K1' as const, thongBao: `Giá trị thứ ${i + 1} không phải số.`, viTri: { dong: i + 1 } }],
    );
    if (duLieu.length < 2) loi.push({ ma: 'UC-K1', thongBao: 'Cần ít nhất 2 số.', viTri: { dong: duLieu.length } });
    return ketQuaKiemTra(loi);
  },
  async huanLuyen(duLieu, khiCoTienTrien, tinHieuDung) {
    let tong = 0;
    for (const [i, so] of duLieu.entries()) {
      nemLoiNeuDaDung(tinHieuDung);
      await cho(CHO_MOI_BUOC_MS); // chậm cố ý để kịp bấm Dừng
      tong += so;
      khiCoTienTrien({ buoc: i + 1, tongBuoc: duLieu.length, moTa: 'Đang cộng', soLieu: { tong } });
    }
    nemLoiNeuDaDung(tinHieuDung);
    return { trungBinh: tong / duLieu.length };
  },
  duDoan(moHinh, mauMoi) {
    return Promise.resolve(mauMoi > moHinh.trungBinh ? 'Lớn hơn' : 'Nhỏ hơn');
  },
  dongGoiMoHinh(moHinh): Promise<GoiMoHinh> {
    return Promise.resolve({
      tep: { 'mo-hinh.json': new TextEncoder().encode(JSON.stringify({ trungBinh: moHinh.trungBinh })) },
      tenLop: ['Lớn hơn', 'Nhỏ hơn'],
      moHinhNen: null,
    });
  },
  moGoiMoHinh(goi) {
    const tep = goi.tep['mo-hinh.json'];
    let tho: unknown;
    try {
      tho = tep === undefined ? undefined : JSON.parse(new TextDecoder().decode(tep));
    } catch {
      tho = undefined;
    }
    const trungBinh = typeof tho === 'object' && tho !== null && 'trungBinh' in tho ? tho.trungBinh : undefined;
    if (typeof trungBinh !== 'number' || !Number.isFinite(trungBinh)) {
      return Promise.reject(new LoiHuanLuyenMay({ ma: 'BR-X06', thongBao: 'File không có mô hình của module giả.' }));
    }
    return Promise.resolve({ trungBinh });
  },
  giaiPhong() {
    // Module giả không giữ tensor.
  },
};
