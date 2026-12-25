/**
 * Phần dùng chung cho test trình duyệt (4.2). Mỗi test tự kiểm thêm, sau khi chạy xong:
 * không lỗi JavaScript chưa bắt, không console.error, không request ra ngoài máy (quy tắc 1.7, NFR-11).
 */
import { readFile } from 'node:fs/promises';
import { expect, test as goc, type Page } from '@playwright/test';

const MAY_NHA = new Set(['localhost', '127.0.0.1']);

export const test = goc.extend<{ theoDoi: undefined }>({
  theoDoi: [
    async ({ page }, dung) => {
      const loi: string[] = [];
      const ngoai: string[] = [];
      page.on('pageerror', (e) => loi.push(`pageerror: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') loi.push(`console.error: ${m.text()}`);
      });
      page.on('response', (r) => {
        if (r.status() >= 400) loi.push(`HTTP ${r.status()}: ${new URL(r.url()).pathname}`);
      });
      // WebSocket không phát sự kiện request; HMR của Vite nối tới localhost nên vẫn qua.
      page.on('websocket', (w) => {
        if (!MAY_NHA.has(new URL(w.url()).hostname)) ngoai.push(w.url());
      });
      page.on('request', (r) => {
        const u = new URL(r.url());
        if ((u.protocol === 'http:' || u.protocol === 'https:' || u.protocol === 'ws:' || u.protocol === 'wss:') && !MAY_NHA.has(u.hostname)) {
          ngoai.push(r.url());
        }
      });
      await dung(undefined);
      expect(ngoai, 'không request ra ngoài máy').toEqual([]);
      expect(loi, 'không lỗi trong console').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function moTrang(page: Page, duongDan = '/'): Promise<void> {
  await page.goto(duongDan);
  await expect(page.locator('#chuc-nang option')).not.toHaveCount(0);
}

export async function chuyenTrang(page: Page, idTrang: string): Promise<void> {
  await page.locator(`[data-trang="${idTrang}"]`).click();
  await expect(page.locator(`#${idTrang}`)).toBeVisible();
}

/** Xóa ô kết quả, bấm nút, chờ ô kết quả có chữ khớp `mongDoi`. Trả nguyên chữ trong ô. */
export async function bam(page: Page, idNut: string, idKetQua: string, mongDoi: RegExp | string, timeout?: number): Promise<string> {
  const o = page.locator(`#${idKetQua}`);
  await o.evaluate((e) => e.replaceChildren());
  await page.locator(`#${idNut}`).click();
  await expect(o).toContainText(mongDoi, timeout === undefined ? {} : { timeout });
  return (await o.textContent()) ?? '';
}

/** Bấm nút xuất, lấy file tải về rồi đưa vào ô chọn file `idONhap`. */
export async function xuatRoiChon(page: Page, idNutXuat: string, idKetQua: string, idONhap: string): Promise<void> {
  const choTai = page.waitForEvent('download');
  await bam(page, idNutXuat, idKetQua, 'kichThuoc');
  const tai = await choTai;
  const noiDung = await readFile(await tai.path());
  await page.locator(`#${idONhap}`).setInputFiles({ name: tai.suggestedFilename(), mimeType: 'application/octet-stream', buffer: noiDung });
}
