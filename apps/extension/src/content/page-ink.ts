import { Highlighter, type MarkedWord } from '@lexiflow/popup';
import type { FoundWord } from '../messages.ts';

const SETTLE = 300;

/** Gạch chân từ đã lưu trong cả trang, và theo kịp khi trang tự thêm nội dung. Chỉ làm lúc trình duyệt rảnh. */
export class PageInk {
  readonly #highlighter = new Highlighter();
  readonly #observer = new MutationObserver((records) => this.#noticed(records));
  readonly #changed = new Set<Node>();
  #words = new Map<string, MarkedWord>();
  #work: Generator<void>[] = [];
  #idle = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #waiting: (() => void)[] = [];

  setWords(words: readonly MarkedWord[]): void {
    this.stop();
    this.#words = new Map(words.map((w) => [w.id, w]));
    if (!words.length || !Highlighter.supported) return;
    this.#highlighter.setWords(words);
    this.#add(document.body);
    this.#observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  }

  stop(): void {
    this.#observer.disconnect();
    clearTimeout(this.#timer);
    cancelIdleCallback(this.#idle);
    this.#idle = 0;
    this.#work = [];
    this.#changed.clear();
    this.#highlighter.clear();
  }

  #noticed(records: readonly MutationRecord[]): void {
    for (const r of records) {
      if (r.type === 'characterData') this.#changed.add(r.target);
      else for (const node of r.addedNodes) if (node instanceof Element || node instanceof Text) this.#changed.add(node);
    }
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#highlighter.forgetDetached();
      for (const node of this.#changed) if (node.isConnected) this.#add(node);
      this.#changed.clear();
    }, SETTLE);
  }

  #add(root: Node): void {
    this.#work.push(this.#highlighter.steps(root));
    this.#idle ||= requestIdleCallback(this.#run, { timeout: 1000 });
  }

  readonly #run = (deadline: IdleDeadline): void => {
    const until = performance.now() + Math.max(5, deadline.timeRemaining() - 1);
    while (this.#work.length && performance.now() < until) if (this.#work[0]!.next().done) this.#work.shift();
    this.#idle = this.#work.length ? requestIdleCallback(this.#run, { timeout: 1000 }) : 0;
    if (!this.#idle) for (const done of this.#waiting.splice(0)) done();
  };

  /** Chờ quét xong, nhưng không quá lâu. */
  settled(): Promise<void> {
    if (!this.#idle) return Promise.resolve();
    return new Promise((resolve) => (this.#waiting.push(resolve), setTimeout(resolve, 1500)));
  }

  at(x: number, y: number): { id: string; range: Range } | null {
    return this.#highlighter.at(x, y);
  }

  first(id: string): Range | null {
    return this.#highlighter.first(id);
  }

  found(): FoundWord[] {
    return [...this.#highlighter.counts()].flatMap(([id, count]) => {
      const word = this.#words.get(id);
      return word ? [{ id, term: word.term, status: word.status, count }] : [];
    });
  }
}
