type Child = Node | string | null | false | undefined;
type Props = Record<string, unknown>;

/** Dựng phần tử không cần framework: popup phải nhẹ vì nó chạy trên mọi trang web. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false || value === null) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value as EventListener);
    else if (key in el && key !== 'list' && key !== 'role') (el as unknown as Props)[key] = value;
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  el.append(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));
  return el;
}

const ICONS = {
  speak: 'M4 9.5v5h3.2L12 18.5v-13L7.2 9.5H4Zm11.2-1.2a5 5 0 0 1 0 7.4M17.6 5.8a8.6 8.6 0 0 1 0 12.4',
  close: 'M6 6l12 12M18 6 6 18',
  ink: 'M12 2.500c2.600 3.400 6.500 7.200 6.500 11.300a6.500 6.500 0 0 1-13 0c0-4.100 3.900-7.900 6.500-11.300Z',
} as const;

export function icon(name: keyof typeof ICONS): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}
