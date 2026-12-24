/**
 * Dựng phần đầu file JPEG, PNG, WebP tối thiểu cho test (chỉ đủ để đọc kích thước, không giải mã được).
 */
import { expect } from 'vitest';
import { LoiHuanLuyenMay } from '../../src/chung/loi.js';

function u16be(n: number): number[] {
  return [(n >> 8) & 0xff, n & 0xff];
}
function u32be(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}
function u16le(n: number): number[] {
  return [n & 0xff, (n >> 8) & 0xff];
}
function u24le(n: number): number[] {
  return [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff];
}
function u32le(n: number): number[] {
  return [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
}
function ascii(s: string): number[] {
  return [...s].map((c) => c.charCodeAt(0));
}

export function anhPng(rong: number, cao: number): Uint8Array {
  return new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...u32be(13), ...ascii('IHDR'), ...u32be(rong), ...u32be(cao),
    8, 6, 0, 0, 0, 0, 0, 0, 0,
    ...u32be(0), ...ascii('IEND'), 0xae, 0x42, 0x60, 0x82,
  ]);
}

export function anhJpeg(
  rong: number,
  cao: number,
  tuyChon: { exif?: number; progressive?: boolean; demFF?: number } = {},
): Uint8Array {
  const day: number[] = [0xff, 0xd8];
  day.push(0xff, 0xe0, ...u16be(16), ...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0);
  if (tuyChon.exif !== undefined) {
    // Đoạn APP1 dài, ruột có cả byte 0xFF và 0xC0 để chắc là đọc theo độ dài chứ không dò byte.
    const ruot = Array.from({ length: tuyChon.exif }, (_v, i) => (i % 3 === 0 ? 0xff : 0xc0));
    day.push(0xff, 0xe1, ...u16be(ruot.length + 2), ...ruot);
  }
  for (let i = 0; i < (tuyChon.demFF ?? 0); i++) day.push(0xff);
  day.push(0xff, tuyChon.progressive ? 0xc2 : 0xc0, ...u16be(17), 8, ...u16be(cao), ...u16be(rong), 3);
  day.push(1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1);
  day.push(0xff, 0xda, ...u16be(12), 3, 1, 0, 2, 0x11, 3, 0x11, 0, 0x3f, 0, 0x12, 0x34, 0xff, 0xd9);
  return new Uint8Array(day);
}

function boc(maKhoi: string, ruot: number[]): Uint8Array {
  const khoi = [...ascii(maKhoi), ...u32le(ruot.length), ...ruot];
  return new Uint8Array([...ascii('RIFF'), ...u32le(4 + khoi.length), ...ascii('WEBP'), ...khoi]);
}

export function anhWebpVp8(rong: number, cao: number): Uint8Array {
  return boc('VP8 ', [0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, ...u16le(rong), ...u16le(cao), 0, 0, 0, 0]);
}

export function anhWebpVp8l(rong: number, cao: number): Uint8Array {
  const bit = ((rong - 1) & 0x3fff) | (((cao - 1) & 0x3fff) << 14);
  return boc('VP8L', [0x2f, ...u32le(bit >>> 0), 0, 0, 0, 0]);
}

export function anhWebpVp8x(rong: number, cao: number): Uint8Array {
  return boc('VP8X', [0, 0, 0, 0, ...u24le(rong - 1), ...u24le(cao - 1), 0, 0]);
}

/** Chạy hàm, chắc rằng nó ném `LoiHuanLuyenMay`, trả lỗi đó. */
export function bangLoi(viec: () => unknown): LoiHuanLuyenMay {
  try {
    viec();
  } catch (loi) {
    expect(loi).toBeInstanceOf(LoiHuanLuyenMay);
    return loi as LoiHuanLuyenMay;
  }
  throw new Error('Không ném lỗi');
}
