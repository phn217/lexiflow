import { hostOf } from '@lexiflow/core';
import { getDevice } from '@lexiflow/store';
import { ALL_SITES, ensureInPage } from '../tabs.ts';
import { db } from './services.ts';

const SCRIPT = 'muc';

/** Người dùng đã cho chạy trên mọi trang thì đăng ký để Mực tự có mặt, trừ các trang họ đã tắt. */
export async function applyAccess(): Promise<void> {
  const [allowed, [registered], { disabledHosts }] = await Promise.all([
    chrome.permissions.contains(ALL_SITES),
    chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT] }),
    getDevice(db),
  ]);
  if (!allowed) {
    if (registered) await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT] });
    return;
  }
  const script: chrome.scripting.RegisteredContentScript = {
    id: SCRIPT, js: ['content.js'], css: ['highlight.css'], runAt: 'document_idle', persistAcrossSessions: true,
    matches: ALL_SITES.origins,
    excludeMatches: disabledHosts.flatMap((host) => [`*://${host}/*`, `*://www.${host}/*`]),
  };
  await (registered ? chrome.scripting.updateContentScripts([script]) : chrome.scripting.registerContentScripts([script]));
}

const ICON = (kind: 'icon' | 'off') => Object.fromEntries([16, 32, 48].map((size) => [size, `/icons/${kind}-${size}.png`]));

/**
 * Chạy khi người dùng chuyển sang một thẻ. Thẻ mở từ trước lúc cài hoặc cập nhật chưa có Mực, nên đưa vào ở đây.
 * Chưa được cấp quyền thì không thấy địa chỉ của thẻ và không làm gì.
 */
export async function visitTab(tab: chrome.tabs.Tab): Promise<void> {
  if (tab.id === undefined || !/^https?:/.test(tab.url ?? '') || !(await chrome.permissions.contains(ALL_SITES))) return;
  const off = (await getDevice(db)).disabledHosts.includes(hostOf(tab.url!));
  await chrome.action.setIcon({ tabId: tab.id, path: ICON(off ? 'off' : 'icon') });
  if (!off && tab.status === 'complete') await ensureInPage(tab.id);
}
