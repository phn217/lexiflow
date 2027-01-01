import { startCloud } from './cloud.ts';
import { expect, marks, reviewAll, save, test } from './fixtures.ts';
import { PATIENCE } from './patience.ts';
import { importList, pairingCode, PHONE, rowsOf, turnOnSync } from './web.ts';

test('từ lưu trong tiện ích hiện ra ở bản web, ôn ở bản web thì nét gạch trên trang đổi theo', async ({ extension, article, web }) => {
  const phone = await web.open('/', PHONE);
  await turnOnSync(phone, web);
  const code = await pairingCode(phone);

  await save(article, 'resilient');
  const app = await extension.app('/cai-dat?muc=dong-bo');
  await app.getByLabel('Tôi có mã từ máy khác').check();
  await app.getByLabel('Mã 8 ký tự').fill(code.toLowerCase());
  await app.getByLabel('Địa chỉ máy chủ').fill(web.url);
  await app.getByRole('button', { name: 'Nối máy này' }).click();
  await expect(app.getByText('Đã đồng bộ')).toBeVisible();
  await expect(app.getByRole('list', { name: 'Các máy đã nối' }).getByRole('listitem')).toHaveCount(2);

  await web.go(phone, '/kho');
  await phone.reload();
  await expect(rowsOf(phone)).toHaveCount(1);
  await rowsOf(phone).getByRole('link').click();
  await expect(phone.getByRole('complementary', { name: 'Chi tiết từ' })).toContainText('far more resilient than anyone expected');

  await web.go(phone, '/on');
  await reviewAll(phone);
  await web.go(phone, '/cai-dat?muc=dong-bo');
  await phone.getByRole('button', { name: 'Đồng bộ ngay' }).click();
  await expect(phone.getByText('Đã đồng bộ')).toBeVisible();
  await app.bringToFront();
  await app.getByRole('button', { name: 'Đồng bộ ngay' }).click();
  await expect.poll(() => marks(article)).toEqual({ 'muc-learning': 1 });
});

test('tiện ích tự đồng bộ từ vừa lưu dù không mở ứng dụng', async ({ extension, article, web }) => {
  const app = await extension.app('/cai-dat?muc=dong-bo');
  await app.getByLabel('Địa chỉ máy chủ').fill(web.url);
  await app.getByRole('button', { name: 'Bật đồng bộ' }).click();
  const key = await app.locator('.recovery-key').innerText();
  await app.close();

  await article.bringToFront();
  await save(article, 'subtle');
  const other = await web.open('/cai-dat?muc=dong-bo');
  await other.getByLabel('Tôi có khoá khôi phục').check();
  await other.getByLabel('Khoá khôi phục', { exact: true }).fill(key);
  await other.getByRole('button', { name: 'Nối máy này' }).click();
  await expect(other.getByText('Đã đồng bộ')).toBeVisible();
  await expect(async () => {
    await web.go(other, '/cai-dat?muc=dong-bo');
    await other.getByRole('button', { name: 'Đồng bộ ngay' }).click();
    await web.go(other, '/kho');
    await expect(rowsOf(other)).toHaveCount(1, { timeout: 700 });
  }).toPass({ timeout: PATIENCE * 2 });
  await expect(rowsOf(other)).toContainText('subtle');
});

test('mất hết máy vẫn lấy lại được bằng khoá khôi phục; ngắt một máy từ xa; xoá tài khoản', async ({ web }) => {
  const first = await web.open('/');
  await importList(first, web, ['resilient, kiên cường', 'drought, hạn hán']);
  const key = await turnOnSync(first, web);
  expect(key).toMatch(/^([0-9A-HJKMNP-TV-Z]{5}-){4}[0-9A-HJKMNP-TV-Z]{5}$/);

  const second = await web.open('/cai-dat?muc=dong-bo');
  await second.getByLabel('Tôi có khoá khôi phục').check();
  await second.getByLabel('Khoá khôi phục', { exact: true }).fill(key.toLowerCase());
  await second.getByRole('button', { name: 'Nối máy này' }).click();
  await expect(second.getByText('Đã đồng bộ')).toBeVisible();
  await web.go(second, '/kho');
  await expect(rowsOf(second)).toHaveCount(2);

  await web.go(second, '/cai-dat?muc=dong-bo');
  await second.getByRole('list', { name: 'Các máy đã nối' }).getByRole('button', { name: 'Ngắt' }).click();
  await expect(second.locator('.toast')).toContainText('Đã ngắt');
  await first.getByRole('button', { name: 'Đồng bộ ngay' }).click();
  await expect(first.locator('.error')).toContainText('kết nối lại');
  await web.go(first, '/kho');
  await expect(rowsOf(first)).toHaveCount(2);

  await web.go(second, '/cai-dat?muc=dong-bo');
  await second.getByRole('button', { name: 'Xoá tài khoản trên máy chủ' }).click();
  await second.getByRole('button', { name: 'Xoá tài khoản', exact: true }).click();
  await expect(second.getByRole('button', { name: 'Bật đồng bộ' })).toBeVisible();
  const third = await web.open('/cai-dat?muc=dong-bo');
  await third.getByLabel('Tôi có khoá khôi phục').check();
  await third.getByLabel('Khoá khôi phục', { exact: true }).fill(key);
  await third.getByRole('button', { name: 'Nối máy này' }).click();
  await expect(third.getByRole('alert')).toBeVisible();
});

test('máy chủ riêng chỉ nhận người có mã mời', async ({ browser }) => {
  const { Web } = await import('./web.ts');
  const cloud = await startCloud({ invite: 'nhóm đọc sách' });
  const web = new Web(browser, cloud.url);
  try {
    const page = await web.open('/cai-dat?muc=dong-bo');
    await page.getByRole('button', { name: 'Bật đồng bộ' }).click();
    await expect(page.getByRole('alert')).toContainText('cần mã mời');
    await page.getByLabel('Mã mời').fill('đoán bừa');
    await page.getByRole('button', { name: 'Bật đồng bộ' }).click();
    await expect(page.getByRole('alert')).toContainText('Mã mời');
    await page.getByLabel('Mã mời').fill('nhóm đọc sách');
    await page.getByRole('button', { name: 'Bật đồng bộ' }).click();
    await expect(page.locator('.recovery-key')).toBeVisible();
  } finally {
    await web.close();
    await cloud.close();
  }
});
