import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Test ESLint nạp cấu hình và trình phân tích TypeScript, lần đầu chạy hơi lâu.
    testTimeout: 30_000,
  },
});
