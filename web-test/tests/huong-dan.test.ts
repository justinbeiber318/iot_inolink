/**
 * Việc 4.1: mỗi khối code trong docs/HUONG-DAN-THU-VIEN.md là đúng nội dung một file trong vi-du/ (được kiểm kiểu
 * và lint cùng trang test), và file nào trong vi-du/ cũng có trong tài liệu. Sửa thư viện mà quên tài liệu thì
 * kiểm kiểu hỏng; sửa vi-du mà quên tài liệu thì test này hỏng.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const goc = new URL('../', import.meta.url);
const taiLieu = readFileSync(new URL('../docs/HUONG-DAN-THU-VIEN.md', goc), 'utf-8');
const khoi = [...taiLieu.matchAll(/```ts\n([\s\S]*?)\n```/g)].map((m) => m[1] ?? '');
const tepViDu = readdirSync(new URL('vi-du/', goc)).filter((t) => t.endsWith('.ts'));

describe('4.1: tài liệu dùng thư viện khớp code mẫu đã kiểm kiểu', () => {
  it('mỗi khối ts mở đầu bằng tên file vi-du/ và khớp từng ký tự với file đó', () => {
    expect(khoi.length).toBeGreaterThan(0);
    for (const k of khoi) {
      const ten = /^\/\/ vi-du\/([a-z-]+\.ts):/.exec(k)?.[1];
      expect(ten, k.slice(0, 60)).toBeDefined();
      expect(readFileSync(new URL(`vi-du/${ten}`, goc), 'utf-8').replace(/\n$/, ''), ten).toBe(k);
    }
  });

  it('file nào trong vi-du/ cũng có trong tài liệu, mỗi file một lần', () => {
    const daDung = khoi.map((k) => /^\/\/ vi-du\/([a-z-]+\.ts):/.exec(k)?.[1]).sort();
    expect(daDung).toEqual([...tepViDu].sort());
  });
});
