import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import { CAC_CHUC_NANG } from '../src/chung/khuon-module.js';

const thuMucThuVien = fileURLToPath(new URL('..', import.meta.url));

// Tắt phần cần thông tin kiểu để lint được đoạn code giả ở đường dẫn chưa có file thật.
const eslint = new ESLint({
  cwd: thuMucThuVien,
  overrideConfig: [tseslint.configs.disableTypeChecked],
});

async function cacLuatBiPham(code: string, duongDan: string): Promise<string[]> {
  const [ketQua] = await eslint.lintText(code, { filePath: duongDan });
  if (!ketQua) throw new Error('ESLint không trả kết quả');
  return ketQua.messages.map((m) => m.ruleId ?? `loi-cu-phap: ${m.message}`);
}

const IMPORT_TFJS = "import * as tf from '@tensorflow/tfjs';\nexport const a = tf;\n";

describe('NFR-14, quy tắc 1.2: chỉ lớp ML import TensorFlow.js', () => {
  it.each([
    'src/index.ts',
    'src/chung/hlm/doc.ts',
    'src/modules/nghe/index.ts',
    'src/modules/chia-nhom/k-means.ts',
  ])('chặn @tensorflow/tfjs ở %s', async (duongDan) => {
    expect(await cacLuatBiPham(IMPORT_TFJS, duongDan)).toContain('no-restricted-imports');
  });

  it('chặn cả gói backend và gói mô hình của TF.js', async () => {
    const code =
      "import '@tensorflow/tfjs-backend-wasm';\nimport * as m from '@tensorflow-models/mobilenet';\nexport const a = m;\n";
    expect(await cacLuatBiPham(code, 'src/modules/nhin/anh.ts')).toEqual([
      'no-restricted-imports',
      'no-restricted-imports',
    ]);
  });

  it('cho phép trong src/ml/', async () => {
    expect(await cacLuatBiPham(IMPORT_TFJS, 'src/ml/backend.ts')).toEqual([]);
  });

  const IMPORT_DONG = "export const nap = () => import('@tensorflow/tfjs');\n";

  it('chặn cả import() động ngoài src/ml/', async () => {
    expect(await cacLuatBiPham(IMPORT_DONG, 'src/modules/doc/index.ts')).toContain('no-restricted-syntax');
  });

  it('cho phép import() động trong src/ml/', async () => {
    expect(await cacLuatBiPham(IMPORT_DONG, 'src/ml/mo-hinh-nen.ts')).toEqual([]);
  });
});

describe('P28: SheetJS chỉ dùng trong chung/doc-bang.ts', () => {
  const IMPORT_XLSX = "import * as XLSX from 'xlsx';\nexport const a = XLSX;\n";
  it.each(['src/modules/du-doan/index.ts', 'src/chung/hlm/doc.ts', 'src/index.ts', 'src/ml/backend.ts'])('chặn ở %s', async (duongDan) => {
    expect(await cacLuatBiPham(IMPORT_XLSX, duongDan)).toContain('no-restricted-imports');
  });
  it('cho phép ở chung/doc-bang.ts', async () => {
    expect(await cacLuatBiPham(IMPORT_XLSX, 'src/chung/doc-bang.ts')).toEqual([]);
  });
});

describe('P1, quy tắc 1.3: thư viện không phụ thuộc giao diện', () => {
  it.each([
    ["import React from 'react';\nexport const a = React;\n", 'src/modules/tu-choi/index.ts'],
    ["import * as echarts from 'echarts';\nexport const a = echarts;\n", 'src/chung/cau-hinh.ts'],
    ["import { Application } from 'pixi.js';\nexport const a = Application;\n", 'src/ml/backend.ts'],
    ["import './kieu.css';\n", 'src/index.ts'],
  ])('chặn %j ở %s', async (code, duongDan) => {
    expect(await cacLuatBiPham(code, duongDan)).toContain('no-restricted-imports');
  });
});

describe('NFR-14, quy tắc 3, P25: phụ thuộc chỉ đi xuống', () => {
  it.each([
    ["import { a } from '../nhin/index';\nexport const b = a;\n", 'src/modules/doc/index.ts'],
    ["import { a } from '../../modules/nhin/anh';\nexport const b = a;\n", 'src/modules/doc/index.ts'],
    ["import { a } from '../du-doan';\nexport const b = a;\n", 'src/modules/chia-nhom/index.ts'],
    ["import { a } from '../../nhin/anh';\nexport const b = a;\n", 'src/modules/doc/con/x.ts'],
  ])('module không import module khác: %j', async (code, duongDan) => {
    expect(await cacLuatBiPham(code, duongDan)).toContain('no-restricted-imports');
  });

  it.each([
    "import { a } from './tach-tu';\nexport const b = a;\n",
    "import { a } from '../../chung/doc-bang';\nexport const b = a;\n",
    "import { a } from '../../ml/bo-phan-loai';\nexport const b = a;\n",
  ])('module được import file của mình, phần chung, lớp ML: %j', async (code) => {
    expect(await cacLuatBiPham(code, 'src/modules/doc/index.ts')).toEqual([]);
  });

  it.each([
    ["import { a } from '../index.js';\nexport const b = a;\n", 'src/chung/doc-bang.ts'],
    ["import { a } from '../../index.js';\nexport const b = a;\n", 'src/modules/doc/index.ts'],
    ["import { a } from '../../../index';\nexport const b = a;\n", 'src/modules/doc/con/x.ts'],
  ])('không đi vòng qua src/index.ts: %j ở %s', async (code, duongDan) => {
    expect(await cacLuatBiPham(code, duongDan)).toContain('no-restricted-imports');
  });

  it('thư mục con của module được import index của chính module', async () => {
    const code = "import { a } from '../index.js';\nexport const b = a;\n";
    expect(await cacLuatBiPham(code, 'src/modules/doc/con/x.ts')).toEqual([]);
  });

  it.each(CAC_CHUC_NANG.map((ten) => [ten, CAC_CHUC_NANG.find((m) => m !== ten) ?? '']))(
    'mọi chức năng trong CAC_CHUC_NANG đều có luật cách ly trong eslint.config.js: %s',
    async (ten, khac) => {
      const code = `import { a } from '../${khac}/index.js';\nexport const b = a;\n`;
      expect(await cacLuatBiPham(code, `src/modules/${ten}/x.ts`)).toContain('no-restricted-imports');
    },
  );

  it('phần chung không import module chức năng', async () => {
    const code = "import { a } from '../modules/du-doan/cay-quyet-dinh';\nexport const b = a;\n";
    expect(await cacLuatBiPham(code, 'src/chung/doc-bang.ts')).toContain('no-restricted-imports');
  });

  it('lớp ML không import module chức năng', async () => {
    const code = "import { a } from '../modules/nghe/index';\nexport const b = a;\n";
    expect(await cacLuatBiPham(code, 'src/ml/dac-trung.ts')).toContain('no-restricted-imports');
  });

  it.each(['../chung/loi', '../chung/cau-hinh.js', '../chung/khuon-module'])(
    'lớp ML được dùng file lá của phần chung: %s',
    async (nguon) => {
      const code = `import { a } from '${nguon}';\nexport const b = a;\n`;
      expect(await cacLuatBiPham(code, 'src/ml/bo-phan-loai.ts')).toEqual([]);
    },
  );

  it.each(['../chung/hlm/doc', '../chung/luu-tru/index', '../chung/loi-khac', '../index.js', '../index'])(
    'lớp ML không dùng phần còn lại của phần chung: %s',
    async (nguon) => {
      const code = `import { a } from '${nguon}';\nexport const b = a;\n`;
      expect(await cacLuatBiPham(code, 'src/ml/bo-phan-loai.ts')).toContain('no-restricted-imports');
    },
  );

  it('BR-D05, P8: chặn Math.random(), phải dùng bộ sinh số có seed để chạy lại ra cùng kết quả', async () => {
    expect(await cacLuatBiPham('export const a = Math.random();\n', 'src/modules/tu-choi/q-learning.ts')).toContain(
      'no-restricted-properties',
    );
  });
});

describe('NFR-09, NFR-03, quy tắc 1.4 và 4: không log, không đọc tensor đồng bộ', () => {
  it('chặn console trong thư viện để dữ liệu học sinh không vào log', async () => {
    expect(await cacLuatBiPham("console.log('x');\n", 'src/modules/nghe/thu-am.ts')).toContain('no-console');
  });

  it.each(['dataSync', 'arraySync'])('chặn t.%s()', async (ham) => {
    const code = `export function f(t: { ${ham}(): number[] }) { return t.${ham}(); }\n`;
    expect(await cacLuatBiPham(code, 'src/ml/bo-phan-loai.ts')).toContain('no-restricted-properties');
  });
});
