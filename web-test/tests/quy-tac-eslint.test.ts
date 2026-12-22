import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint({
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  overrideConfig: [tseslint.configs.disableTypeChecked],
});

async function cacLuatBiPham(code: string): Promise<string[]> {
  const [ketQua] = await eslint.lintText(code, { filePath: 'src/main.ts' });
  if (!ketQua) throw new Error('ESLint không trả kết quả');
  return ketQua.messages.map((m) => m.ruleId ?? `loi-cu-phap: ${m.message}`);
}

describe('I4: tên cột, tên lớp, tên nhóm chỉ hiện dạng chữ, không thành HTML', () => {
  it.each([
    'export function f(o: HTMLElement, s: string) { o.innerHTML = s; }',
    'export function f(o: HTMLElement, s: string) { o.outerHTML = s; }',
    "export function f(o: HTMLElement, s: string) { o.insertAdjacentHTML('beforeend', s); }",
    'export function f(s: string) { document.write(s); }',
    'export function f(s: string) { document.writeln(s); }',
    'export function f(o: HTMLElement, s: string) { o.setHTMLUnsafe(s); }',
    'export function f(r: Range, s: string) { return r.createContextualFragment(s); }',
    'export function f(o: HTMLIFrameElement, s: string) { o.srcdoc = s; }',
  ])('chặn %s', async (code) => {
    expect(await cacLuatBiPham(code)).toContain('no-restricted-properties');
  });

  it('cho phép textContent', async () => {
    expect(await cacLuatBiPham('export function f(o: HTMLElement, s: string) { o.textContent = s; }')).toEqual([]);
  });
});

describe('P1: trang test dùng thư viện như web thật, qua một cửa', () => {
  it.each([
    "import { a } from '@huan-luyen-may/thu-vien/src/chung/loi';\nexport const b = a;\n",
    "import { a } from '../../thu-vien/src/chung/doc-bang';\nexport const b = a;\n",
    "import { a } from '../../thu-vien/dist/index.js';\nexport const b = a;\n",
    "import { a } from '@huan-luyen-may/thu-vien/package.json';\nexport const b = a;\n",
    "import * as tf from '@tensorflow/tfjs';\nexport const b = tf;\n",
    "import * as XLSX from 'xlsx';\nexport const b = XLSX;\n",
  ])('chặn %j', async (code) => {
    expect(await cacLuatBiPham(code)).toContain('no-restricted-imports');
  });

  it('cho phép cửa chung của thư viện', async () => {
    const code = "import { moKho } from '@huan-luyen-may/thu-vien';\nexport const b = moKho;\n";
    expect(await cacLuatBiPham(code)).toEqual([]);
  });
});
