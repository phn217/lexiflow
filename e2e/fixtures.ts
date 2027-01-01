import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, type BrowserContext, type BrowserContextOptions, chromium, expect, type Page, type Worker } from '@playwright/test';
import { type Cloud, startCloud } from './cloud.ts';
import { PATIENCE } from './patience.ts';
import { servePages } from './server.ts';
import { Web } from './web.ts';

const EXTENSION = fileURLToPath(new URL('../apps/extension/dist-test', import.meta.url));

export class Extension {
  readonly context: BrowserContext;
  readonly worker: Worker;
  constructor(context: BrowserContext, worker: Worker) {
    this.context = context;
    this.worker = worker;
  }

  static async launch(profile: string, { args = [], ...options }: BrowserContextOptions & { args?: string[] } = {}): Promise<Extension> {
    const context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium', viewport: { width: 1100, height: 800 }, locale: 'vi-VN', reducedMotion: 'reduce',
      args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`, ...args],
      ...options,
    });
    context.setDefaultTimeout(PATIENCE);
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    // Tiện ích chỉ bắt đầu có mặt trên trang sau khi phần nền đăng ký xong.
    for (let i = 0; i < PATIENCE / 100; i++) {
      if (await worker.evaluate(async () => (await chrome.scripting.getRegisteredContentScripts()).length > 0)) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    return new Extension(context, worker);
  }

  get origin(): string {
    return this.worker.url().split('/').slice(0, 3).join('/');
  }

  /** Mở một trang web và chờ tới khi Mực có mặt trong đó. */
  async visit(url: string): Promise<Page> {
    const page = await this.context.newPage();
    await page.goto(url);
    await expect.poll(() => this.worker.evaluate(async (address) => {
      const tab = (await chrome.tabs.query({})).find((t) => t.url === address);
      return chrome.tabs.sendMessage(tab!.id!, { type: 'ping' }).catch(() => '');
    }, url)).toBe('pong');
    return page;
  }

  async app(path = '/'): Promise<Page> {
    const page = await this.context.newPage();
    await page.goto(`${this.origin}/index.html#${path}`);
    return page;
  }

  /** Thẻ ứng dụng mà tiện ích vừa mở hoặc vừa chuyển tới. */
  async openedApp(path: string): Promise<Page> {
    const find = () => this.context.pages().find((p) => p.url().startsWith(this.origin) && p.url().includes(path));
    await expect.poll(() => find()?.url()).toBeTruthy();
    return find()!;
  }

  /** Khung công cụ thật không mở bằng mã được, nên mở nó thành một thẻ và cho nó coi `page` là trang đang xem. */
  async toolbar(page: Page, { everywhere = true } = {}): Promise<Page> {
    const tabId = await this.worker.evaluate(async (url) => (await chrome.tabs.query({})).find((t) => t.url === url)?.id, page.url());
    const bar = await this.context.newPage();
    await bar.setViewportSize({ width: 368, height: 560 });
    await bar.addInitScript(([id, granted]) => {
      const real = chrome.tabs.query.bind(chrome.tabs);
      chrome.tabs.query = (async (q: chrome.tabs.QueryInfo) => (q.currentWindow ? [await chrome.tabs.get(id!)] : real(q))) as typeof chrome.tabs.query;
      if (!granted) chrome.permissions.contains = (async () => false) as typeof chrome.permissions.contains;
    }, [tabId, everywhere] as const);
    await bar.goto(`${this.origin}/toolbar.html`);
    return bar;
  }
}

/** Toạ độ giữa một từ trong trang, để bấm và rê chuột như người thật. */
export async function pointAt(page: Page, text: string, nth = 0): Promise<{ x: number; y: number }> {
  const point = await page.evaluate(([wanted, skip]) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let left = skip as number;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = (node as Text).data.indexOf(wanted as string);
      if (at < 0 || left-- > 0) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + (wanted as string).length);
      node.parentElement!.scrollIntoView({ block: 'center' });
      const box = range.getClientRects()[0]!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }
    return null;
  }, [text, nth] as const);
  if (!point) throw new Error(`Không thấy “${text}” trong trang`);
  return point;
}

export const card = (page: Page) => page.locator('lexiflow-popup .card');

/** Số chỗ đang được gạch chân, theo trạng thái nhớ. */
export const marks = (page: Page) => page.evaluate(() => Object.fromEntries([...CSS.highlights].filter(([, h]) => h.size).map(([name, h]) => [name, h.size])));

/** Bấm đúp vào một từ và chờ nghĩa hiện ra. */
export async function lookUp(page: Page, word: string): Promise<void> {
  const { x, y } = await pointAt(page, word);
  await page.mouse.dblclick(x, y);
  await expect(card(page)).toContainText('từ điển offline');
}

/** Tra, lưu rồi đóng khung. */
export async function save(page: Page, word: string): Promise<void> {
  await lookUp(page, word);
  await card(page).getByRole('button', { name: 'Lưu từ' }).click();
  await expect(card(page)).toContainText('Đã lưu vào kho');
  await page.keyboard.press('Escape');
  await expect(card(page)).toHaveCount(0);
}

/** Xua mực, chấm "Nhớ" cho tới hết lượt. */
export async function reviewAll(app: Page): Promise<void> {
  await app.getByLabel('Dạng bài').selectOption('flashcard');
  for (let i = 0; i < 10 && !(await app.locator('.summary').isVisible()); i++) {
    await app.getByRole('button', { name: 'Xua mực đi' }).click();
    await app.locator('.grade-3').click();
    await app.waitForTimeout(900);
  }
}

export const test = base.extend<{ profile: string; extension: Extension; article: Page; web: Web }, { site: string; cloud: Cloud }>({
  site: [
    async ({}, use) => {
      const server = await servePages();
      await use(server.url);
      server.close();
    },
    { scope: 'worker' },
  ],
  cloud: [
    async ({}, use) => {
      const cloud = await startCloud();
      await use(cloud);
      await cloud.close();
    },
    { scope: 'worker' },
  ],
  web: async ({ browser, cloud }, use) => {
    const web = new Web(browser, cloud.url);
    await use(web);
    await web.close();
  },
  profile: async ({}, use) => {
    const dir = mkdtempSync(join(tmpdir(), 'muc-'));
    await use(dir);
    // Trên Windows, Chrome vừa đóng còn giữ tệp thêm một lúc.
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  },
  extension: async ({ profile }, use) => {
    const extension = await Extension.launch(profile);
    await use(extension);
    await extension.context.close();
  },
  article: async ({ extension, site }, use) => use(await extension.visit(`${site}/article.html`)),
});
export { expect };
