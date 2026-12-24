import { createReadStream, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Phát `public-models/` ở `/mo-hinh-nen/` khi chạy trang test, như Nginx làm ở bản thật (P36, P53).
 * Chỉ nhận đúng dạng `/<thư mục mô hình>/<tên file>`, không có `..`, không liệt kê thư mục.
 */
function phatMoHinhNen(): Plugin {
  const goc = new URL('../public-models/', import.meta.url);
  const DUNG_DANG = /^\/(mobilenet-v2-1\.0-224|yamnet-v1)\/[A-Za-z0-9_-]+\.(json|bin)$/;
  return {
    name: 'phat-mo-hinh-nen',
    configureServer(server) {
      server.middlewares.use('/mo-hinh-nen', (req, res) => {
        const ten = (req.url ?? '').split('?')[0] ?? '';
        if ((req.method !== 'GET' && req.method !== 'HEAD') || !DUNG_DANG.test(ten)) {
          res.statusCode = 404;
          res.end();
          return;
        }
        const duongDan = fileURLToPath(new URL(`.${ten}`, goc));
        let soByte: number;
        try {
          soByte = statSync(duongDan).size;
        } catch {
          res.statusCode = 404;
          res.end();
          return;
        }
        res.setHeader('Content-Type', ten.endsWith('.json') ? 'application/json' : 'application/octet-stream');
        res.setHeader('Content-Length', String(soByte));
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        createReadStream(duongDan).pipe(res);
      });
    },
  };
}

// Trang test dùng thẳng mã nguồn thư viện để sửa thư viện là thấy ngay, không cần build trước.
export default defineConfig({
  plugins: [phatMoHinhNen()],
  resolve: {
    alias: {
      '@huan-luyen-may/thu-vien': fileURLToPath(new URL('../thu-vien/src/index.ts', import.meta.url)),
    },
  },
  server: { port: 5173, strictPort: true },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
});
