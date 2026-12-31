import type { ToPage } from './messages.ts';

export const ALL_SITES = { origins: ['http://*/*', 'https://*/*'] };

export const askPage = <T>(tabId: number, message: ToPage): Promise<T> => chrome.tabs.sendMessage(tabId, message);

/** Đưa Mực vào một thẻ nếu chưa có. Báo lỗi khi Chrome không cho (trang của Chrome, cửa hàng tiện ích, trình xem PDF). */
export async function ensureInPage(tabId: number): Promise<void> {
  if (await askPage(tabId, { type: 'ping' }).then((v) => v === 'pong', () => false)) return;
  await chrome.scripting.insertCSS({ target: { tabId }, files: ['highlight.css'] });
  await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
}

/** Mở ứng dụng ở thẻ đang có sẵn, nếu không thì mở thẻ mới. */
export async function openApp(path: string): Promise<void> {
  const url = `${chrome.runtime.getURL('index.html')}#${path.startsWith('/') ? path : '/'}`;
  const [context] = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.TAB] }).then((all) => all.filter((c) => new URL(c.documentUrl ?? 'about:blank').pathname === '/index.html'));
  if (!context) return void (await chrome.tabs.create({ url }));
  await chrome.tabs.update(context.tabId, { url, active: true });
  await chrome.windows.update(context.windowId, { focused: true });
}
