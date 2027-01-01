import { type ComponentProps, useMemo, useSyncExternalStore } from 'react';

export interface Route {
  /** Các phần của đường dẫn, đã giải mã: "#/kho/en%3Acat" → ["kho", "en:cat"]. */
  parts: string[];
  query: URLSearchParams;
}

export type Query = Record<string, string | number | null | undefined>;

export function parseHash(hash: string): Route {
  const [path = '', search = ''] = hash.replace(/^#/, '').split('?', 2);
  const decode = (part: string) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  };
  return { parts: path.split('/').filter(Boolean).map(decode), query: new URLSearchParams(search) };
}

/** Địa chỉ nằm sau dấu # nên chạy được cả trong extension lẫn trên máy chủ tĩnh như GitHub Pages. */
function href(path: string, query: Query = {}): string {
  const search = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v === null || v === undefined || v === '' ? [] : [[k, String(v)]])));
  return `#${path}${search.size ? `?${search}` : ''}`;
}

export function navigate(path: string, query?: Query, { replace = false } = {}): void {
  const target = href(path, query);
  if (replace) {
    history.replaceState(null, '', location.pathname + target);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else location.hash = target;
}

// Cả app chỉ nghe địa chỉ ở một chỗ, và nghe báo rồi mới đổi theo. Mỗi nơi tự đọc location.hash thì có lúc địa chỉ đã
// mới mà chưa ai được báo: trang mới dựng trong khung cũ, rồi khung đổi và trang bị dựng lại từ đầu.
let current = location.hash;
const watchers = new Set<() => void>();
window.addEventListener('hashchange', () => {
  current = location.hash;
  watchers.forEach((notify) => notify());
});
const subscribe = (notify: () => void) => {
  watchers.add(notify);
  return () => void watchers.delete(notify);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => current);
  return useMemo(() => parseHash(hash), [hash]);
}

export function Link({ to, query, ...rest }: { to: string; query?: Query } & Omit<ComponentProps<'a'>, 'href'>) {
  return <a href={href(to, query)} {...rest} />;
}

export const wordPath = (id: string) => `/kho/${encodeURIComponent(id)}`;
