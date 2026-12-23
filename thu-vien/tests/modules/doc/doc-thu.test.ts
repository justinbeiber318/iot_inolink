import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import { datLaiLopMl, thongTinBoNho } from '../../../src/ml/backend.js';
import { duDoanBoPhanLoai } from '../../../src/ml/bo-phan-loai.js';
import type { DuLieuDoc } from '../../../src/modules/doc/du-lieu.js';
import { docThu, giaiPhongMoHinhDoc, huanLuyenDoc, type MoHinhDoc } from '../../../src/modules/doc/doc-thu.js';
import { cauThanhDaySo } from '../../../src/modules/doc/tu-dien.js';

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  datLaiLopMl();
});

afterEach(() => {
  datLaiLopMl();
  vi.restoreAllMocks();
});

const DU_LIEU: DuLieuDoc = [
  {
    ten: 'Thể thao',
    cau: [
      'đội tuyển thắng trận bóng đá tối qua',
      'cầu thủ ghi bàn trong trận bóng đá',
      'trận bóng đá hôm nay rất hay',
      'đội tuyển bóng đá tập luyện chăm chỉ',
      'cầu thủ đội tuyển bị chấn thương',
    ],
  },
  {
    ten: 'Thời tiết',
    cau: [
      'trời mưa to cả ngày hôm nay',
      'ngày mai trời nắng nóng',
      'dự báo thời tiết có mưa rào',
      'thời tiết hôm nay trời mát',
      'mưa phùn và trời lạnh',
    ],
  },
  {
    ten: 'Ẩm thực',
    cau: [
      'món phở bò rất ngon',
      'quán bún chả ngon và rẻ',
      'em thích ăn phở gà',
      'món ăn này ngon quá',
      'bún bò huế cay và ngon',
    ],
  },
];

const HAT = 2026;
let moHinh: MoHinhDoc | undefined;

async function hoc(du: DuLieuDoc = DU_LIEU): Promise<MoHinhDoc> {
  moHinh = await huanLuyenDoc(du, { hatGiong: HAT });
  return moHinh;
}

afterEach(() => {
  if (moHinh !== undefined) giaiPhongMoHinhDoc(moHinh);
  moHinh = undefined;
});

async function loiCua(p: Promise<unknown>): Promise<LoiHuanLuyenMay> {
  try {
    await p;
  } catch (loi) {
    if (loi instanceof LoiHuanLuyenMay) return loi;
    throw loi;
  }
  throw new Error('Lẽ ra phải ném lỗi');
}

describe('UC-V3: huấn luyện mô hình đọc', () => {
  it('UC-V3: mô hình giữ tên lớp theo thứ tự, từ điển lập từ câu mẫu, đọc đúng câu mẫu', async () => {
    const m = await hoc();
    expect(m.tenLop).toEqual(['Thể thao', 'Thời tiết', 'Ẩm thực']);
    expect(m.tuDien.muc).toContain('bóng đá');
    expect(m.doChinhXac).toBe(1);
    for (const [i, lop] of DU_LIEU.entries()) {
      for (const cau of lop.cau) {
        const kq = await docThu(m, cau);
        expect(kq.loai === 'doc-duoc' && kq.lopDungDau).toBe(i);
      }
    }
  });

  it('UC-K1: dữ liệu chưa đủ thì không học, báo lỗi đầu tiên có mã', async () => {
    const thieu: DuLieuDoc = [DU_LIEU[0] ?? { ten: 'x', cau: [] }];
    expect((await loiCua(huanLuyenDoc(thieu, { hatGiong: HAT }))).ma).toBe('BR-V01');
    const trung: DuLieuDoc = [DU_LIEU[0] ?? { ten: 'x', cau: [] }, { ten: 'Khác', cau: [...(DU_LIEU[1]?.cau ?? []).slice(0, 4), 'Trận bóng đá hôm nay RẤT HAY!'] }];
    expect((await loiCua(huanLuyenDoc(trung, { hatGiong: HAT }))).ma).toBe('BR-V07');
  });

  it('quy tắc 3: cùng hạt giống thì đọc ra cùng %', async () => {
    const a = await docThu(await hoc(), 'trời mưa và bóng đá');
    giaiPhongMoHinhDoc(moHinh as MoHinhDoc);
    const b = await docThu(await hoc(), 'trời mưa và bóng đá');
    expect(b).toEqual(a);
  });

  it('quy tắc 3: hạt giống khác thì mô hình khác (hạt giống thật sự được dùng)', async () => {
    const a = await docThu(await hoc(), 'trời mưa và bóng đá');
    giaiPhongMoHinhDoc(moHinh as MoHinhDoc);
    moHinh = await huanLuyenDoc(DU_LIEU, { hatGiong: HAT + 1 });
    expect(await docThu(moHinh, 'trời mưa và bóng đá')).not.toEqual(a);
  });

  it('báo tiến độ theo epoch, bấm Dừng thì báo DA-DUNG (luồng 3c)', async () => {
    const dk = new AbortController();
    const buoc: number[] = [];
    const loi = await loiCua(
      huanLuyenDoc(DU_LIEU, {
        hatGiong: HAT,
        tinHieuDung: dk.signal,
        khiTienTrien: (t) => {
          buoc.push(t.buoc);
          if (t.buoc === 3) dk.abort();
        },
      }),
    );
    expect(loi.ma).toBe('DA-DUNG');
    expect(buoc).toEqual([1, 2, 3]);
  });
});

describe('UC-V4: đọc thử câu mới', () => {
  it('UC-V4: trả % từng lớp theo thứ tự lớp, cộng lại bằng 100, lớp đứng đầu đúng', async () => {
    const m = await hoc();
    const kq = await docThu(m, 'hôm nay đội tuyển đá bóng đá');
    if (kq.loai !== 'doc-duoc') throw new Error('lẽ ra đọc được');
    expect(kq.phanTram).toHaveLength(3);
    expect(kq.phanTram.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 3);
    expect(kq.lopDungDau).toBe(0);
    expect(kq.tenLopDungDau).toBe('Thể thao');
    expect(Math.max(...kq.phanTram)).toBe(kq.phanTram[0]);
  });

  it('V.1 bước 4: tối đa 3 từ máy dựa vào, giảm nhiều nhất trước, đúng bằng mức % lớp đầu giảm khi bỏ từ đó', async () => {
    const m = await hoc();
    const cau = 'trời mưa to nên trận bóng đá bị hoãn';
    const kq = await docThu(m, cau);
    if (kq.loai !== 'doc-duoc') throw new Error('lẽ ra đọc được');
    expect(kq.tuDuaVao.length).toBeGreaterThan(0);
    expect(kq.tuDuaVao.length).toBeLessThanOrEqual(3);
    const giam = kq.tuDuaVao.map((t) => t.giamPhanTram);
    expect(giam).toEqual([...giam].sort((a, b) => b - a));
    for (const t of kq.tuDuaVao) expect(t.giamPhanTram).toBeGreaterThan(0);

    // Tự tính lại: bỏ từng mục khỏi dãy số rồi xem % lớp đầu.
    const { vecto, cacMuc } = cauThanhDaySo(cau, m.tuDien);
    const bienThe = cacMuc.map((i) => {
      const v = vecto.slice();
      v[i] = 0;
      return v;
    });
    const [goc, ...bo] = await duDoanBoPhanLoai(m.boPhanLoai, [vecto, ...bienThe]);
    const dau = kq.lopDungDau;
    const tinhLai = cacMuc
      .map((i, k) => ({ tu: m.tuDien.muc[i], giam: ((goc?.[dau] ?? 0) - (bo[k]?.[dau] ?? 0)) * 100 }))
      .filter((t) => t.giam > 0)
      .sort((a, b) => b.giam - a.giam)
      .slice(0, 3);
    expect(kq.tuDuaVao.map((t) => t.tu)).toEqual(tinhLai.map((t) => t.tu));
    kq.tuDuaVao.forEach((t, k) => expect(t.giamPhanTram).toBeCloseTo(tinhLai[k]?.giam ?? NaN, 4));
  });

  it('V.1 bước 4: chỉ lấy từ làm giảm % lớp đầu; từ của lớp khác (bỏ đi thì % tăng) không tính', async () => {
    const m = await hoc();
    const kq = await docThu(m, 'phở mưa');
    if (kq.loai !== 'doc-duoc') throw new Error('lẽ ra đọc được');
    expect(kq.tenLopDungDau).toBe('Thời tiết');
    expect(kq.tuDuaVao.map((t) => t.tu)).toEqual(['mưa']);
  });

  it('BR-V06, luồng 4a: câu toàn từ lạ thì báo chưa gặp, không trả lớp nào', async () => {
    const m = await hoc();
    const kq = await docThu(m, 'xyz qwerty lorem');
    expect(kq).toEqual({ loai: 'chua-gap', thongBao: 'Máy chưa gặp từ nào trong câu này.' });
  });

  it('BR-V04, V.4: câu gõ kiểu dựng sẵn và kiểu tổ hợp cho cùng kết quả', async () => {
    const m = await hoc();
    const dungSan = 'Thời tiết hôm nay có mưa';
    expect(await docThu(m, dungSan.normalize('NFD'))).toEqual(await docThu(m, dungSan.normalize('NFC')));
  });

  it('BR-V03: câu trống hay quá 300 ký tự thì báo lỗi, không đọc', async () => {
    const m = await hoc();
    expect((await loiCua(docThu(m, '   '))).ma).toBe('BR-V03');
    expect((await loiCua(docThu(m, 'a'.repeat(301)))).ma).toBe('BR-V03');
    expect((await loiCua(docThu(m, '!!! ???'))).ma).toBe('BR-V03');
  });

  it('câu một từ đã biết: từ máy dựa vào chính là từ đó', async () => {
    const m = await hoc();
    const kq = await docThu(m, 'phở');
    if (kq.loai !== 'doc-duoc') throw new Error('lẽ ra đọc được');
    expect(kq.tuDuaVao.map((t) => t.tu)).toEqual(['phở']);
  });

  it('V.4, NFR-03: đọc thử liên tục 500 câu không làm tăng số tensor', async () => {
    const m = await hoc();
    await docThu(m, 'trời mưa');
    const moc = thongTinBoNho().soTensor;
    for (let i = 0; i < 500; i++) await docThu(m, i % 2 === 0 ? 'trời mưa to' : 'bóng đá và phở');
    expect(thongTinBoNho().soTensor).toBe(moc);
  });

  it('giải phóng rồi đọc thử thì báo lỗi có mã; giải phóng hai lần không lỗi', async () => {
    const m = await hoc();
    giaiPhongMoHinhDoc(m);
    giaiPhongMoHinhDoc(m);
    expect((await loiCua(docThu(m, 'trời mưa'))).ma).toBe('NOI-BO');
  });
});
