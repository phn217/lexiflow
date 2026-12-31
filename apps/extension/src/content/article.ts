import type { Article } from '../messages.ts';

const NOISE = 'nav,header,footer,aside,form,script,style,noscript,template,svg,button,select,textarea,dialog,lexiflow-popup,[role=navigation],[role=banner],[role=contentinfo],[role=complementary],[role=search],[role=dialog],[aria-hidden=true],[hidden]';
const BLOCKS = 'h1,h2,h3,h4,p,li,blockquote,pre,dd,dt,figcaption';
const LIMIT = 200_000;

const tidy = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

/** Phần chữ chính của trang, bỏ thanh điều hướng, quảng cáo và danh sách liên kết. Đang bôi đen một đoạn dài thì chỉ lấy đoạn đó. */
export function readArticle(): Article | null {
  const url = location.href;
  const chosen = getSelection()?.toString().trim() ?? '';
  if (chosen.length > 200) return { title: titleOf(document.body), text: chosen.slice(0, LIMIT), url };
  const root = mainPart();
  const blocks = blocksIn(root);
  let text = blocks.join('\n\n');
  // Trang ngắt đoạn bằng <br> hoặc <div> chứ không dùng thẻ đoạn văn.
  if (text.length < 400) text = (root as HTMLElement).innerText.split(/\n\s*\n|\n/).map(tidy).filter((line) => line.length > 60 || /[.!?”"]$/.test(line)).join('\n\n');
  return text.length < 200 ? null : { title: titleOf(root), text: text.slice(0, LIMIT), url };
}

/** Thẻ nhỏ nhất ôm gần hết phần văn xuôi của trang. */
function mainPart(): Element {
  const paragraphs = [...document.querySelectorAll('p')].flatMap((p) => {
    const length = tidy(p.textContent).length;
    return length >= 60 && !p.closest(NOISE) && p.checkVisibility() && linkShare(p, length) < 0.5 ? [{ p, length }] : [];
  });
  const total = paragraphs.reduce((sum, { length }) => sum + length, 0);
  if (!total) return document.querySelector('article,main,[role=main]') ?? document.body;
  const weight = new Map<Element, number>();
  for (const { p, length } of paragraphs) for (let e = p.parentElement; e; e = e.parentElement) weight.set(e, (weight.get(e) ?? 0) + length);
  let best: Element = document.body;
  for (let next: Element | undefined = best; next; ) {
    best = next;
    next = [...best.children].find((child) => (weight.get(child) ?? 0) >= total * 0.7);
  }
  return best;
}

function blocksIn(root: Element): string[] {
  const out: string[] = [];
  for (const block of root.querySelectorAll<HTMLElement>(BLOCKS)) {
    const noise = block.closest(NOISE);
    if ((noise && root.contains(noise) && noise !== root) || block.querySelector('p,li') || !block.checkVisibility()) continue;
    // sup: số chú thích kiểu [12]; bỏ đi để không dính vào từ đứng trước.
    const copy = block.cloneNode(true) as HTMLElement;
    for (const extra of copy.querySelectorAll('sup,script,style,button,svg')) extra.remove();
    const text = tidy(copy.textContent);
    if (text.length < 2 || (text.length < 200 && linkShare(block, text.length) > 0.6 && !/^H[1-4]$/.test(block.tagName))) continue;
    if (out.at(-1) !== text) out.push(text);
  }
  return out;
}

function linkShare(element: Element, length: number): number {
  let linked = 0;
  for (const a of element.querySelectorAll('a')) linked += tidy(a.textContent).length;
  return length ? linked / length : 0;
}

function titleOf(root: Element): string {
  const heading = tidy((root.querySelector('h1') ?? document.querySelector('h1'))?.textContent);
  // Bỏ tên trang web ở đuôi tiêu đề: "Bài viết | Tên báo".
  return heading.length > 5 ? heading.slice(0, 200) : document.title.replace(/\s+[|–—-]\s+[^|–—-]{2,40}$/, '').trim();
}
