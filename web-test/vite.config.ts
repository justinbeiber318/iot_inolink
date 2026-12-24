import { createReadStream, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin, ProxyOptions } from 'vite';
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

/**
 * Đóng vai server thật cho việc lưu bài (3.2, P56): trình duyệt gọi `/api/luu-bai/v1/...` cùng gốc, Vite gắn
 * khóa API (đọc từ biến môi trường ở phía Node, không bao giờ gửi tới trình duyệt) rồi chuyển tới backend.
 * Chưa có HLM_API_KEY thì trả 503 kèm câu dễ hiểu, không chuyển gì.
 */
const KHOA_API = process.env.HLM_API_KEY;
const BACKEND = process.env.HLM_BACKEND_URL ?? 'http://127.0.0.1:8000';

function proxyLuuBai(): Record<string, ProxyOptions> {
  if (KHOA_API === undefined || KHOA_API === '') return {};
  return {
    '/api/luu-bai': {
      target: BACKEND,
      changeOrigin: true,
      rewrite: (duongDan) => duongDan.replace(/^\/api\/luu-bai/, ''),
      configure: (proxy) => {
        proxy.on('proxyReq', (yeuCau) => {
          yeuCau.removeHeader('cookie');
          yeuCau.setHeader('X-API-Key', KHOA_API); // ghi đè cả khi trình duyệt tự gửi tiêu đề này
        });
      },
    },
  };
}

function baoChuaCauHinhLuuBai(): Plugin {
  return {
    name: 'bao-chua-cau-hinh-luu-bai',
    configureServer(server) {
      if (KHOA_API !== undefined && KHOA_API !== '') return;
      server.middlewares.use('/api/luu-bai', (_req, res) => {
        res.statusCode = 503;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ma: 'UC-S1', thongBao: 'Trang test chưa có HLM_API_KEY: hãy đặt biến này rồi chạy lại npm run dev.' }));
      });
    },
  };
}

// Trang test dùng thẳng mã nguồn thư viện để sửa thư viện là thấy ngay, không cần build trước.
export default defineConfig({
  plugins: [phatMoHinhNen(), baoChuaCauHinhLuuBai()],
  resolve: {
    alias: {
      '@huan-luyen-may/thu-vien': fileURLToPath(new URL('../thu-vien/src/index.ts', import.meta.url)),
    },
  },
  server: { port: 5173, strictPort: true, proxy: proxyLuuBai() },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
});
