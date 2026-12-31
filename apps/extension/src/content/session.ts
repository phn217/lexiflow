import { wordId } from '@lexiflow/core';
import { LookupPopup, type LookupTarget, type MarkedWord, readRange, readSelection, SelectionDot } from '@lexiflow/popup';
import { type Article, type PageState, type Reply, REVISION, type ToPage } from '../messages.ts';
import { readArticle } from './article.ts';
import { Encounters } from './encounters.ts';
import { loadFonts } from './fonts.ts';
import { PageInk } from './page-ink.ts';
import { ask, isOrphan, remoteApi } from './remote.ts';

declare const __SHADOW__: ShadowRootMode;

const HOVER = 400;
const LEAVE = 350;

/** Mọi thứ Mực làm trong một trang web. Gọi `stop` là trang trở lại nguyên như chưa có gì. */
export class PageSession {
  readonly #gone = new AbortController();
  readonly #popup = new LookupPopup({ api: remoteApi, shadow: __SHADOW__, page: () => this.#page() });
  readonly #dot = new SelectionDot({ shadow: __SHADOW__ });
  readonly #ink = new PageInk();
  readonly #encounters = new Encounters(() => this.#ink.found().map((w) => w.id), (ids) => void ask({ type: 'encounters', ids }).catch(() => undefined));
  #state: PageState = { enabled: false, theme: 'system', selection: 'off', highlight: false, words: {}, adjectives: [] };
  /** Xong khi cài đặt và từ đã lưu mới nhất đã về tới trang. */
  #ready: Promise<void> = Promise.resolve();
  #stale = false;
  /** Popup đang mở vì rê chuột: tự đóng khi chuột rời đi. */
  #peeking: DOMRect | null = null;
  #hover: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const { signal } = this.#gone;
    this.#update();
    document.addEventListener('mouseup', this.#mouseup, { signal, capture: true });
    document.addEventListener('pointermove', this.#pointermove, { signal, passive: true });
    document.addEventListener('pointerdown', () => ((this.#peeking = null), clearTimeout(this.#hover)), { signal, capture: true, passive: true });
    document.addEventListener('visibilitychange', () => void (this.#stale && !document.hidden && this.#update()), { signal });
    chrome.runtime.onMessage.addListener(this.#message);
    chrome.storage.local.onChanged.addListener(this.#revised);
  }

  stop(): void {
    this.#gone.abort();
    clearTimeout(this.#hover);
    this.#popup.close();
    this.#dot.close();
    this.#ink.stop();
    this.#encounters.stop();
    if (isOrphan()) return;
    chrome.runtime.onMessage.removeListener(this.#message);
    chrome.storage.local.onChanged.removeListener(this.#revised);
  }

  /** Trong cửa sổ ẩn danh thì chỉ lưu từ và câu, không ghi lại đã đọc trang nào. */
  #page(): { title: string; url: string } {
    return chrome.extension.inIncognitoContext ? { title: '', url: '' } : { title: document.title, url: location.href };
  }

  readonly #revised = (changes: Record<string, chrome.storage.StorageChange>): void => {
    if (!(REVISION in changes)) return;
    if (document.hidden) this.#stale = true;
    else this.#update();
  };

  /** Nối đuôi nhau, để câu trả lời cũ về muộn không đè lên câu trả lời mới. */
  #update(): void {
    this.#stale = false;
    this.#ready = this.#ready.then(() => this.#refresh());
  }

  async #refresh(): Promise<void> {
    const state = await ask<PageState>({ type: 'page-state' }).catch(() => null);
    if (!state || this.#gone.signal.aborted) return;
    const before = this.#state;
    this.#state = state;
    if (before.enabled !== state.enabled || JSON.stringify(before.words) !== JSON.stringify(state.words)) this.#ink.setWords(marked(state));
    if (state.enabled && state.highlight && !chrome.extension.inIncognitoContext) this.#encounters.start();
    else this.#encounters.stop();
  }

  // ── Bôi đen và bấm đúp ────────────────────────────────────────────────

  readonly #mouseup = (event: MouseEvent): void => {
    if (isOrphan()) return this.stop();
    if (event.button !== 0 || this.#isOurs(event)) return;
    const twice = event.detail === 2;
    // Bấm vào vùng đang bôi đen: trình duyệt bỏ bôi đen sau sự kiện này một nhịp. Trang vừa mở thì còn phải chờ nhận cài đặt.
    setTimeout(async () => {
      await this.#ready;
      if (!this.#state.enabled || (!twice && this.#state.selection === 'off')) return;
      const target = readSelection(getSelection());
      if (!target) return;
      if (twice || this.#state.selection === 'instant') this.#open(target);
      else this.#dot.show(target, this.#state.theme, (t) => this.#open(t));
    }, 0);
  };

  #isOurs(event: Event): boolean {
    const path = event.composedPath();
    return path.includes(this.#popup.host) || path.includes(this.#dot.host);
  }

  #open(target: LookupTarget, options?: { focus: boolean }): void {
    loadFonts();
    this.#dot.close();
    this.#peeking = null;
    this.#popup.open(target, options);
  }

  // ── Rê chuột lên từ đã gạch chân ──────────────────────────────────────

  readonly #pointermove = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || !this.#state.enabled) return;
    const { clientX: x, clientY: y } = event;
    if (this.#peeking) {
      const { left, right, top, bottom } = this.#peeking;
      const inside = this.#isOurs(event) || (x > left - 6 && x < right + 6 && y > top - 6 && y < bottom + 6);
      clearTimeout(this.#hover);
      this.#hover = inside ? undefined : setTimeout(() => ((this.#peeking = null), this.#popup.close()), LEAVE);
      return;
    }
    clearTimeout(this.#hover);
    if (this.#popup.isOpen || this.#dot.isOpen || event.buttons) return;
    this.#hover = setTimeout(() => {
      const hit = this.#ink.at(x, y);
      // Chuột đang nằm trên vùng bôi đen: người dùng có thể sắp chép chữ, đừng hiện khung che mất.
      const target = hit && !isSelected(hit.range) && readRange(hit.range);
      if (!target) return;
      this.#open(target);
      this.#peeking = hit.range.getBoundingClientRect();
    }, HOVER);
  };

  // ── Việc được nhờ từ phần nền và khung công cụ ────────────────────────

  readonly #message = (message: ToPage, _sender: chrome.runtime.MessageSender, reply: (value: unknown) => void): boolean => {
    switch (message.type) {
      case 'ping':
        reply('pong');
        return false;
      case 'lookup': {
        const target = readSelection(getSelection());
        if (target) this.#open(target, { focus: true });
        reply(target !== null);
        return false;
      }
      case 'words':
        void this.#ready.then(() => this.#ink.settled()).then(() => reply(this.#ink.found()));
        return true;
      case 'show':
        void this.#show(message.id).then(reply);
        return true;
      case 'article': {
        const article = readArticle();
        reply((article ? { ok: true, value: article } : { ok: false, message: 'Trang này không có đoạn văn nào đủ dài. Bôi đen phần cần đọc rồi thử lại.' }) satisfies Reply<Article>);
        return false;
      }
    }
  };

  /** Cuộn tới chỗ đầu tiên có từ này rồi mở nó. */
  async #show(id: string): Promise<boolean> {
    const range = this.#ink.first(id);
    if (!range) return false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    range.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: still ? 'instant' : 'smooth' });
    if (!still) await new Promise((done) => (document.addEventListener('scrollend', done, { once: true }), setTimeout(done, 900)));
    const target = readRange(range);
    if (target) this.#open(target);
    return target !== null;
  }
}

function isSelected(range: Range): boolean {
  const selection = getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return false;
  const chosen = selection.getRangeAt(0);
  return chosen.compareBoundaryPoints(Range.END_TO_START, range) < 0 && chosen.compareBoundaryPoints(Range.START_TO_END, range) > 0;
}

function marked({ words, adjectives }: PageState): MarkedWord[] {
  const compared = new Set(adjectives);
  return Object.entries(words).flatMap(([status, terms]) => terms.map((term) => ({ id: wordId(term), term, status: status as MarkedWord['status'], adjective: compared.has(term) })));
}
