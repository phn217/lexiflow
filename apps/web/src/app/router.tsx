import { type AnchorHTMLAttributes, useMemo, useSyncExternalStore } from 'react';

export interface Route {
  /** Các phần của đường dẫn, đã giải mã: "#/kho/en%3Acat" → ["kho", "en:cat"]. */
  parts: string[];
  query: URLSearchParams;
}

type Query = Record<string, string | number | null | undefined>;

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
export function href(path: string, query: Query = {}): string {
  const search = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v === null || v === undefined || v === '' ? [] : [[k, String(v)]])));
  return `#${path}${search.size ? `?${search}` : ''}`;
}

export function navigate(path: string, query?: Query, { replace = false } = {}): void {
  const target = href(path, query);
  if (replace) {
    history.replaceState(null, '', target);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else location.hash = target;
}

const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return useMemo(() => parseHash(hash), [hash]);
}

export function Link({ to, query, ...rest }: { to: string; query?: Query } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  return <a href={href(to, query)} {...rest} />;
}

export const wordPath = (id: string) => `/kho/${encodeURIComponent(id)}`;
