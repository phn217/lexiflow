import { comparativeOf, findPhrase, type LearningStatus, lemmaCandidates, tokenize } from '@lexiflow/core';

export interface MarkedWord<Status = LearningStatus> {
  id: string;
  term: string;
  status: Status;
  /** Tính từ thì gạch chân cả dạng so sánh hơn (subtle, subtler). */
  adjective?: boolean;
}
/** `gap` là từ chưa lưu mà bài đọc khuyên học trước. */
export type AnyMarked = MarkedWord<LearningStatus | 'gap'>;

interface Mark {
  id: string;
  start: number;
  end: number;
  status: AnyMarked['status'];
  range: StaticRange;
}

const SKIP = 'script,style,noscript,template,textarea,input,select,svg,math,code,pre,[contenteditable]:not([contenteditable="false"]),lexiflow-popup';
const VIETNAMESE = /[ăâđêôơưàảãạằẳẵặầẩẫậèẻẽẹềểễệìỉĩịòỏõọồổỗộờởỡợùủũụừửữựỳỷỹỵ]/i;
const ACTIVE = 'muc-active';

const registry = (): HighlightRegistry | null => ('highlights' in CSS && typeof Highlight === 'function' ? CSS.highlights : null);

/** Mỗi trạng thái có một nhóm dùng chung cho cả trang; nhiều vùng đọc cùng góp đoạn chữ của mình vào. */
function group(status: string): Highlight {
  const all = registry()!;
  const name = `muc-${status}`;
  let found = all.get(name);
  if (!found) all.set(name, (found = new Highlight()));
  return found;
}

/** Tô từ đang được tra để người đọc không mất chỗ. */
export function markActive(range: AbstractRange | null): void {
  const all = registry();
  if (range) all?.set(ACTIVE, new Highlight(range));
  else all?.delete(ACTIVE);
}

/**
 * Gạch chân từ đã lưu bằng CSS Custom Highlight API: không thêm thẻ nào vào trang,
 * nên không làm hỏng bố cục hay mã của trang web.
 */
export class Highlighter {
  static get supported(): boolean {
    return registry() !== null;
  }

  #singles = new Map<string, AnyMarked>();
  #phrases = new Map<string, AnyMarked[]>();
  #known = new Map<string, AnyMarked | null>();
  #marks = new Map<Text, Mark[]>();

  setWords(words: readonly AnyMarked[]): void {
    this.#singles.clear();
    this.#phrases.clear();
    this.#known.clear();
    for (const word of words) {
      if (word.status === 'known') continue;
      const term = word.term.toLowerCase();
      const space = term.indexOf(' ');
      if (space < 0) {
        this.#singles.set(term, word);
        if (word.adjective && !this.#singles.has(comparativeOf(term))) this.#singles.set(comparativeOf(term), word);
      }
      else if (term.length < 60) this.#phrases.set(term.slice(0, space), [...(this.#phrases.get(term.slice(0, space)) ?? []), { ...word, term }]);
    }
  }

  /** Quét chữ trong một vùng. Gọi lại trên vùng đã quét thì làm mới. */
  scan(root: Node): void {
    for (const _ of this.steps(root));
  }

  /** Như `scan` nhưng dừng lại sau mỗi đoạn chữ, để trang dài không bị khựng khi quét. */
  *steps(root: Node): Generator<void> {
    if (!this.#singles.size && !this.#phrases.size) return;
    if (root instanceof Text) return this.#scanText(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => (n instanceof Element ? (n.matches(SKIP) || isVietnamese(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP) : NodeFilter.FILTER_ACCEPT),
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) yield this.#scanText(node as Text);
  }

  #scanText(node: Text): void {
    this.#drop(node);
    const text = node.data;
    if (text.length < 2 || VIETNAMESE.test(text) || !node.parentElement || node.parentElement.closest(SKIP)) return;
    const tokens = tokenize(text);
    const marks: Mark[] = [];
    let until = -1;
    const add = (word: AnyMarked, start: number, end: number) => {
      const range = new StaticRange({ startContainer: node, startOffset: start, endContainer: node, endOffset: end });
      marks.push({ id: word.id, start, end, status: word.status, range });
      group(word.status).add(range);
      until = end;
    };
    tokens.forEach((token, i) => {
      if (token.start < until) return;
      const lower = token.text.toLowerCase();
      if (this.#phrases.size) {
        const options = [lower, ...lemmaCandidates(lower)].flatMap((head) => this.#phrases.get(head) ?? []);
        const hit = options.length ? findPhrase(tokens, i, options.map((o) => o.term), text) : null;
        if (hit && hit.startToken === i) return add(options.find((o) => o.term === hit.phrase)!, token.start, tokens[hit.endToken]!.end);
      }
      const word = this.#match(lower);
      if (word) add(word, token.start, token.end);
    });
    if (marks.length) this.#marks.set(node, marks);
  }

  #match(lower: string): AnyMarked | null {
    let word = this.#known.get(lower);
    if (word === undefined) {
      word = this.#singles.get(lower) ?? lemmaCandidates(lower).map((c) => this.#singles.get(c)).find(Boolean) ?? null;
      this.#known.set(lower, word);
    }
    return word;
  }

  #drop(node: Text): void {
    for (const mark of this.#marks.get(node) ?? []) group(mark.status).delete(mark.range);
    this.#marks.delete(node);
  }

  /** Bỏ các đoạn nằm trong phần trang vừa bị gỡ đi. */
  forgetDetached(): void {
    for (const node of this.#marks.keys()) if (!node.isConnected) this.#drop(node);
  }

  clear(): void {
    for (const node of [...this.#marks.keys()]) this.#drop(node);
  }

  /** Từ đã lưu nằm dưới con trỏ, nếu có. */
  at(x: number, y: number): { id: string; range: Range } | null {
    const caret = caretAt(x, y);
    const mark = caret && this.#marks.get(caret.node)?.find((m) => caret.offset >= m.start && caret.offset <= m.end);
    if (!mark) return null;
    const range = rangeIn(caret.node, mark.start, mark.end);
    return covers(range, x, y) ? { id: mark.id, range } : null;
  }

  /** Chỗ đầu tiên trong trang có từ này. */
  first(id: string): Range | null {
    let best: { node: Text; mark: Mark } | null = null;
    for (const [node, marks] of this.#marks) {
      const mark = marks.find((m) => m.id === id);
      if (mark && (!best || node.compareDocumentPosition(best.node) & Node.DOCUMENT_POSITION_FOLLOWING)) best = { node, mark };
    }
    return best && rangeIn(best.node, best.mark.start, best.mark.end);
  }

  /** Mỗi từ xuất hiện bao nhiêu lần trong vùng đã quét. */
  counts(): Map<string, number> {
    const out = new Map<string, number>();
    for (const marks of this.#marks.values()) for (const m of marks) out.set(m.id, (out.get(m.id) ?? 0) + 1);
    return out;
  }
}

function isVietnamese(element: Element): boolean {
  return /^vi\b/i.test(element.getAttribute('lang') ?? '');
}

export function caretAt(x: number, y: number): { node: Text; offset: number } | null {
  const doc = document as Document & { caretPositionFromPoint?(x: number, y: number): { offsetNode: Node; offset: number } | null };
  const position = doc.caretPositionFromPoint?.(x, y);
  const range = position ? null : document.caretRangeFromPoint?.(x, y);
  const node = position?.offsetNode ?? range?.startContainer;
  return node instanceof Text ? { node, offset: position?.offset ?? range!.startOffset } : null;
}

export function rangeIn(node: Text, start: number, end: number): Range {
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  return range;
}

/** Trình duyệt luôn trả về chữ gần nhất, kể cả khi bấm ra lề, nên phải kiểm tra lại. */
export function covers(range: Range, x: number, y: number): boolean {
  return [...range.getClientRects()].some((r) => x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 3 && y <= r.bottom + 3);
}
