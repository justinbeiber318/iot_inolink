// Luật ESLint giữ các quy tắc trong .claude/rules/quy-tac.md bằng máy, không chỉ bằng mắt.
// Test ở tests/quy-tac-eslint.test.ts chứng minh từng luật chặn đúng chỗ và không chặn nhầm.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/** Mỗi chức năng một thư mục trong src/modules/. Thêm chức năng mới thì thêm tên vào đây. */
export const CAC_MODULE = ['tu-choi', 'du-doan', 'doc', 'nhin', 'chia-nhom', 'nghe'];

const CHAN_TFJS = {
  group: ['@tensorflow/*', '@tensorflow-models/*'],
  message: 'Chỉ lớp ML (src/ml/) được import TensorFlow.js (quy tắc 1.2).',
};

const CHAN_GIAO_DIEN = {
  group: [
    'react', 'react/*', 'react-dom', 'react-dom/*',
    'echarts', 'echarts/*', 'pixi.js', 'pixi.js/*',
    'd3', 'd3-*', 'chart.js', 'chart.js/*', '*.css',
  ],
  message: 'Thư viện không phụ thuộc giao diện: trả dữ liệu để vẽ, không tự vẽ (quy tắc 1.3).',
};

/** SheetJS lớn, chỉ nạp bằng import() trong chung/doc-bang.ts lúc học sinh mở file (P28). */
const CHAN_XLSX = {
  group: ['xlsx', 'xlsx/*'],
  message: 'Chỉ chung/doc-bang.ts được dùng SheetJS, và chỉ bằng import() lúc mở file (P28).',
};

const CHAN_MODULE = {
  regex: '(^|/)modules(/|$)',
  message: 'Phụ thuộc chỉ đi xuống: phần chung và lớp ML không import module chức năng (quy tắc 3).',
};

/** Lớp ML nằm dưới cùng, chỉ được dùng ba file lá của phần chung: lỗi, cấu hình, kiểu của khuôn. */
const ML_CHI_DUNG_CHUNG = {
  regex: '(^|/)chung/(?!(loi|cau-hinh|khuon-module)(\\.js|\\.ts)?$)',
  message: 'Lớp ML chỉ được import chung/loi, chung/cau-hinh, chung/khuon-module (quy tắc 3).',
};

/** Không đi vòng qua cửa chung src/index.ts: nó mở ra mọi module, đi qua là lọt mọi luật phân tầng. */
const KHONG_QUA_CUA_CHUNG = {
  regex: '^(\\.\\./)+index(\\.js|\\.ts)?$',
  message: 'Phần chung và lớp ML không import src/index.ts (quy tắc 3).',
};
/** Trong module, ../index.js từ thư mục con là index của chính module; từ hai tầng trở lên là src/index.ts. */
const MODULE_KHONG_QUA_CUA_CHUNG = {
  regex: '^\\.\\./(\\.\\./)+index(\\.js|\\.ts)?$',
  message: 'Module không import src/index.ts (quy tắc 3).',
};

/** Module X không được import module Y, kể cả qua ../Y, ../../Y từ thư mục con, hay .../modules/Y. */
function chanModuleKhac(ten) {
  const khac = CAC_MODULE.filter((m) => m !== ten).join('|');
  return {
    regex: `(^|/)modules/(${khac})(/|$)|^(\\.\\./)+(${khac})(/|$)`,
    message: 'Module không import module khác. Phần dùng chung đặt ở src/chung/ (quy tắc 3).',
  };
}

const luatImport = (...patterns) => ['error', { patterns }];

/** no-restricted-imports không xét import() động, nên chặn riêng. */
const CHAN_TFJS_DONG = {
  selector: 'ImportExpression[source.value=/^@tensorflow/]',
  message: 'Chỉ lớp ML (src/ml/) được import TensorFlow.js, kể cả import() động (quy tắc 1.2).',
};

export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: ['eslint.config.js'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-imports': luatImport(CHAN_TFJS, CHAN_GIAO_DIEN, CHAN_XLSX),
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Dùng bộ sinh số có seed ở chung/ngau-nhien.ts (quy tắc 3).' },
        { property: 'dataSync', message: 'Dùng await t.data() (quy tắc 4).' },
        { property: 'arraySync', message: 'Dùng await t.array() (quy tắc 4).' },
      ],
      'no-console': 'error',
      'no-restricted-syntax': ['error', CHAN_TFJS_DONG],
    },
  },
  {
    files: ['src/chung/**/*.ts'],
    rules: { 'no-restricted-imports': luatImport(CHAN_TFJS, CHAN_GIAO_DIEN, CHAN_MODULE, KHONG_QUA_CUA_CHUNG, CHAN_XLSX) },
  },
  {
    files: ['src/chung/doc-bang.ts'],
    rules: { 'no-restricted-imports': luatImport(CHAN_TFJS, CHAN_GIAO_DIEN, CHAN_MODULE, KHONG_QUA_CUA_CHUNG) },
  },
  {
    files: ['src/ml/**/*.ts'],
    rules: {
      'no-restricted-imports': luatImport(CHAN_GIAO_DIEN, CHAN_MODULE, ML_CHI_DUNG_CHUNG, KHONG_QUA_CUA_CHUNG, CHAN_XLSX),
      'no-restricted-syntax': 'off',
    },
  },
  ...CAC_MODULE.map((ten) => ({
    files: [`src/modules/${ten}/**/*.ts`],
    rules: {
      'no-restricted-imports': luatImport(CHAN_TFJS, CHAN_GIAO_DIEN, chanModuleKhac(ten), MODULE_KHONG_QUA_CUA_CHUNG, CHAN_XLSX),
    },
  })),
);
