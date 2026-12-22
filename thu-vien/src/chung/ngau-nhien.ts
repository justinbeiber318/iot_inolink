/**
 * Bộ sinh số có hạt giống (quy tắc 3): cùng hạt giống thì ra cùng dãy trên mọi máy, nên chạy lại
 * hay mở bài ở máy khác cho kết quả giống hệt (P8). Thuật toán mulberry32. Không đổi thuật toán:
 * đổi là các bài đã lưu hạt giống sẽ học ra kết quả khác.
 */

/** Trả hàm sinh số thực trong [0, 1). */
export function taoNgauNhien(hatGiong: number): () => number {
  let a = hatGiong >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hạt giống mới cho một bài (số nguyên 32 bit), lưu cùng bài để chạy lại được. */
export function taoHatGiong(): number {
  const so = new Uint32Array(1);
  crypto.getRandomValues(so);
  return so[0] ?? 0;
}
