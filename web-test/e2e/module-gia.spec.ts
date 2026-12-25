// 1.7 "Xong khi" chạy trên từng trình duyệt: module giả trọn vòng, kho bài trên máy (NFR-06, BR-S02, BR-S05).
import { bam, chuyenTrang, expect, moTrang, test, xuatRoiChon } from './chung.js';

test('NFR-01, NFR-06: module giả kiểm tra, huấn luyện, dừng, dự đoán, xuất, nhập, tải lại trang, kết thúc', async ({ page }) => {
  await moTrang(page);
  await page.locator('#chuc-nang').selectOption('du-doan');
  await bam(page, 'mo-kho', 'kq-kho', '"vung": "khach"');
  await bam(page, 'bat-dau-moi', 'kq-kho', '"dang-mo"');

  await chuyenTrang(page, 'trang-gia');
  await page.locator('#du-lieu-gia').fill('1');
  await bam(page, 'kiem-tra-gia', 'kq-gia', 'UC-K1');
  await page.locator('#du-lieu-gia').fill('1, 2, 3, 4, 5');
  await bam(page, 'kiem-tra-gia', 'kq-gia', '"hopLe": true');

  // NFR-04: dừng giữa chừng thì không có mô hình mới
  await page.locator('#huan-luyen-gia').click();
  await expect(page.locator('#trang-thai-gia')).toContainText('Đang huấn luyện');
  await bam(page, 'dung-gia', 'kq-gia', 'DA-DUNG');
  await expect(page.locator('#trang-thai-gia')).toContainText('Nghỉ');
  await bam(page, 'du-doan-gia', 'kq-gia', 'Chưa có mô hình');

  await bam(page, 'huan-luyen-gia', 'kq-gia', '"trungBinh": 3');
  await page.locator('#so-moi').fill('4');
  await bam(page, 'du-doan-gia', 'kq-gia', 'Lớn hơn');

  await xuatRoiChon(page, 'xuat-gia', 'kq-gia', 'tep-gia');
  await bam(page, 'nhap-gia', 'kq-gia', '"feature": "du-doan"');
  await bam(page, 'du-doan-gia', 'kq-gia', 'Lớn hơn');

  // NFR-06: tải lại trang không mất bài
  await page.reload();
  await page.locator('#chuc-nang').selectOption('du-doan');
  await bam(page, 'mo-kho', 'kq-kho', '"co-bai-cu"');
  await bam(page, 'tiep-tuc', 'kq-kho', '"dang-mo"');
  await bam(page, 'cac-khoa', 'kq-kho', '"mo-hinh-gia"');

  // BR-S02: còn bài chưa lưu thì hỏi trước khi Kết thúc; đồng ý thì xóa sạch
  const hoi: string[] = [];
  page.on('dialog', (d) => {
    hoi.push(d.message());
    void d.accept();
  });
  await chuyenTrang(page, 'trang-gia');
  await bam(page, 'ket-thuc-gia', 'kq-gia', 'xóa bài trên máy');
  expect(hoi.join('\n')).toContain('BR-S02');

  await page.reload();
  await bam(page, 'mo-kho', 'kq-kho', '"trong"');
  await bam(page, 'tiep-tuc', 'kq-kho', 'Không có bài cũ');
});

test('NFR-04: việc nặng chia nhỏ, đồng hồ của trang vẫn chạy, bấm Dừng được', async ({ page }) => {
  await moTrang(page);
  await chuyenTrang(page, 'trang-gia');
  await page.locator('#chay-nang').click();
  const dongHo = page.locator('#dong-ho-nang');
  const truoc = await dongHo.textContent();
  await page.waitForTimeout(1000);
  expect(await dongHo.textContent()).not.toBe(truoc);
  await bam(page, 'dung-nang', 'kq-nang', 'DA-DUNG');
});
