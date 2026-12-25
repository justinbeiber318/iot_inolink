import { describe, expect, it } from 'vitest';
import { CAU_HINH } from '../../../src/chung/cau-hinh.js';
import { LoiHuanLuyenMay } from '../../../src/chung/loi.js';
import { docWav, kiemTraAmGiaiMa, nhanDangTepAm } from '../../../src/modules/nghe/tep-am.js';
import { songSin, taoWav } from './am-mau.js';

function bat(f: () => unknown): LoiHuanLuyenMay {
  try {
    f();
  } catch (loi) {
    if (loi instanceof LoiHuanLuyenMay) return loi;
    throw loi;
  }
  throw new Error('không ném lỗi');
}

function bytes(...so: number[]): Uint8Array {
  const b = new Uint8Array(64);
  b.set(so);
  return b;
}
const chu = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));

describe('nhanDangTepAm: đọc định dạng từ byte đầu file (P61)', () => {
  it('P61: nhận WAV, MP3, AAC, OGG, FLAC, M4A, WebM theo chữ ký', () => {
    expect(nhanDangTepAm(taoWav([new Float32Array(10)]))).toBe('wav');
    expect(nhanDangTepAm(bytes(...chu('ID3'), 4, 0))).toBe('mp3');
    expect(nhanDangTepAm(bytes(0xff, 0xfb, 0x90, 0x00))).toBe('mp3'); // MPEG-1 layer 3
    expect(nhanDangTepAm(bytes(0xff, 0xf1, 0x50, 0x80))).toBe('aac'); // ADTS
    expect(nhanDangTepAm(bytes(...chu('OggS'), 0))).toBe('ogg');
    expect(nhanDangTepAm(bytes(...chu('fLaC')))).toBe('flac');
    expect(nhanDangTepAm(bytes(0, 0, 0, 0x20, ...chu('ftypM4A ')))).toBe('mp4');
    expect(nhanDangTepAm(bytes(0x1a, 0x45, 0xdf, 0xa3))).toBe('webm');
  });

  it('P61: file chữ, ảnh, zip hay quá ngắn thì không nhận', () => {
    expect(nhanDangTepAm(new TextEncoder().encode('xin chào, đây không phải âm thanh'))).toBeNull();
    expect(nhanDangTepAm(bytes(0x89, 0x50, 0x4e, 0x47))).toBeNull();
    expect(nhanDangTepAm(bytes(0x50, 0x4b, 0x03, 0x04))).toBeNull();
    expect(nhanDangTepAm(bytes(...chu('RIFF'), 0, 0, 0, 0, ...chu('AVI ')))).toBeNull();
    expect(nhanDangTepAm(new Uint8Array([0xff]))).toBeNull();
    expect(nhanDangTepAm(new Uint8Array(0))).toBeNull();
  });

  it('P61: byte 0xFF đầu file mà sai lớp MPEG thì không phải MP3', () => {
    expect(nhanDangTepAm(bytes(0xff, 0x00))).toBeNull();
    expect(nhanDangTepAm(bytes(0xff, 0xe0, 0))).toBeNull(); // lớp 00 là dự trữ
    expect(nhanDangTepAm(bytes(0xff, 0xea, 0))).toBeNull(); // phiên bản 01 là dự trữ
    expect(nhanDangTepAm(bytes(0xff, 0xfd, 0))).toBeNull(); // lớp II, không phải MP3
  });
});

describe('docWav: đọc WAV bằng TypeScript (P61)', () => {
  const sin = songSin(440, 16_000, 1600);

  it('BR-N05: WAV 16 bit một kênh ra đúng số, đúng tần số', () => {
    const am = docWav('a.wav', taoWav([sin], { tanSo: 16_000 }));
    expect(am.tanSo).toBe(16_000);
    expect(am.kenh).toHaveLength(1);
    expect(am.kenh[0]).toHaveLength(1600);
    for (let i = 0; i < 1600; i += 37) expect(am.kenh[0]![i]).toBeCloseTo(sin[i]!, 4);
  });

  it('P61: đọc được 8 bit (không dấu), 24 bit, 32 bit nguyên, 32 bit thực, dạng EXTENSIBLE', () => {
    for (const tuyChon of [
      { soBit: 8 as const },
      { soBit: 24 as const },
      { soBit: 32 as const },
      { soBit: 32 as const, dinhDang: 3 as const },
      { soBit: 16 as const, dinhDang: 0xfffe as const },
      { soBit: 32 as const, dinhDang: 0xfffe as const, soThuc: true },
    ]) {
      const am = docWav('a.wav', taoWav([sin], { tanSo: 22_050, ...tuyChon }));
      expect(am.tanSo).toBe(22_050);
      const saiSo = tuyChon.soBit === 8 ? 0.01 : 1e-4;
      for (let i = 0; i < 1600; i += 41) expect(Math.abs(am.kenh[0]![i]! - sin[i]!)).toBeLessThan(saiSo);
    }
  });

  it('P61: hai kênh tách đúng kênh trái, kênh phải', () => {
    const phai = songSin(1000, 48_000, 1600, 0.25);
    const am = docWav('a.wav', taoWav([sin, phai], { tanSo: 48_000 }));
    expect(am.kenh).toHaveLength(2);
    expect(am.kenh[0]![100]).toBeCloseTo(sin[100]!, 4);
    expect(am.kenh[1]![100]).toBeCloseTo(phai[100]!, 4);
  });

  it('P61: bỏ qua khối lạ có độ dài lẻ (có byte đệm) trước khối data', () => {
    const am = docWav('a.wav', taoWav([sin], { khoiLa: 7 }));
    expect(am.kenh[0]![5]).toBeCloseTo(sin[5]!, 4);
  });

  it('P61: máy ghi chưa chốt file (RIFF và data cùng khai 0 hay 0xFFFFFFFF) thì lấy phần còn lại', () => {
    for (const khai of [0, 0xffffffff]) {
      const am = docWav('a.wav', taoWav([sin], { doDaiDataKhai: khai, doDaiRiffKhai: khai }));
      expect(am.kenh[0]).toHaveLength(1600);
    }
  });

  it('P61: RIFF đã chốt mà data khai 0 thì data rỗng, không đọc khối phía sau thành tiếng', () => {
    const am = docWav('a.wav', taoWav([new Float32Array(0)], { doDaiDataKhai: 0, khoiSauData: 16_000 }));
    expect(am.kenh[0]).toHaveLength(0);
    // Khai 0xFFFFFFFF mà RIFF đã chốt: dài hơn phần có thật, từ chối.
    const loi = bat(() => docWav('a.wav', taoWav([new Float32Array(0)], { doDaiDataKhai: 0xffffffff, khoiSauData: 16_000 })));
    expect(loi.ma).toBe('UC-N2');
  });

  it('P61: khối data khai dài hơn phần có thật thì báo lỗi, không cắt cụt âm thầm', () => {
    const loi = bat(() => docWav('vo.wav', taoWav([sin], { doDaiDataKhai: 3200 + 2000 })));
    expect(loi.ma).toBe('UC-N2');
    expect(loi.viTri).toEqual({ tep: 'vo.wav' });
    expect(loi.thongBao).toContain('vo.wav');
  });

  it('P61: thiếu khối fmt, thiếu khối data, phần đầu cụt đều báo UC-N2', () => {
    expect(bat(() => docWav('a.wav', taoWav([sin], { boFmt: true }))).ma).toBe('UC-N2');
    expect(bat(() => docWav('a.wav', taoWav([sin], { boData: true }))).ma).toBe('UC-N2');
    expect(bat(() => docWav('a.wav', taoWav([sin]).subarray(0, 30))).ma).toBe('UC-N2');
    expect(bat(() => docWav('a.wav', new Uint8Array(8))).ma).toBe('UC-N2');
  });

  it('P61: số kênh, block align, số bit, tần số lạ đều từ chối', () => {
    const { tanSoGocToiThieu, tanSoGocToiDa, soKenhToiDa } = CAU_HINH.nghe;
    expect(bat(() => docWav('a.wav', taoWav([sin], { soKenhKhai: 0 }))).ma).toBe('UC-N2');
    expect(bat(() => docWav('a.wav', taoWav(Array.from({ length: soKenhToiDa + 1 }, () => sin)))).ma).toBe('UC-N2');
    expect(docWav('a.wav', taoWav(Array.from({ length: soKenhToiDa }, () => sin))).kenh).toHaveLength(soKenhToiDa);
    expect(bat(() => docWav('a.wav', taoWav([sin], { blockAlignKhai: 3 }))).ma).toBe('UC-N2');
    expect(bat(() => docWav('a.wav', taoWav([sin], { tanSo: tanSoGocToiThieu - 1 }))).ma).toBe('UC-N2');
    expect(bat(() => docWav('a.wav', taoWav([sin], { tanSo: tanSoGocToiDa + 1 }))).ma).toBe('UC-N2');
    expect(docWav('a.wav', taoWav([sin], { tanSo: tanSoGocToiThieu })).tanSo).toBe(tanSoGocToiThieu);
    expect(docWav('a.wav', taoWav([sin], { tanSo: tanSoGocToiDa })).tanSo).toBe(tanSoGocToiDa);
    // 8 bit dạng số thực không có.
    expect(bat(() => docWav('a.wav', taoWav([sin], { soBit: 8, dinhDang: 3 }))).ma).toBe('UC-N2');
  });

  it('P61: dài quá 60 giây thì báo theo phần đầu file, trước khi đọc số', () => {
    const { thoiLuongTepToiDaGiay } = CAU_HINH.nghe;
    const tanSo = 8_000;
    const duDai = new Float32Array(thoiLuongTepToiDaGiay * tanSo);
    expect(docWav('a.wav', taoWav([duDai], { tanSo })).kenh[0]).toHaveLength(duDai.length);
    const loi = bat(() => docWav('dai.wav', taoWav([new Float32Array(duDai.length + 1)], { tanSo })));
    expect(loi.ma).toBe('UC-N2');
    expect(loi.thongBao).toContain('60 giây');
  });
});

describe('kiemTraAmGiaiMa: kiểm âm thanh trình duyệt đã giải mã (P61)', () => {
  it('P61: đúng 16 kHz, 1 đến 8 kênh, tối đa 60 giây thì qua', () => {
    expect(() => kiemTraAmGiaiMa('a.mp3', { tanSo: 16_000, kenh: [new Float32Array(16_000 * 60)] })).not.toThrow();
  });

  it('P61: dài quá 60 giây, không có kênh, kênh dài khác nhau thì báo UC-N2 kèm tên file', () => {
    const tanSo = 16_000;
    const loi = bat(() => kiemTraAmGiaiMa('a.mp3', { tanSo, kenh: [new Float32Array(tanSo * 60 + 1)] }));
    expect(loi.ma).toBe('UC-N2');
    expect(loi.viTri).toEqual({ tep: 'a.mp3' });
    expect(bat(() => kiemTraAmGiaiMa('a.mp3', { tanSo, kenh: [] })).ma).toBe('UC-N2');
    expect(
      bat(() => kiemTraAmGiaiMa('a.mp3', { tanSo, kenh: [new Float32Array(10), new Float32Array(9)] })).ma,
    ).toBe('UC-N2');
    expect(bat(() => kiemTraAmGiaiMa('a.mp3', { tanSo, kenh: Array.from({ length: 9 }, () => new Float32Array(1)) })).ma).toBe(
      'UC-N2',
    );
  });

  it('P61: tần số không như đã xin trình duyệt thì báo NOI-BO', () => {
    expect(bat(() => kiemTraAmGiaiMa('a.mp3', { tanSo: 44_100, kenh: [new Float32Array(10)] })).ma).toBe('NOI-BO');
  });
});
