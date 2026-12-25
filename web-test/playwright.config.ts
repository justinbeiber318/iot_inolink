// Chạy trang test trên bốn trình duyệt (4.2, NFR-01). Lệnh: `npm run e2e` ở gốc repo.
// Chrome và Edge dùng bản cài trên máy (channel); Firefox và WebKit dùng bản Playwright tải về
// (`npx playwright install firefox webkit`). Chỉ chạy một trình duyệt: `npm run e2e -- --project=firefox`.
import { defineConfig, devices } from '@playwright/test';

const CONG = 5199; // khác cổng 5173 của `npm run dev` để chạy được khi trang test đang mở
const trongCi = process.env.CI !== undefined;

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1, // mỗi trình duyệt một lượt: TF.js nặng, chạy chồng thì máy yếu dễ quá giờ
  forbidOnly: trongCi,
  retries: 0, // không thử lại để che test chập chờn
  reporter: trongCi ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${CONG}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: `npx vite --port ${CONG} --strictPort`,
    url: `http://localhost:${CONG}`,
    reuseExistingServer: false,
    timeout: 60_000,
    // Không có khóa API: phần lưu bài lên máy chủ trả 503, không chạm backend thật.
    env: { HLM_API_KEY: '' },
  },
});
