import { createHash } from 'node:crypto';
import { dictionaryVersion } from '@lexiflow/dictionary/vite';
import type { Plugin } from 'vite';

/** Sinh sw.js kèm danh sách tệp của đúng bản build này, để mở lần đầu xong là lần sau chạy được khi mất mạng. */
export function offlinePlugin(): Plugin {
  return {
    name: 'lexiflow-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html' && !/\.(map|txt)$/.test(f)).map((f) => `./${f}`)];
      const version = createHash('sha256').update(files.join('\n')).digest('hex').slice(0, 10);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker(version, files, dictionaryVersion()) });
    },
  };
}

const serviceWorker = (version: string, files: string[], dictionary: string) => `const SHELL = 'lexiflow-shell-${version}';
const DICT = 'lexiflow-dict-${dictionary}';
const FILES = ${JSON.stringify(files)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith('lexiflow-') && n !== SHELL && n !== DICT).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

const fromCacheFirst = async (name, request) => {
  const cache = await caches.open(name);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Lời gọi tới máy chủ đồng bộ và AI luôn đi thẳng ra mạng.
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  if (request.mode === 'navigate') {
    const saved = async () => (await caches.match('./')) ?? fetch(request);
    // Chữ chia sẻ từ ứng dụng khác nằm ngay trong địa chỉ (?text=…): mở bản đã lưu, để máy chủ không bao giờ thấy chữ đó.
    event.respondWith(url.search ? saved() : fetch(request).catch(saved));
  } else if (url.pathname.includes('/dict/')) {
    event.respondWith(fromCacheFirst(DICT, request));
  } else {
    event.respondWith(fromCacheFirst(SHELL, request));
  }
});
`;
