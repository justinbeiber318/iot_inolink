import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Trang test dùng thẳng mã nguồn thư viện để sửa thư viện là thấy ngay, không cần build trước.
export default defineConfig({
  resolve: {
    alias: {
      '@huan-luyen-may/thu-vien': fileURLToPath(new URL('../thu-vien/src/index.ts', import.meta.url)),
    },
  },
  server: { port: 5173, strictPort: true },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
});
