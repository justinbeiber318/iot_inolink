import { readFileSync } from 'node:fs';
import { strToU8 } from 'fflate';
import type * as tf from '@tensorflow/tfjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { docFileHlm, taoFileHlm } from '../../../src/chung/hlm/index.js';
import type { GoiMoHinh } from '../../../src/chung/khuon-module.js';
import type { AnhVuong } from '../../../src/chung/nhan-anh.js';
import { datLaiLopMl } from '../../../src/ml/backend.js';
import { MO_HINH_NEN_ANH, SO_DAC_TRUNG_ANH } from '../../../src/ml/dac-trung.js';
import { caiDatMoHinhNen, layMoHinhNen } from '../../../src/ml/mo-hinh-nen.js';
import { chiaNhomAnh, goiYKAnh, moduleChiaNhom, xepAnhMoi, type AnhCoTen } from '../../../src/modules/chia-nhom/index.js';

const THU_MUC = new URL('../../../../public-models/', import.meta.url);
const GOC = '/mo-hinh-nen/';
const CANH = CAU_HINH.nhin.canhAnh;

function taiTep(url: string): Promise<ArrayBuffer> {
  const b = readFileSync(new URL(url.slice(GOC.length), THU_MUC));
  return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

/** Ảnh một màu chủ đạo (0 đỏ, 1 lục, 2 lam) có nhiễu theo hạt giống: ba loại khác hẳn nhau. */
function anhMau(mau: number, hat: number): AnhVuong {
  const diem = new Uint8Array(CANH * CANH * 3);
  let s = hat * 2654435761 + mau * 97;
  for (let i = 0; i < diem.length; i++) {
    s = (s * 1103515245 + 12345) >>> 0;
    const nhieu = s % 60;
    diem[i] = i % 3 === mau ? 180 + (nhieu % 60) : nhieu;
  }
  return { canh: CANH, diem };
}

const TEN_MAU = ['do', 'luc', 'lam'];
/** 3 loại × `moiLoai` ảnh, xen kẽ thứ tự để chia nhóm không dựa vào vị trí. */
function boAnh(moiLoai = 6): AnhCoTen[] {
  return Array.from({ length: moiLoai * 3 }, (_, i) => ({ tenTep: `${TEN_MAU[i % 3]}-${i}.jpg`, anh: anhMau(i % 3, i + 1) }));
}

async function demSoAnhChay(): Promise<() => number> {
  const moHinh = await layMoHinhNen(MO_HINH_NEN_ANH);
  const goc = moHinh.predict.bind(moHinh);
  let soAnh = 0;
  vi.spyOn(moHinh, 'predict').mockImplementation((vao, cauHinh) => {
    soAnh += (vao as tf.Tensor).shape[0] ?? 0;
    return goc(vao, cauHinh);
  });
  return () => soAnh;
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  datLaiLopMl();
  caiDatMoHinhNen({ duongDanGoc: GOC, taiTep, boDem: null });
});

afterEach(() => {
  datLaiLopMl();
  caiDatMoHinhNen({});
  vi.restoreAllMocks();
});

/** Mỗi nhóm chỉ chứa đúng một loại ảnh, mỗi loại nằm trọn trong một nhóm. */
function chiaDungLoai(nhan: readonly number[], anh: readonly AnhCoTen[]): boolean {
  const loaiCuaNhom = new Map<number, string>();
  return anh.every((a, i) => {
    const loai = a.tenTep.split('-')[0] ?? '';
    const nhom = nhan[i] ?? -1;
    const daCo = loaiCuaNhom.get(nhom);
    if (daCo === undefined) loaiCuaNhom.set(nhom, loai);
    return (daCo ?? loai) === loai;
  }) && loaiCuaNhom.size === 3;
}

describe('UC-G1, BR-G05: chia nhóm ảnh bằng đặc trưng MobileNet, ngay trên máy', () => {
  it('BA 9.4 tiêu chí 2 (ảnh tổng hợp): 3 loại khác hẳn nhau được chia đúng 3 nhóm khi K = 3', async () => {
    const anh = boAnh();
    const kq = await chiaNhomAnh({ anh, k: 3, hatGiong: 1 });
    expect(chiaDungLoai(kq.nhan, anh)).toBe(true);
    expect(kq.loai).toBe('anh');
    expect(kq.tenAnh).toEqual(anh.map((a) => a.tenTep));
    expect(kq.tam[0]).toHaveLength(SO_DAC_TRUNG_ANH);
    expect(kq.toaDo).toHaveLength(anh.length);
  }, 120_000);

  it('P53: MobileNet chạy mỗi ảnh một lần; chia lại không chạy lại', async () => {
    const dem = await demSoAnhChay();
    const anh = boAnh(4);
    await chiaNhomAnh({ anh, k: 3, hatGiong: 1 });
    expect(dem()).toBe(anh.length);
    await chiaNhomAnh({ anh, k: 3, hatGiong: 2 });
    await goiYKAnh(anh, 1);
    expect(dem()).toBe(anh.length);
  }, 120_000);

  it('P55: đặc trưng ảnh không chuẩn hóa (trừ 0, chia 1), cột không có tên', async () => {
    const kq = await chiaNhomAnh({ anh: boAnh(4), k: 3, hatGiong: 1 });
    expect(kq.chuanHoa.trungBinh.every((v) => v === 0)).toBe(true);
    expect(kq.chuanHoa.doLech.every((v) => v === 1)).toBe(true);
    expect(kq.chuanHoa.doLech).toHaveLength(SO_DAC_TRUNG_ANH);
    expect([kq.cot, kq.soDongTrongFile]).toEqual([[], []]);
  }, 120_000);

  it('UC-G3: gợi ý K trên ảnh chọn được 3 cho 3 loại', async () => {
    expect((await goiYKAnh(boAnh(), 1)).kTot).toBe(3);
  }, 120_000);

  it('UC-G2 bước 7: ảnh mới vào nhóm của các ảnh cùng loại', async () => {
    const anh = boAnh(4);
    const kq = await chiaNhomAnh({ anh, k: 3, hatGiong: 1 });
    const ra = await xepAnhMoi(kq, anhMau(2, 999));
    expect(ra.nhom).toBe(kq.nhan[2]);
    expect(ra.tenNhom).toBe(kq.tenNhom[ra.nhom]);
  }, 120_000);

  it('BR-G02: ít hơn 3 × K ảnh thì báo trước khi chạy MobileNet', async () => {
    const dem = await demSoAnhChay();
    await expect(chiaNhomAnh({ anh: boAnh(1), k: 2, hatGiong: 1 })).rejects.toMatchObject({ ma: 'BR-G02' });
    expect(dem()).toBe(0);
  });

  it('P55: quá số ảnh tối đa thì báo UC-G1 trước khi chạy MobileNet, cả khi gọi thẳng hàm chia', async () => {
    const dem = await demSoAnhChay();
    const mot = anhMau(0, 1);
    const nhieu = Array.from({ length: CAU_HINH.chiaNhom.anhToiDa + 1 }, (_, i) => ({ tenTep: `${i}.jpg`, anh: mot }));
    await expect(chiaNhomAnh({ anh: nhieu, k: 3, hatGiong: 1 })).rejects.toMatchObject({ ma: 'UC-G1' });
    await expect(goiYKAnh(nhieu, 1)).rejects.toMatchObject({ ma: 'UC-G1' });
    expect(dem()).toBe(0);
  });

  it('UC-G2: xếp ảnh vào mô hình bảng số thì báo, không ra nhóm vô nghĩa', async () => {
    const dem = await demSoAnhChay();
    const bang = { loai: 'bang' as const, cot: ['a'], chuanHoa: { trungBinh: [0], doLech: [1] }, pca: { trungBinh: [0], thanhPhan: [[1], [0]] as [number[], number[]] }, tam: [[0], [1]], tenNhom: ['A', 'B'] };
    await expect(xepAnhMoi(bang, anhMau(0, 1))).rejects.toMatchObject({ ma: 'UC-G2' });
    expect(dem()).toBe(0);
  });

  it('BA 6a: bấm Dừng thì từ chối DA-DUNG', async () => {
    const dung = new AbortController();
    const hua = chiaNhomAnh({ anh: boAnh(4), k: 3, hatGiong: 1 }, { tinHieuDung: dung.signal });
    dung.abort();
    await expect(hua).rejects.toMatchObject({ ma: 'DA-DUNG' });
  }, 120_000);
});

describe('moduleChiaNhom với ảnh, xuất nhập (BR-G04, BR-X01, BR-X02)', () => {
  const dungMoi = () => new AbortController().signal;

  it('UC-K1: ảnh sai cỡ báo BR-H03 kèm tên file; quá nhiều ảnh báo UC-G1', () => {
    const anh = boAnh(2);
    const sai = [...anh, { tenTep: 'nho.jpg', anh: { canh: 10, diem: new Uint8Array(300) } }];
    const loi = moduleChiaNhom.kiemTraDuLieu({ loai: 'anh', anh: sai, k: 2, hatGiong: 1 }).loi;
    expect(loi.map((l) => l.ma)).toEqual(['BR-H03']);
    expect(loi[0]?.thongBao).toContain('nho.jpg');
    const nhieu = Array.from({ length: CAU_HINH.chiaNhom.anhToiDa + 1 }, (_, i) => ({ tenTep: `${i}.jpg`, anh: anh[0]?.anh ?? anhMau(0, 1) }));
    expect(moduleChiaNhom.kiemTraDuLieu({ loai: 'anh', anh: nhieu, k: 2, hatGiong: 1 }).loi.map((l) => l.ma)).toEqual(['UC-G1']);
  });

  it('BR-G04, P8: xuất rồi nhập, ảnh mới xếp giống hệt; gói khai MobileNet, không có tên ảnh', async () => {
    const anh = boAnh(4);
    const moHinh = await moduleChiaNhom.huanLuyen({ loai: 'anh', anh, k: 3, hatGiong: 1 }, () => undefined, dungMoi());
    const goi = await moduleChiaNhom.dongGoiMoHinh(moHinh);
    expect(goi.moHinhNen).toBe(MO_HINH_NEN_ANH);
    const json = new TextDecoder().decode(goi.tep['chia-nhom.json']);
    expect(json).not.toContain('.jpg');
    const file = await taoFileHlm({ chucNang: 'chia-nhom', goi });
    const moLai = await moduleChiaNhom.moGoiMoHinh((await docFileHlm(file, { chucNang: 'chia-nhom' })).goi);
    expect([moLai.loai, moLai.tam, moLai.tenNhom]).toEqual(['anh', moHinh.tam, moHinh.tenNhom]);
    expect(moLai.tenAnh).toEqual([]);
    const moi = anhMau(1, 555);
    expect(await moduleChiaNhom.duDoan(moLai, moi)).toEqual(await moduleChiaNhom.duDoan(moHinh, moi));
  }, 120_000);

  it('BR-X01, BR-X06: gói ảnh mà không khai MobileNet, hoặc sai số chiều, bị từ chối', async () => {
    // Mỗi nhóm đủ 3 ảnh để được xuất (NFR-09).
    const moHinh = await moduleChiaNhom.huanLuyen({ loai: 'anh', anh: boAnh(3), k: 3, hatGiong: 1 }, () => undefined, dungMoi());
    const goi = await moduleChiaNhom.dongGoiMoHinh(moHinh);
    const g = JSON.parse(new TextDecoder().decode(goi.tep['chia-nhom.json'])) as Record<string, unknown> & { tam: number[][] };
    const tu = (noiDung: unknown, moHinhNen: string | null): GoiMoHinh => ({
      tep: { 'chia-nhom.json': strToU8(JSON.stringify(noiDung)) },
      tenLop: [],
      moHinhNen,
    });
    await expect(moduleChiaNhom.moGoiMoHinh(tu(g, MO_HINH_NEN_ANH))).resolves.toBeTruthy();
    await expect(moduleChiaNhom.moGoiMoHinh(tu(g, null))).rejects.toMatchObject({ ma: 'BR-X06' });
    await expect(moduleChiaNhom.moGoiMoHinh(tu({ ...g, tam: g.tam.map((t) => t.slice(1)) }, MO_HINH_NEN_ANH))).rejects.toMatchObject({ ma: 'BR-X06' });
    await expect(moduleChiaNhom.moGoiMoHinh(tu({ ...g, cot: ['a'] }, MO_HINH_NEN_ANH))).rejects.toMatchObject({ ma: 'BR-X06' });
  }, 120_000);

  it('dự đoán sai loại mẫu (số liệu cho mô hình ảnh, ảnh cho mô hình bảng) thì báo UC-G2, không ném lỗi lạ', async () => {
    const moHinh = await moduleChiaNhom.huanLuyen({ loai: 'anh', anh: boAnh(2), k: 2, hatGiong: 1 }, () => undefined, dungMoi());
    const ra = await moduleChiaNhom.duDoan(moHinh, [1, 2]);
    expect([ra.xep, ra.ketQua.loi[0]?.ma]).toEqual([null, 'UC-G2']);
    const bang = { ...moHinh, loai: 'bang' as const, cot: ['a'], chuanHoa: { trungBinh: [0], doLech: [1] }, tam: [[0], [1]] };
    const ra2 = await moduleChiaNhom.duDoan(bang, anhMau(0, 1));
    expect([ra2.xep, ra2.ketQua.loi[0]?.ma]).toEqual([null, 'UC-G2']);
  }, 120_000);
});
