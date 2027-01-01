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
} as const;

export const icon = (name: keyof typeof ICONS): SVGSVGElement => drawing('0 0 24 24', ICONS[name]);

/** Hai lớp sóng trôi ngang: bọt ở sau, màu khung ở trước. Dài gấp đôi khung để trôi mãi không thấy chỗ nối. */
export function wave(): SVGSVGElement {
  const crest = (y: number) => `M0 ${y}${Array.from({ length: 8 }, (_, i) => `c30 ${i % 2 ? 11 : -11} 60 ${i % 2 ? 11 : -11} 90 0`).join('')}V26H0Z`;
  return drawing('0 0 720 26', crest(13), crest(16));
}

function drawing(viewBox: string, ...paths: string[]): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('preserveAspectRatio', viewBox === '0 0 24 24' ? 'xMidYMid' : 'none');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
