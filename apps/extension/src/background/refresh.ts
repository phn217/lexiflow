import { countFading, getConnection, getDevice, syncNow } from '@lexiflow/store';
import { REVISION } from '../messages.ts';
import { applyAccess } from './access.ts';
import { db, library } from './services.ts';

/** Cho mọi thứ đang hiện ra ngoài khớp với kho từ: huy hiệu, trang được phép chạy, nét gạch chân trên các trang đang mở. */
export async function refresh(): Promise<void> {
  await Promise.all([updateBadge(), applyAccess(), chrome.storage.local.set({ [REVISION]: Date.now() })]);
}

async function updateBadge(): Promise<void> {
  const { badge } = await getDevice(db);
  const due = badge ? await countFading(db) : 0;
  await chrome.action.setBadgeBackgroundColor({ color: '#ffc833' });
  await chrome.action.setBadgeTextColor({ color: '#25104f' });
  await chrome.action.setBadgeText({ text: due === 0 ? '' : due > 99 ? '99+' : String(due) });
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** Gọi sau khi phần nền tự ghi dữ liệu. Chờ vài giây rồi mới đồng bộ, để lưu liền mấy từ chỉ gửi một lần. */
export function dataChanged(): void {
  void refresh();
  clearTimeout(timer);
  timer = setTimeout(() => void sync(), 3000);
}

export async function sync(): Promise<void> {
  if (!(await getConnection(db))) return;
  const report = await syncNow(library).catch(() => null);
  if (report?.pulled) await refresh();
}
