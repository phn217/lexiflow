import { IN_EXTENSION } from './services.ts';

/** Bản web mở được khi mất mạng nhờ service worker; trong extension thì mọi tệp vốn đã nằm trên máy. */
export function registerOffline(): void {
  if (IN_EXTENSION || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}

/** Trùng tên với kho mà service worker dùng (offline-plugin.ts), để tải sẵn xong là tra được ngay khi mất mạng. */
const DICTIONARY_CACHE = 'lexiflow-dict-';

/** Tải sẵn cả từ điển để tra được khi không có mạng. */
export async function downloadDictionary(onProgress: (ratio: number) => void): Promise<void> {
  const base = new URL('dict/', document.baseURI);
  const { version, files } = (await (await fetch(new URL('files.json', base), { cache: 'no-store' })).json()) as { version: string; files: string[] };
  const cache = await caches.open(DICTIONARY_CACHE + version);
  let done = 0;
  const queue = [...files];
  const worker = async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      const url = new URL(file, base).href;
      if (!(await cache.match(url))) await cache.add(url);
      onProgress(++done / files.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
}

export async function dictionaryIsOffline(): Promise<boolean> {
  if (IN_EXTENSION) return true;
  if (!('caches' in globalThis)) return false;
  for (const name of await caches.keys()) {
    if (name.startsWith(DICTIONARY_CACHE) && (await (await caches.open(name)).keys()).length > 480) return true;
  }
  return false;
}
