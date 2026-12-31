/** Dựng bản mới nhất rồi chụp ảnh cho README từ dữ liệu mẫu:  npm run screenshots */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from '@playwright/test';
import { startCloud } from '../cloud.ts';
import { card, Extension, pointAt } from '../fixtures.ts';
import { servePages } from '../server.ts';
import setup from '../setup.ts';
import { PHONE, Web } from '../web.ts';
import { sampleBackup } from './seed.ts';

setup();
const out = fileURLToPath(new URL('../../docs/images/', import.meta.url));
const profile = mkdtempSync(join(tmpdir(), 'muc-anh-'));
const backup = join(profile, 'sao-luu.json');
writeFileSync(backup, JSON.stringify(await sampleBackup()));

const [site, cloud, browser] = await Promise.all([servePages(), startCloud(), chromium.launch({ channel: 'chromium' })]);
const web = new Web(browser, cloud.url);

async function restore(page: Page): Promise<void> {
  await page.locator('dialog input[type=file]').setInputFiles(backup);
  await page.getByRole('button', { name: 'Khôi phục' }).click();
  await page.locator('.word-row').first().waitFor();
  await page.locator('.toast button').last().click();
}

async function snap(page: Page, name: string): Promise<void> {
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${out}${name}.png` });
}

async function onThePage(): Promise<void> {
  const extension = await Extension.launch(join(profile, 'chrome'), { deviceScaleFactor: 1.5, viewport: { width: 1200, height: 780 } });
  try {
    await restore(await extension.app('/kho?nhap=1'));
    const page = await extension.visit(`${site.url}/reef.html`);
    await page.waitForFunction(() => CSS.highlights.size === 4);
    const word = await pointAt(page, 'wiped');
    await page.mouse.dblclick(word.x, word.y);
    await card(page).getByRole('button', { name: 'Lưu từ' }).waitFor();
    await snap(page, 'lookup');
    await page.keyboard.press('Escape');
    await page.mouse.click(30, 400);
    const fading = await pointAt(page, 'give up');
    await page.mouse.move(fading.x, fading.y);
    await card(page).getByRole('button', { name: 'Xem nghĩa' }).waitFor();
    await snap(page, 'review-on-page');
  } finally {
    await extension.context.close();
  }
}

async function onDesktop(): Promise<void> {
  const page = await web.open('/kho?nhap=1', { viewport: { width: 1200, height: 780 }, deviceScaleFactor: 1.5 });
  await restore(page);
  await web.go(page, '/');
  await page.locator('main h1').waitFor();
  await snap(page, 'today');
  await web.go(page, '/kho/en%3Aadapt');
  await snap(page, 'library');
  await web.go(page, '/doc');
  const reef = await browser.newPage();
  await reef.goto(`${site.url}/reef.html`);
  await page.getByLabel('Bài tiếng Anh').fill(['What the reef remembers', ...(await reef.locator('article p:not(.by)').allInnerTexts())].join('\n\n'));
  await page.getByRole('button', { name: 'Mở bài này' }).click();
  await page.locator('.reader-text').waitFor();
  await page.waitForFunction(() => !/…/.test(document.querySelector('.gaps')?.textContent ?? '…'));
  await snap(page, 'coverage');
}

async function inTheDark(): Promise<void> {
  const page = await web.open('/kho?nhap=1', { viewport: { width: 1200, height: 780 }, deviceScaleFactor: 1.5, colorScheme: 'dark' });
  await restore(page);
  await web.go(page, '/ban-do');
  await page.getByLabel('Tìm từ trên bản đồ').fill('adapt');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Thấy hết' }).click();
  await page.waitForTimeout(500);
  await snap(page, 'map');
}

async function onThePhone(): Promise<void> {
  const page = await web.open('/kho?nhap=1', { ...PHONE, deviceScaleFactor: 2 });
  await restore(page);
  await web.go(page, '/');
  await page.locator('main h1').waitFor();
  await snap(page, 'phone-today');
  await web.go(page, '/on');
  await page.getByLabel('Dạng bài').selectOption('flashcard');
  await page.getByRole('button', { name: 'Xem nghĩa' }).click();
  await snap(page, 'phone-review');
}

const results = await Promise.allSettled([onThePage(), onDesktop(), inTheDark(), onThePhone()]);
for (const r of results) if (r.status === 'rejected') console.error(r.reason);
await web.close();
await browser.close();
await cloud.close();
site.close();
rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
process.exit(results.some((r) => r.status === 'rejected') ? 1 : 0);
