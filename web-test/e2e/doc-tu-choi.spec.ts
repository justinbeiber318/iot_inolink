// Đọc (TF.js huấn luyện ngay trong trình duyệt) và Tự chơi (Q-learning) trên từng trình duyệt (NFR-01, NFR-02).
import type { Page } from '@playwright/test';
import { bam, chuyenTrang, expect, moTrang, test, xuatRoiChon } from './chung.js';

const CAU = {
  'Vui': ['hôm nay em rất vui', 'được điểm mười vui quá', 'cả lớp cười vui vẻ', 'đi chơi công viên thích lắm', 'bạn tặng quà em vui'],
  'Buồn': ['em bị điểm kém buồn quá', 'trời mưa không được đi chơi', 'bạn thân chuyển trường rồi', 'mất con mèo em khóc', 'hôm nay chán lắm'],
};

async function huanLuyenDoc(page: Page): Promise<string> {
  await chuyenTrang(page, 'trang-doc');
  for (const [lop, cacCau] of Object.entries(CAU)) {
    await page.locator('#doc-ten-lop').fill(lop);
    await bam(page, 'doc-them-lop', 'kq-doc', 'soLop');
    for (const cau of cacCau) {
      await page.locator('#doc-lop-cua-cau').fill(lop);
      await page.locator('#doc-cau').fill(cau);
      await bam(page, 'doc-them-cau', 'kq-doc', 'soCau');
    }
  }
  await bam(page, 'doc-kiem-tra', 'kq-doc', '"hopLe": true');
  const ketQua = await bam(page, 'doc-huan-luyen', 'kq-doc', '"backend"', 60_000);
  return /"backend": "([a-z]+)"/.exec(ketQua)?.[1] ?? '?';
}

test('NFR-01, NFR-02, NFR-05, UC-V1 đến V4: Đọc huấn luyện bằng TF.js trong trình duyệt, đọc thử, xuất rồi nhập đọc y như cũ', async ({ page }, thongTin) => {
  await moTrang(page);
  await expect(page.locator('#cau-hinh-may')).toContainText(/webgpu|webgl|wasm/);
  const backend = await huanLuyenDoc(page);
  thongTin.annotations.push({ type: 'backend TF.js', description: backend });
  expect(['webgpu', 'webgl', 'wasm']).toContain(backend);

  await page.locator('#doc-cau-moi').fill('em vui lắm');
  const truoc = await bam(page, 'doc-doc-thu', 'kq-doc', 'Vui');
  await xuatRoiChon(page, 'doc-xuat', 'kq-doc', 'doc-tep-hlm');
  await bam(page, 'doc-nhap-hlm', 'kq-doc', 'backend');
  const sau = await bam(page, 'doc-doc-thu', 'kq-doc', 'Vui');
  expect(sau).toBe(truoc);
});

test('NFR-01: máy không GPU, chỉ dùng WASM, Đọc vẫn huấn luyện được, file .wasm lấy từ chính trang', async ({ page }) => {
  await moTrang(page, '/?backend=wasm');
  await expect(page.locator('#cau-hinh-may')).toContainText('wasm');
  expect(await huanLuyenDoc(page)).toBe('wasm');
  await page.locator('#doc-cau-moi').fill('em vui lắm');
  await bam(page, 'doc-doc-thu', 'kq-doc', 'Vui');
});

test('NFR-01, UC-C3 đến C5, BR-C06: Tự chơi huấn luyện, chạy thử, xuất rồi nhập xe đi y như cũ', async ({ page }) => {
  await moTrang(page);
  await chuyenTrang(page, 'trang-tu-choi');
  await page.locator('#ban-mau').click();
  await page.locator('#so-luot').fill('300');
  await bam(page, 'huan-luyen-q', 'kq-tu-choi', 'Huấn luyện xong', 60_000);
  const truoc = await bam(page, 'chay-thu-q', 'kq-tu-choi', 'tổng điểm', 30_000);
  await xuatRoiChon(page, 'xuat-tu-choi', 'kq-tu-choi', 'tep-tu-choi');
  await bam(page, 'nhap-tu-choi', 'kq-tu-choi', 'Đã nhập bài');
  const sau = await bam(page, 'chay-thu-q', 'kq-tu-choi', 'tổng điểm', 30_000);
  expect(sau).toBe(truoc); // P8: chạy thử với epsilon 0 nên xe đi y như máy gốc
});
