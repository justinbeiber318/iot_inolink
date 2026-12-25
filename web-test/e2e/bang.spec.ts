// Dự đoán (cây quyết định) và Chia nhóm bảng số trên từng trình duyệt (NFR-01, UC-D1 đến D4, UC-G1, BR-X02).
import { bam, chuyenTrang, expect, moTrang, test, xuatRoiChon } from './chung.js';
import type { Page } from '@playwright/test';

/** 20 dòng: mưa khi độ ẩm cao. Hai cụm rõ theo độ ẩm để Chia nhóm tách được. */
async function taoBangMua(page: Page): Promise<void> {
  const dong = ['Nhiệt độ;Độ ẩm;Mưa'];
  for (let i = 0; i < 20; i++) dong.push(`${20 + i};${i % 2 === 1 ? 90 - i : 40 + i};${i % 2 === 1 ? 'Có' : 'Không'}`);
  await moTrang(page);
  await chuyenTrang(page, 'trang-bang');
  await page.locator('#bang-go-tay').fill(dong.join('\n'));
  await bam(page, 'tao-bang', 'kq-bang', '"soDong": 20');
  for (const ten of ['Nhiệt độ', 'Độ ẩm']) await page.locator(`input[name="cot-vao"][value="${ten}"]`).check();
}

test('NFR-01, UC-D2 đến D4, BR-X02: cây quyết định huấn luyện, dự đoán, xuất rồi nhập đoán y như cũ', async ({ page }) => {
  await taoBangMua(page);
  await page.locator('input[name="cot-doan"][value="Mưa"]').check();
  await bam(page, 'kiem-tra-bang', 'kq-bang', '"hopLe": true');
  await bam(page, 'huan-luyen-cay', 'kq-bang', 'doChinhXac');
  await page.locator('#dong-moi').fill('25;85');
  const truoc = await bam(page, 'du-doan-cay', 'kq-bang', '"ketQua": "Có"');
  await xuatRoiChon(page, 'xuat-du-doan', 'kq-bang', 'tep-du-doan');
  await bam(page, 'nhap-du-doan', 'kq-bang', '"daNhap": true');
  const sau = await bam(page, 'du-doan-cay', 'kq-bang', '"ketQua": "Có"');
  expect(sau).toBe(truoc);
});

test('NFR-01, UC-G1, BR-X02: chia nhóm bảng số, xếp mẫu mới, xuất rồi nhập xếp y như cũ', async ({ page }) => {
  await taoBangMua(page);
  await page.locator('#k-chia-nhom').fill('2');
  await bam(page, 'chia-nhom-bang', 'kq-bang', 'silhouette');
  await page.locator('#mau-moi-chia-nhom').fill('25;85');
  const truoc = await bam(page, 'xep-mau-moi', 'kq-bang', 'nhom');
  await xuatRoiChon(page, 'xuat-chia-nhom', 'kq-bang', 'tep-chia-nhom');
  await bam(page, 'nhap-chia-nhom', 'kq-bang', '"daNhap": true');
  const sau = await bam(page, 'xep-mau-moi', 'kq-bang', 'nhom');
  expect(sau).toBe(truoc);
});
