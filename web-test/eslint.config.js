// Luật cho trang test tạm. Test ở tests/quy-tac-eslint.test.ts chứng minh từng luật.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**'] },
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
    files: ['src/**/*.ts', 'vi-du/**/*.ts'],
    rules: {
      // I4 (threat model): tên cột, tên lớp, tên nhóm do học sinh hay file lạ đặt chỉ hiện dạng chữ.
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML', message: 'Dùng textContent: tên do học sinh đặt không được thành HTML (I4).' },
        { property: 'outerHTML', message: 'Dùng textContent (I4).' },
        { property: 'insertAdjacentHTML', message: 'Dùng textContent (I4).' },
        { object: 'document', property: 'write', message: 'Dùng textContent (I4).' },
        { property: 'writeln', message: 'Dùng textContent (I4).' },
        { property: 'setHTMLUnsafe', message: 'Dùng textContent (I4).' },
        { property: 'createContextualFragment', message: 'Dùng textContent (I4).' },
        { property: 'srcdoc', message: 'Dùng textContent (I4).' },
      ],
      // P1: dùng thư viện đúng như web thật, chỉ qua cửa chung.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@huan-luyen-may/thu-vien/*'], message: 'Chỉ import từ @huan-luyen-may/thu-vien (P1).' },
            { regex: '(^|/)thu-vien/(src|dist)(/|$)', message: 'Chỉ import từ @huan-luyen-may/thu-vien (P1).' },
            { group: ['@tensorflow/*', '@tensorflow-models/*', 'xlsx'], message: 'Trang test gọi thư viện, không gọi thẳng TF.js hay SheetJS.' },
          ],
        },
      ],
    },
  },
);
