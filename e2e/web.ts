import { type Browser, type BrowserContext, type BrowserContextOptions, expect, type Page } from '@playwright/test';
import { PATIENCE } from './patience.ts';

export const PHONE: BrowserContextOptions = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

/** Bản web do chính máy chủ Mực phục vụ. Mỗi lần `open` là một máy khác, có kho từ riêng. */
export class Web {
  readonly #browser: Browser;
  readonly #contexts: BrowserContext[] = [];
  readonly url: string;
  constructor(browser: Browser, url: string) {
    this.#browser = browser;
    this.url = url;
  }

  async open(path = '/', options: BrowserContextOptions = {}): Promise<Page> {
    const context = await this.#browser.newContext({ locale: 'vi-VN', viewport: { width: 1200, height: 860 }, reducedMotion: 'reduce', ...options });
    context.setDefaultTimeout(PATIENCE);
    this.#contexts.push(context);
    const page = await context.newPage();
    await this.go(page, path);
    return page;
  }

  async go(page: Page, path: string): Promise<void> {
    await page.goto(`${this.url}/#${path}`);
    await expect(page.locator('#root')).not.toBeEmpty();
  }

  async close(): Promise<void> {
    await Promise.all(this.#contexts.map((c) => c.close()));
  }
}

/** Dán một danh sách từ vào hộp nhập, như người mang từ cũ từ Excel sang. */
export async function importList(page: Page, web: Web, rows: readonly string[]): Promise<void> {
  await web.go(page, '/kho?nhap=1');
  await page.getByLabel('Hoặc dán danh sách').fill(rows.join('\n'));
  await page.getByRole('button', { name: `Nhập ${rows.length} từ` }).click();
  await expect(page.locator('.toast')).toContainText(`Đã thêm ${rows.length} từ`);
}

/** Bật đồng bộ lần đầu, cất khoá khôi phục, trả về khoá đó. */
export async function turnOnSync(page: Page, web: Web): Promise<string> {
  await web.go(page, '/cai-dat?muc=dong-bo');
  await page.getByRole('button', { name: 'Bật đồng bộ' }).click();
  const key = await page.locator('.recovery-key').innerText();
  await page.getByLabel('Tôi đã cất khoá ở chỗ an toàn').check();
  await page.getByRole('button', { name: 'Xong' }).click();
  await expect(page.getByText('Đã đồng bộ')).toBeVisible();
  return key;
}

/** Xin mã ghép cho máy thứ hai. */
export async function pairingCode(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Thêm máy khác' }).click();
  const code = await page.locator('.pair-code').innerText();
  await page.keyboard.press('Escape');
  return code;
}

/** Số từ đang có trong kho, đọc trên trang Kho từ. */
export const rowsOf = (page: Page) => page.locator('.word-row');
