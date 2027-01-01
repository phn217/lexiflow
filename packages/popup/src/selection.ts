import { sentenceAt, tokenize } from '@lexiflow/core';
import type { Anchor } from './floating.ts';
import { caretAt, covers, rangeIn } from './highlighter.ts';
import type { LookupTarget } from './lookup-popup.ts';

const BLOCK = 'p,li,td,th,dd,dt,h1,h2,h3,h4,h5,h6,blockquote,figcaption,pre,article,section,main,div,body';
const MAX_SELECTION = 1000;

/** Chữ của cả khối quanh vùng chọn và vị trí bắt đầu vùng chọn trong khối đó. */
function blockText(range: Range): { text: string; start: number } {
  const from = range.startContainer;
  const element = from instanceof Element ? from : from.parentElement;
  const block = element?.closest(BLOCK) ?? element ?? document.body;
  const before = document.createRange();
  before.selectNodeContents(block);
  before.setEnd(range.startContainer, range.startOffset);
  return { text: block.textContent ?? '', start: before.toString().length };
}

function anchorOf(range: Range): Anchor {
  const rects = [...range.getClientRects()].filter((r) => r.width > 0);
  const first = rects[0] ?? range.getBoundingClientRect();
  const last = rects.at(-1) ?? first;
  return { left: first.left, right: first.right, top: first.top, bottom: last.bottom };
}

export function isEditable(node: Node | null): boolean {
  const element = node instanceof Element ? node : node?.parentElement;
  return !!element?.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
}

/** Đọc vùng đang bôi đen thành yêu cầu tra từ; null nếu không có gì tiếng Anh để tra. */
export function readSelection(selection: Selection | null): LookupTarget | null {
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (isEditable(range.commonAncestorContainer)) return null;
  const whole = wholeWords(range);
  return whole ? readRange(whole) : readRange(range, selection.toString());
}

const LETTER = /[\p{L}\p{N}'’]/u;

/** Bôi đen lỡ tay thiếu vài chữ cái ("give u") thì nới ra cho tròn từ; null nếu vốn đã tròn. */
function wholeWords(range: Range): Range | null {
  const { startContainer: from, startOffset, endContainer: to, endOffset } = range;
  let start = startOffset;
  let end = endOffset;
  if (from instanceof Text && LETTER.test(from.data[start] ?? '')) while (LETTER.test(from.data[start - 1] ?? '')) start--;
  if (to instanceof Text && LETTER.test(to.data[end - 1] ?? '')) while (LETTER.test(to.data[end] ?? '')) end++;
  if (start === startOffset && end === endOffset) return null;
  const whole = range.cloneRange();
  whole.setStart(from, start);
  whole.setEnd(to, end);
  return whole;
}

export function readRange(range: Range, raw = range.toString()): LookupTarget | null {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (!text || text.length > MAX_SELECTION || !tokenize(text).length) return null;
  // Chữ có dấu tiếng Việt hoặc không phải bảng chữ Latin thì không phải tiếng Anh.
  if (/[ăâđêôơưàảãạằẳẵặầẩẫậèẻẽẹềểễệìỉĩịòỏõọồổỗộờởỡợùủũụừửữựỳỷỹỵ]/i.test(text)) return null;
  const block = blockText(range);
  const lead = raw.length - raw.trimStart().length;
  const words = tokenize(text).length;
  if (words > 12) return { text, sentence: text, offset: 0, anchor: anchorOf(range), range };
  const { sentence, offset } = sentenceAt(block.text, Math.min(block.start + lead, Math.max(0, block.text.length - 1)));
  const inside = sentence.includes(text);
  return { text, sentence: inside ? sentence : text, offset: inside ? offset : 0, anchor: anchorOf(range), range };
}

/** Từ nằm ngay dưới điểm bấm. */
export function readPoint(x: number, y: number, root: Node): LookupTarget | null {
  const caret = caretAt(x, y);
  if (!caret || !root.contains(caret.node)) return null;
  const token = tokenize(caret.node.data).find((t) => caret.offset >= t.start && caret.offset <= t.end);
  if (!token) return null;
  const range = rangeIn(caret.node, token.start, token.end);
  return covers(range, x, y) ? readRange(range) : null;
}
