// Đo máy (4.3, NFR-04, NFR-15, P61). Bài thứ nhất chạy mọi nơi, chỉ kiểm đo được đủ 5 bước (số đo tùy máy).
// Bài thứ hai giả lập máy phòng tin cũ (H4): Chrome giảm tốc CPU qua CDP, chỉ dùng WASM. Chỉ chạy khi đặt
// HLM_DO_MAY_YEU=<số lần giảm tốc>, ví dụ: `cd web-test && HLM_DO_MAY_YEU=6 npx playwright test do-may --project=chrome`.
import type { Page, TestInfo } from '@playwright/test';
import { bam, chuyenTrang, expect, moTrang, test } from './chung.js';

async function doVaGhi(page: Page, thongTin: TestInfo, duongDan: string): Promise<string> {
  await moTrang(page, duongDan);
  await expect(page.locator('#cau-hinh-may')).toContainText('Máy chạy được');
  await chuyenTrang(page, 'trang-do-may');
  await bam(page, 'do-may', 'kq-do-may', 'Đo xong', 300_000);
  const ketQua = (await page.locator('#chu-do-may').textContent()) ?? '';
  await thongTin.attach('ket-qua-do-may.md', { body: ketQua, contentType: 'text/markdown' });
  console.log(`\n[${thongTin.project.name}${duongDan === '/' ? '' : ` ${duongDan}`}]\n${ketQua}`);
  return ketQua;
}

test('NFR-04, NFR-15: đo máy chạy đủ 5 chức năng, không bước nào lỗi', async ({ page }, thongTin) => {
  test.setTimeout(360_000);
  const ketQua = await doVaGhi(page, thongTin, '/');
  for (const ten of ['Dự đoán', 'Chia nhóm', 'Tự chơi', 'Đọc', 'Nhìn']) expect(ketQua).toContain(`| ${ten}:`);
  expect(ketQua).not.toContain('Lỗi:');
});

const GIAM_TOC = Number(process.env.HLM_DO_MAY_YEU ?? '0');
test('NFR-04, H4: giả lập máy phòng tin cũ (CPU chậm, chỉ WASM)', async ({ page, browserName }, thongTin) => {
  test.skip(GIAM_TOC <= 1 || browserName !== 'chromium', 'Chỉ chạy khi đặt HLM_DO_MAY_YEU, trên Chrome hoặc Edge');
  test.setTimeout(1_200_000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: GIAM_TOC });
  const ketQua = await doVaGhi(page, thongTin, '/?backend=wasm');
  expect(ketQua).toContain('Backend: wasm');
  expect(ketQua).not.toContain('Lỗi:');
});
