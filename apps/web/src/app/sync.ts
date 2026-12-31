import { getConnection, type ServerError, syncNow } from '@lexiflow/store';
import { liveQuery } from 'dexie';
import { useSyncExternalStore } from 'react';
import { db, library } from './services.ts';

export type SyncState = { phase: 'off' } | { phase: 'running' } | { phase: 'done'; at: number } | { phase: 'failed'; message: string; kind: ServerError['kind'] };

let state: SyncState = { phase: 'off' };
const listeners = new Set<() => void>();
const set = (next: SyncState) => {
  state = next;
  for (const notify of listeners) notify();
};

export function useSync(): SyncState {
  return useSyncExternalStore(
    (notify) => (listeners.add(notify), () => listeners.delete(notify)),
    () => state,
  );
}

export async function sync(): Promise<void> {
  if (!(await getConnection(db))) return set({ phase: 'off' });
  if (state.phase !== 'running') set({ phase: 'running' });
  try {
    const report = await syncNow(library);
    set(report ? { phase: 'done', at: report.at } : { phase: 'off' });
  } catch (error) {
    const { message, kind = 'server' } = error as ServerError;
    set({ phase: 'failed', message, kind });
  }
}

const DEBOUNCE = 3000;
const INTERVAL = 5 * 60_000;

/** Tự đồng bộ: ngay khi mở, vài giây sau mỗi thay đổi, khi có mạng lại, và định kỳ. */
export function startAutoSync(): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = (delay = DEBOUNCE) => {
    clearTimeout(timer);
    timer = setTimeout(() => void sync(), delay);
  };
  liveQuery(async () => {
    const tables = [db.words, db.contexts, db.reviews, db.encounters, db.settings];
    const counts = await Promise.all(tables.map((t) => t.where('dirty').equals(1).count()));
    return { dirty: counts.reduce((a, b) => a + b, 0), connected: (await getConnection(db)) !== null };
  }).subscribe(({ dirty, connected }) => {
    if (!connected) set({ phase: 'off' });
    else if (dirty > 0) soon();
  });
  window.addEventListener('online', () => soon(500));
  document.addEventListener('visibilitychange', () => document.hidden || soon(500));
  setInterval(() => document.hidden || soon(0), INTERVAL);
  soon(300);
}
