import { addDoc } from '@lexiflow/store';
import type { Article, Reply } from '../messages.ts';
import { askPage, ensureInPage, openApp } from '../tabs.ts';
import { db } from './services.ts';

export async function createMenus(): Promise<void> {
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({ id: 'lookup', title: 'Tra “%s” bằng Mực', contexts: ['selection'] });
  chrome.contextMenus.create({ id: 'read', title: 'Đọc trang này trong Mực', contexts: ['page'], documentUrlPatterns: ['http://*/*', 'https://*/*'] });
}

export async function onMenu(info: chrome.contextMenus.OnClickData, tab?: chrome.tabs.Tab): Promise<void> {
  if (info.menuItemId === 'lookup') return lookupSelection(tab?.id, info.selectionText ?? '', info.frameId ?? 0);
  if (tab?.id !== undefined) await readPage(tab.id);
}

/** Tra đoạn đang bôi đen ngay trên trang. Trang không cho chạy (như trình xem PDF) thì mở cửa sổ nhỏ. */
export async function lookupSelection(tabId: number | undefined, text = '', frameId = 0): Promise<void> {
  if (tabId !== undefined && frameId === 0) {
    const opened = await ensureInPage(tabId).then(() => askPage<boolean>(tabId, { type: 'lookup' })).catch(() => false);
    if (opened) return;
  }
  if (text) await chrome.windows.create({ url: `toolbar.html?tra=${encodeURIComponent(text)}`, type: 'popup', width: 400, height: 660 });
  else await chrome.action.openPopup();
}

/** Lấy phần chữ chính của trang làm bài đọc, để gỡ bài trước khi đọc. */
export async function readPage(tabId: number): Promise<void> {
  await ensureInPage(tabId);
  const reply = await askPage<Reply<Article>>(tabId, { type: 'article' });
  if (!reply.ok) return openApp('/doc');
  const { title, text, url } = reply.value;
  await openApp(`/doc/${await addDoc(db, { title, text, source: url, kind: 'page' })}`);
}
