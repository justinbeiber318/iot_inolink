import { strToU8, unzipSync, Zip, ZipDeflate, ZipPassThrough, zipSync, type Zippable } from 'fflate';
import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { docFileHlm, nangPhienBan, taoFileHlm, type TuyChonXuat } from '../../../src/chung/hlm/index.js';
import type { GoiMoHinh } from '../../../src/chung/khuon-module.js';

const MB = 1024 * 1024;

const goiNghe: GoiMoHinh = {
  tep: { 'model.json': strToU8('{"lop":3}'), 'weights.bin': new Uint8Array([1, 2, 3, 4]) },
  tenLop: ['Tiếng ồn nền', 'Vỗ tay', 'Huýt sáo'],
  moHinhNen: 'yamnet-v1',
};

const xuatNghe = (them: Partial<TuyChonXuat> = {}) =>
  taoFileHlm({ chucNang: 'nghe', goi: goiNghe, ngayTao: new Date('2026-12-21T08:00:00Z'), ...them });

const manifestHopLe = {
  formatVersion: 1,
  feature: 'nghe',
  baseModel: 'yamnet-v1',
  classes: ['Tiếng ồn nền', 'Vỗ tay'],
  appVersion: '0.1.0',
  createdAt: '2026-12-21',
  hasSamples: false,
};

/** Tạo file .hlm tùy ý để thử file hỏng hay file độc. */
function zipTho(tep: Record<string, Uint8Array | string>): Uint8Array {
  const vao: Zippable = {};
  for (const [ten, noiDung] of Object.entries(tep)) vao[ten] = typeof noiDung === 'string' ? strToU8(noiDung) : noiDung;
  return zipSync(vao);
}

const fileVoiManifest = (manifest: unknown, them: Record<string, Uint8Array | string> = {}) =>
  zipTho({ 'manifest.json': JSON.stringify(manifest), 'model/model.json': '{}', ...them });

/** Zip ghép theo luồng: cho phép tên trùng và file rất lớn mà không giữ hết trong bộ nhớ. */
function zipLuong(tep: { ten: string; soMB?: number; noiDung?: Uint8Array }[]): Uint8Array {
  const phan: Uint8Array[] = [];
  const zip = new Zip((_loi, du) => phan.push(du));
  const mb = new Uint8Array(MB);
  for (const t of tep) {
    if (t.soMB !== undefined) {
      const f = new ZipDeflate(t.ten, { level: 9 });
      zip.add(f);
      for (let i = 0; i < t.soMB; i++) f.push(mb, i === t.soMB - 1);
    } else {
      const f = new ZipPassThrough(t.ten);
      zip.add(f);
      f.push(t.noiDung ?? new Uint8Array(0), true);
    }
  }
  zip.end();
  const ket = new Uint8Array(phan.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of phan) {
    ket.set(p, o);
    o += p.length;
  }
  return ket;
}

describe('UC-X1, UC-I1: xuất rồi nhập lại', () => {
  it('nhập lại được đúng mô hình, tên lớp, mô hình nền', async () => {
    const ket = await docFileHlm(await xuatNghe(), { chucNang: 'nghe' });
    expect(ket.goi.tenLop).toEqual(goiNghe.tenLop);
    expect(ket.goi.moHinhNen).toBe('yamnet-v1');
    expect(Object.keys(ket.goi.tep).sort()).toEqual(['model.json', 'weights.bin']);
    expect([...(ket.goi.tep['weights.bin'] ?? [])]).toEqual([1, 2, 3, 4]);
    expect(ket.manifest).toEqual({ ...manifestHopLe, classes: goiNghe.tenLop, appVersion: CAU_HINH.fileHlm.phienBanUngDung });
  });

  it('BA 10.1: file là zip gồm manifest.json và model/', async () => {
    const ten = Object.keys(unzipSync(await xuatNghe())).sort();
    expect(ten).toEqual(['manifest.json', 'model/model.json', 'model/weights.bin']);
  });

  it('chức năng không dùng mô hình nền ghi baseModel null', async () => {
    const goi: GoiMoHinh = { tep: { 'cay.json': strToU8('{}') }, tenLop: ['Mưa', 'Không mưa'], moHinhNen: null };
    const ket = await docFileHlm(await taoFileHlm({ chucNang: 'du-doan', goi }));
    expect(ket.manifest.baseModel).toBeNull();
    expect(ket.manifest.feature).toBe('du-doan');
  });
});

describe('BR-X03, UC-X2, P12: dữ liệu mẫu', () => {
  const mau = { 'Vỗ tay/1.wav': new Uint8Array([9, 9]) };

  it('BR-X03: mặc định không kèm mẫu dù có truyền mẫu vào', async () => {
    const file = await xuatNghe({ mau });
    expect(Object.keys(unzipSync(file)).some((t) => t.startsWith('samples/'))).toBe(false);
    const ket = await docFileHlm(file);
    expect(ket.manifest.hasSamples).toBe(false);
  });

  it('P12: mở file không kèm mẫu vẫn dùng được, không có mẫu', async () => {
    const ket = await docFileHlm(await xuatNghe());
    expect(ket.mau).toBeNull();
  });

  it('UC-X2: chọn kèm mẫu thì nhập lại được mẫu', async () => {
    const ket = await docFileHlm(await xuatNghe({ mau, kemDuLieuMau: true }));
    expect(ket.manifest.hasSamples).toBe(true);
    expect(ket.mau && [...(ket.mau['Vỗ tay/1.wav'] ?? [])]).toEqual([9, 9]);
  });
});

describe('BR-X05, P10: giới hạn dung lượng, chống zip bomb', () => {
  it('chặn file nén quá 50 MB trước khi giải nén', async () => {
    const file = new Uint8Array(CAU_HINH.fileHlm.dungLuongNenToiDa + 1);
    await expect(docFileHlm(file)).rejects.toMatchObject({ ma: 'BR-X05' });
  });

  it('chặn zip bomb: 300 KB nén ra 300 MB, dừng khi đếm byte thật vượt 200 MB', async () => {
    const bom = zipLuong([{ ten: 'manifest.json', noiDung: strToU8(JSON.stringify(manifestHopLe)) }, { ten: 'model/bom.bin', soMB: 300 }]);
    expect(bom.length).toBeLessThan(MB);
    await expect(docFileHlm(bom)).rejects.toMatchObject({ ma: 'BR-X05' });
  });

  it('chặn khi nhiều tệp nhỏ cộng lại vượt 200 MB', async () => {
    const bom = zipLuong([
      { ten: 'manifest.json', noiDung: strToU8(JSON.stringify(manifestHopLe)) },
      { ten: 'model/a.bin', soMB: 110 },
      { ten: 'model/b.bin', soMB: 110 },
    ]);
    await expect(docFileHlm(bom)).rejects.toMatchObject({ ma: 'BR-X05' });
  });

  it('chặn file có quá 2.000 tệp bên trong', async () => {
    const tep: Record<string, string> = { 'manifest.json': JSON.stringify(manifestHopLe) };
    for (let i = 0; i < CAU_HINH.fileHlm.soTepToiDa; i++) tep[`model/t${i}`] = '';
    await expect(docFileHlm(zipTho(tep))).rejects.toMatchObject({ ma: 'BR-X05' });
  });

  it('chặn tờ khai manifest.json quá lớn trước khi đọc JSON', async () => {
    const lon = { ...manifestHopLe, appVersion: '0.1.0', classes: Array.from({ length: 5000 }, (_, i) => `Lớp số ${i}`) };
    await expect(docFileHlm(fileVoiManifest(lon))).rejects.toMatchObject({ ma: 'BR-X05' });
  });
});

describe('UC-I2, BR-X06, NFR-10: chỉ đọc đúng cấu trúc đã khai báo', () => {
  it.each([
    ['không phải zip', strToU8('đây không phải file zip '.repeat(50))],
    ['zip rỗng', zipTho({})],
    ['thiếu manifest.json', zipTho({ 'model/model.json': '{}' })],
    ['manifest không phải JSON', zipTho({ 'manifest.json': '{feature: nghe', 'model/model.json': '{}' })],
    ['không có model/', zipTho({ 'manifest.json': JSON.stringify(manifestHopLe) })],
  ])('báo file không hợp lệ: %s', async (_moTa, file) => {
    await expect(docFileHlm(file)).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it.each([
    ['thừa trường lạ', { ...manifestHopLe, script: 'alert(1)' }],
    ['sai kiểu', { ...manifestHopLe, hasSamples: 'không' }],
    ['chức năng lạ', { ...manifestHopLe, feature: 'hack' }],
    ['tên lớp rỗng', { ...manifestHopLe, classes: [''] }],
    ['tên lớp quá dài', { ...manifestHopLe, classes: ['a'.repeat(CAU_HINH.fileHlm.doDaiTenLopToiDa + 1)] }],
    ['quá nhiều lớp', { ...manifestHopLe, classes: Array.from({ length: CAU_HINH.fileHlm.soLopToiDa + 1 }, (_, i) => `L${i}`) }],
    ['ngày sai', { ...manifestHopLe, createdAt: '21/12/2026' }],
    ['ngày không có thật', { ...manifestHopLe, createdAt: '2026-99-99' }],
    ['phiên bản không phải số nguyên', { ...manifestHopLe, formatVersion: 1.5 }],
  ])('tờ khai sai cấu trúc: %s', async (_moTa, manifest) => {
    await expect(docFileHlm(fileVoiManifest(manifest))).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it.each([
    '../ngoai.txt',
    'model/../../ngoai.txt',
    '/model/tuyet-doi.bin',
    'model\\..\\ngoai.bin',
    'C:/Windows/x.bin',
    'model/./a.bin',
    'model//a.bin',
    'khac/a.bin',
    'model',
    'model/a\u0000.bin',
    'model/a\\..\\..\\b',
    'model/C:x',
    'model/a:b',
    'model/__proto__',
    'samples/constructor/x.wav',
    `model/${'a/'.repeat(10)}x.bin`,
  ])('tên tệp bên trong không hợp lệ: %j', async (ten) => {
    await expect(docFileHlm(fileVoiManifest(manifestHopLe, { [ten]: 'x' }))).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it('thư mục con hợp lệ trong zip (do công cụ nén khác tạo) được bỏ qua, không lỗi', async () => {
    const file = zipLuong([
      { ten: 'manifest.json', noiDung: strToU8(JSON.stringify(manifestHopLe)) },
      { ten: 'model/' },
      { ten: 'model/model.json', noiDung: strToU8('{}') },
    ]);
    const ket = await docFileHlm(file);
    expect(Object.keys(ket.goi.tep)).toEqual(['model.json']);
  });

  it('hai tệp trùng tên thì báo lỗi, không lấy bừa một cái', async () => {
    const file = zipLuong([
      { ten: 'manifest.json', noiDung: strToU8(JSON.stringify(manifestHopLe)) },
      { ten: 'model/model.json', noiDung: strToU8('{"a":1}') },
      { ten: 'model/model.json', noiDung: strToU8('{"a":2}') },
    ]);
    await expect(docFileHlm(file)).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it('JSON có khóa __proto__ bị từ chối như trường lạ, không lọt vào tờ khai', async () => {
    const doc = `{"__proto__":{"daBiHong":true},${JSON.stringify(manifestHopLe).slice(1)}`;
    await expect(docFileHlm(zipTho({ 'manifest.json': doc, 'model/model.json': '{}' }))).rejects.toMatchObject({
      ma: 'BR-X06',
    });
    expect(({} as Record<string, unknown>).daBiHong).toBeUndefined();
  });

  it('hasSamples nói có mẫu mà không có samples/ thì báo lỗi, và ngược lại', async () => {
    await expect(docFileHlm(fileVoiManifest({ ...manifestHopLe, hasSamples: true }))).rejects.toMatchObject({
      ma: 'BR-X06',
    });
    await expect(docFileHlm(fileVoiManifest(manifestHopLe, { 'samples/a.wav': 'x' }))).rejects.toMatchObject({
      ma: 'BR-X06',
    });
  });

  it('câu báo lỗi là tiếng Việt, không chép nguyên văn lỗi của Zod hay nội dung file', async () => {
    const loi: unknown = await docFileHlm(fileVoiManifest({ ...manifestHopLe, script: 'alert(1)' })).catch((e: unknown) => e);
    expect(loi).toMatchObject({ ma: 'BR-X06', thongBao: expect.stringMatching(/hợp lệ/) as unknown });
    expect(JSON.stringify((loi as { thongBao: string }).thongBao)).not.toContain('alert');
  });
});

describe('BR-X04: phiên bản định dạng', () => {
  it('file mới hơn ứng dụng thì báo cần cập nhật ứng dụng', async () => {
    const loi: unknown = await docFileHlm(fileVoiManifest({ ...manifestHopLe, formatVersion: 2 })).catch((e: unknown) => e);
    expect(loi).toMatchObject({ ma: 'BR-X04', thongBao: expect.stringMatching(/cập nhật/) as unknown });
  });

  it('file cũ được chuyển lần lượt qua từng bước lên bản hiện tại', () => {
    const fileCu: { manifest: Record<string, unknown> } = { manifest: { formatVersion: 1 } };
    const ket = nangPhienBan(fileCu, 3, {
      1: (f) => ({ manifest: { ...f.manifest, formatVersion: 2, b2: true } }),
      2: (f) => ({ manifest: { ...f.manifest, formatVersion: 3, b3: true } }),
    });
    expect(ket.manifest).toEqual({ formatVersion: 3, b2: true, b3: true });
  });

  it('file cũ mà thiếu bước chuyển thì báo không mở được, không đoán', () => {
    expect(() => nangPhienBan({ manifest: { formatVersion: 1 } }, 3, {})).toThrow(
      expect.objectContaining({ ma: 'BR-X04' }),
    );
  });
});

describe('BR-X07: file của chức năng khác', () => {
  it('báo rõ file thuộc chức năng nào', async () => {
    const loi: unknown = await docFileHlm(await xuatNghe(), { chucNang: 'nhin' }).catch((e: unknown) => e);
    expect(loi).toMatchObject({
      ma: 'BR-X07',
      thongBao: 'Đây là mô hình của Dạy máy nghe, hãy mở trong Dạy máy nghe.',
    });
  });
});

describe('BR-X01: mô hình nền không nằm trong file, chỉ kiểm tra khớp', () => {
  it('file không chứa mô hình nền', async () => {
    const ten = Object.keys(unzipSync(await xuatNghe()));
    expect(ten.some((t) => /yamnet|mobilenet/i.test(t))).toBe(false);
  });

  it.each([
    ['mô hình nền của chức năng khác', 'mobilenet-v2-1.0-224'],
    ['mô hình nền lạ', 'yamnet-v9'],
    ['thiếu mô hình nền', null],
  ])('nhập: %s thì báo lỗi', async (_moTa, baseModel) => {
    await expect(docFileHlm(fileVoiManifest({ ...manifestHopLe, baseModel }))).rejects.toMatchObject({ ma: 'BR-X01' });
  });

  it('xuất: không ghi ra file mà lúc nhập sẽ bị từ chối', async () => {
    await expect(taoFileHlm({ chucNang: 'nghe', goi: { ...goiNghe, moHinhNen: null } })).rejects.toMatchObject({
      ma: 'BR-X01',
    });
  });

  it('Chia nhóm dùng được cả có và không có MobileNet (ảnh hoặc bảng số)', async () => {
    for (const moHinhNen of [null, 'mobilenet-v2-1.0-224']) {
      const goi: GoiMoHinh = { tep: { 'tam.json': strToU8('[]') }, tenLop: ['Nhóm 1'], moHinhNen };
      const ket = await docFileHlm(await taoFileHlm({ chucNang: 'chia-nhom', goi }), { chucNang: 'chia-nhom' });
      expect(ket.manifest.baseModel).toBe(moHinhNen);
    }
  });
});

describe('xuất: tên tệp do module đưa vào cũng phải hợp lệ', () => {
  it.each(['../thoat.bin', 'a/../../b', '__proto__'])('từ chối %j', async (ten) => {
    await expect(
      taoFileHlm({ chucNang: 'nghe', goi: { ...goiNghe, tep: { [ten]: new Uint8Array(1) } } }),
    ).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it('UC-X1: từ chối gói không có tệp mô hình nào', async () => {
    await expect(taoFileHlm({ chucNang: 'nghe', goi: { ...goiNghe, tep: {} } })).rejects.toMatchObject({ ma: 'UC-X1' });
  });

  it.each([
    ['tên lớp quá dài', ['a'.repeat(CAU_HINH.fileHlm.doDaiTenLopToiDa + 1)]],
    ['tên lớp rỗng', ['']],
    ['quá nhiều lớp', Array.from({ length: CAU_HINH.fileHlm.soLopToiDa + 1 }, (_, i) => `L${i}`)],
  ])('UC-X1, NFR-07: %s thì báo câu dành cho lúc xuất, không nói file hỏng', async (_moTa, tenLop) => {
    const loi: unknown = await taoFileHlm({ chucNang: 'nghe', goi: { ...goiNghe, tenLop } }).catch((e: unknown) => e);
    expect(loi).toMatchObject({ ma: 'UC-X1', thongBao: expect.stringMatching(/xuất lại/) as unknown });
  });

  it.each([
    [0, 30],
    [23, 30],
  ])('BA 10.1: createdAt là ngày theo giờ máy, cả lúc %i giờ %i', async (gio, phut) => {
    const ket = await docFileHlm(await xuatNghe({ ngayTao: new Date(2026, 11, 22, gio, phut) }));
    expect(ket.manifest.createdAt).toBe('2026-12-22');
  });

  it('đồng hồ máy sai năm (1970) vẫn xuất được, lỗi không phải tiếng Anh của fflate', async () => {
    const ket = await docFileHlm(await xuatNghe({ ngayTao: new Date(1970, 0, 1) }));
    expect(ket.manifest.createdAt).toBe('1970-01-01');
  });

  it('P16: câu báo lấy số từ cấu hình', async () => {
    const loi: unknown = await docFileHlm(new Uint8Array(CAU_HINH.fileHlm.dungLuongNenToiDa + 1)).catch((e: unknown) => e);
    expect(loi).toMatchObject({ thongBao: 'File quá lớn. File .hlm tối đa 50 MB.' });
  });
});

describe('BR-X06, BR-X02: file hỏng hay bị cắt cụt không được nhận âm thầm', () => {
  const trongSo = Uint8Array.from({ length: 64 }, (_, i) => (i * 37) % 256);
  const fileKhongNen = () =>
    zipSync(
      {
        'manifest.json': strToU8(JSON.stringify(manifestHopLe)),
        'model/model.json': strToU8('{}'),
        'model/weights.bin': trongSo,
        'model/them.bin': new Uint8Array(32),
      },
      { level: 0 },
    );
  const viTriTrongSo = (file: Uint8Array) => {
    for (let i = 0; i + trongSo.length <= file.length; i++) {
      if (trongSo.every((b, k) => file[i + k] === b)) return i;
    }
    throw new Error('không thấy trọng số trong file thử');
  };

  it('file nguyên vẹn đọc được, trọng số là mảng riêng không dính cả file zip', async () => {
    const ket = await docFileHlm(fileKhongNen());
    const w = ket.goi.tep['weights.bin'];
    expect(w && [...w]).toEqual([...trongSo]);
    expect(w?.byteOffset).toBe(0);
    expect(w?.buffer.byteLength).toBe(trongSo.length);
  });

  it('đảo một bit trong trọng số thì báo file hỏng (CRC-32)', async () => {
    const file = fileKhongNen();
    const i = viTriTrongSo(file) + 10;
    file[i] = (file[i] ?? 0) ^ 1;
    await expect(docFileHlm(file)).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it('file bị cắt ở ranh giới giữa hai tệp thì báo hỏng, không bỏ qua tệp sau', async () => {
    const file = fileKhongNen();
    const batDauTepCuoi = file.lastIndexOf(0x50, viTriTrongSo(file) + trongSo.length + 4);
    await expect(docFileHlm(file.subarray(0, batDauTepCuoi + 20))).rejects.toMatchObject({ ma: 'BR-X06' });
    await expect(docFileHlm(file.subarray(0, file.length - 30))).rejects.toMatchObject({ ma: 'BR-X06' });
  });

  it('crc32 đúng giá trị chuẩn', async () => {
    const { crc32 } = await import('../../../src/chung/hlm/index.js');
    expect(crc32(strToU8('123456789'))).toBe(0xcbf43926);
  });
});
