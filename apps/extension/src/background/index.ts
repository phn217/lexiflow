import { translateHere, translatorState } from '@lexiflow/popup/translate.ts';
import { API_METHODS, type Reply, type ToBackground } from '../messages.ts';
import { openApp } from '../tabs.ts';
import { visitTab } from './access.ts';
import { api } from './api.ts';
import { readFonts } from './fonts.ts';
import { createMenus, lookupSelection, onMenu } from './menus.ts';
import { pageState } from './page-state.ts';
import { refresh, sync } from './refresh.ts';
import { library } from './services.ts';

/*
 * Chrome tắt phần nền khi rảnh và bật lại khi có sự kiện, nên mọi bộ nghe phải đăng ký ngay ở đây,
 * và không giữ gì quan trọng trong biến: dữ liệu nằm cả trong IndexedDB.
 */

chrome.runtime.onMessage.addListener((message: ToBackground, sender, reply: (r: Reply<unknown>) => void) => {
  answer(message, sender).then(
    (value) => reply({ ok: true, value }),
    (error: Error) => reply({ ok: false, message: error.message }),
  );
  return true;
});

async function answer(message: ToBackground, sender: chrome.runtime.MessageSender): Promise<unknown> {
  switch (message.type) {
    case 'api':
      if (!API_METHODS.includes(message.method)) throw new Error('Không có việc này.');
      return (api[message.method] as (...args: unknown[]) => Promise<unknown>).apply(api, message.args);
    case 'translator-state':
      return translatorState();
    case 'translate':
      return translateHere(message.text);
    case 'page-state':
      return pageState(sender.url ?? '');
    case 'encounters':
      return library.recordEncounters(Object.fromEntries(message.ids.map((id) => [id, 1])));
    case 'fonts':
      return readFonts();
    case 'changed':
      return refresh();
  }
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  void createMenus();
  void refresh();
  if (reason === 'install') void openApp('/');
});
chrome.runtime.onStartup.addListener(() => void refresh().then(sync));

chrome.permissions.onAdded.addListener(() => {
  void refresh();
  void chrome.tabs.query({ active: true }).then((tabs) => tabs.forEach((tab) => void visitTab(tab).catch(() => undefined)));
});
chrome.permissions.onRemoved.addListener(() => void refresh());

// Trang của Chrome và cửa hàng tiện ích luôn từ chối: bỏ qua là đúng.
chrome.tabs.onActivated.addListener(({ tabId }) => void chrome.tabs.get(tabId).then(visitTab).catch(() => undefined));
chrome.tabs.onUpdated.addListener((_id, change, tab) => void (change.status && visitTab(tab).catch(() => undefined)));

chrome.contextMenus.onClicked.addListener((info, tab) => void onMenu(info, tab).catch(() => openApp('/doc')));
chrome.commands.onCommand.addListener((command, tab) => void (command === 'lookup' && lookupSelection(tab?.id)));

// Mực phai theo giờ dù không ai làm gì: nửa tiếng tính lại một lần cho huy hiệu và các trang đang mở.
chrome.alarms.onAlarm.addListener(() => void refresh().then(sync));
void chrome.alarms.get('tick').then((alarm) => alarm ? undefined : chrome.alarms.create('tick', { periodInMinutes: 30 }));
