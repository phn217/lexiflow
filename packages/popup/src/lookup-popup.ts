import type { Explanation } from '@lexiflow/core/ai.ts';
import { type DictionarySense, normalizeTerm, POS_LABEL, rankSenses, STATUS_LABEL } from '@lexiflow/core';
import type { LookupMatchView, LookupView, PopupApi, SavedInfo } from '@lexiflow/store';
import { h, icon } from './dom.ts';
import { type Anchor, Floating, type FloatingOptions } from './floating.ts';
import { markActive } from './highlighter.ts';
import { speak } from './speech.ts';
import { planTranslation, translate, type TranslationPlan } from './translate.ts';

export interface LookupTarget {
  text: string;
  sentence: string;
  /** Vị trí đoạn được chọn trong câu. */
  offset: number;
  anchor: Anchor;
  /** Đoạn chữ trên trang, để tô sáng trong lúc popup đang mở. */
  range?: Range;
}

export interface LookupPopupOptions extends FloatingOptions {
  api: PopupApi;
  /** Trang đang đọc, để lưu kèm từ. */
  page(): { title: string; url: string };
}

const VISIBLE_SENSES = 4;
const CUSTOM = -1;

type AiState = { step: 'idle' } | { step: 'loading' } | { step: 'done'; value: Explanation } | { step: 'failed'; message: string };

/** Trạng thái của một lần tra. Mở từ khác là bỏ đi, nên kết quả về muộn không ghi nhầm chỗ. */
interface Session {
  target: LookupTarget;
  view: LookupView | null;
  error: string;
  match: number;
  sense: number;
  custom: string;
  touched: boolean;
  expanded: boolean;
  fits: number;
  translation: string;
  plan: TranslationPlan;
  translating: string;
  ai: AiState;
  saving: boolean;
  /** Vừa lưu xong trong lần mở này. */
  justSaved: 'new' | 'context' | null;
  saveError: string;
  /** Từ đang phai: nhớ lại trước, xem nghĩa sau. */
  recall: 'hidden' | 'shown' | 'done';
}

export class LookupPopup extends Floating {
  readonly #api: PopupApi;
  readonly #page: LookupPopupOptions['page'];
  #session: Session | null = null;

  constructor(options: LookupPopupOptions) {
    super(options);
    this.#api = options.api;
    this.#page = options.page;
  }

  open(target: LookupTarget, { focus = false } = {}): void {
    const session: Session = {
      target, view: null, error: '', match: 0, sense: 0, custom: '', touched: false, expanded: false, fits: -1, translation: '', plan: 'none', translating: '',
      ai: { step: 'idle' }, saving: false, justSaved: null, saveError: '', recall: 'hidden',
    };
    const card = h('section', { className: 'card', role: 'dialog', 'aria-label': `Tra từ: ${target.text.slice(0, 60)}`, tabIndex: -1, 'data-sheet': true, 'data-reserve': 330 });
    this.#session = session;
    this.#draw(session, card);
    this.mount(card, target.anchor, target.range);
    this.#session = session;
    markActive(target.range ?? null);
    if (focus) card.focus({ preventScroll: true });
    void this.#load(session);
  }

  override close(): void {
    this.#session = null;
    markActive(null);
    super.close();
  }

  #update(session: Session): void {
    if (this.#session !== session || !this.card) return;
    const focused = (this.root.activeElement as HTMLElement | null)?.dataset.key;
    const scroll = this.card.scrollTop;
    this.#draw(session, this.card);
    this.card.scrollTop = scroll;
    if (focused) this.card.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  }

  async #load(session: Session): Promise<void> {
    const { text, sentence, offset } = session.target;
    session.error = '';
    try {
      const view = await this.#api.lookup({ text, sentence, offset });
      session.view = view;
      this.setTheme(view.device.theme);
      this.#preselect(session);
      this.#update(session);
      // Gõ tay một từ mà từ điển đã có thì không có câu nào để dịch.
      session.plan = sentence || !view.matches.length ? await planTranslation(view.device.onlineTranslate, this.#api) : 'none';
      if (session.plan === 'device' || session.plan === 'online') await this.#translate(session, session.plan);
      else this.#update(session);
    } catch (error) {
      session.error = (error as Error).message || 'Không tra được từ này.';
      this.#update(session);
    }
  }

  #preselect(session: Session): void {
    const match = session.view?.matches[session.match];
    const saved = match ? match.saved : session.view?.saved;
    session.expanded = false;
    session.fits = -1;
    session.custom = '';
    session.sense = match ? 0 : CUSTOM;
    if (!saved) return;
    const at = match?.senses.findIndex((s) => s.gloss === saved.meaning) ?? -1;
    session.sense = at >= 0 ? at : CUSTOM;
    if (at < 0) session.custom = saved.meaning;
    if (at >= VISIBLE_SENSES) session.expanded = true;
  }

  async #translate(session: Session, source: 'device' | 'online'): Promise<void> {
    const text = session.target.sentence || session.target.text;
    session.translating = 'Đang dịch câu…';
    this.#update(session);
    try {
      session.translation = await translate(text, source, this.#api, (ratio) => {
        session.translating = `Đang tải bộ dịch của Chrome, ${Math.round(ratio * 100)}%`;
        this.#update(session);
      });
      session.plan = source;
      this.#pickByTranslation(session);
    } catch (error) {
      session.saveError = source === 'online' ? (error as Error).message : 'Chrome chưa tải được bộ dịch. Thử lại sau.';
      session.plan = 'none';
    }
    session.translating = '';
    this.#update(session);
  }

  /** Bản dịch cả câu cho biết nghĩa nào đúng ở đây, không cần tới AI. */
  #pickByTranslation(session: Session): void {
    const match = session.view?.matches[session.match];
    if (!match || match.senses.length < 2) return;
    const [best] = rankSenses(match.senses, { translation: session.translation });
    if (!best || best.score < 1) return;
    session.fits = best.index;
    if (session.touched || match.saved) return;
    session.sense = best.index;
    if (best.index >= VISIBLE_SENSES) session.expanded = true;
  }

  // ── Vẽ ────────────────────────────────────────────────────────────────

  #draw(s: Session, card: HTMLElement): void {
    const match = s.view?.matches[s.match] ?? null;
    const term = match?.term ?? s.view?.query ?? s.target.text;
    card.replaceChildren(
      h('header', {},
        h('h2', { className: term.length > 34 ? 'long' : '', lang: 'en' }, term),
        h('button', { className: 'icon', type: 'button', title: 'Nghe phát âm', 'aria-label': 'Nghe phát âm', 'data-key': 'speak', onclick: () => speak(term, s.view?.device.accent ?? 'en-US') }, icon('speak')),
        h('button', { className: 'icon', type: 'button', title: 'Đóng', 'aria-label': 'Đóng', 'data-key': 'close', onclick: () => this.close() }, icon('close')),
      ),
      ...this.#body(s, match).filter((n) => n !== null),
    );
  }

  #body(s: Session, match: LookupMatchView | null): (HTMLElement | null)[] {
    if (s.error) {
      return [
        h('p', { className: 'error', role: 'alert' }, s.error),
        h('div', { className: 'actions' }, h('button', { className: 'secondary', type: 'button', 'data-key': 'retry', onclick: () => (void this.#load(s), (s.error = ''), this.#update(s)) }, 'Thử lại')),
      ];
    }
    if (!s.view) return [h('div', { className: 'loading', role: 'status', 'aria-label': 'Đang tra từ' }, h('i'), h('i'), h('i'))];
    const saved = this.#current(s);
    if (saved?.due && s.recall !== 'done') return this.#recall(s, saved);
    const isSentence = !match && normalizeTerm(s.view.query).split(' ').length > 6;
    return [match && this.#facts(match), this.#savedNote(s), this.#senses(s, match, isSentence), this.#quote(s, match), this.#translation(s, isSentence), this.#actions(s, match), this.#explanation(s), this.#origin(s, match)];
  }

  #facts(match: LookupMatchView): HTMLElement {
    const pos = [...new Set(match.senses.map((x) => POS_LABEL[x.pos]))].slice(0, 2).join(', ');
    return h('p', { className: 'facts' },
      match.ipa && h('span', { className: 'ipa', lang: 'en-fonipa' }, match.ipa),
      h('span', {}, pos),
      match.cefr && h('span', { title: match.cefrEstimated ? 'Ước lượng từ độ phổ biến của từ' : 'Theo danh sách CEFR-J' }, `${match.cefrEstimated ? 'khoảng ' : ''}${match.cefr}`),
    );
  }

  #current(s: Session): SavedInfo | null {
    return s.view?.matches[s.match]?.saved ?? (s.view?.matches.length ? null : (s.view?.saved ?? null));
  }

  #savedNote(s: Session): HTMLElement | null {
    const saved = this.#current(s);
    if (!saved || s.justSaved) return null;
    if (s.recall === 'done') return h('p', { className: 'state', role: 'status' }, saved.status === 'learning' ? 'Từ này sẽ quay lại sớm trong lượt ôn.' : 'Đã tô lại mực cho từ này.');
    const when = new Date(saved.createdAt).toLocaleDateString('vi-VN');
    return h('p', { className: 'state' }, h('b', {}, STATUS_LABEL[saved.status]), `. Bạn lưu từ này ngày ${when}${saved.contexts > 1 ? `, đã gặp trong ${saved.contexts} câu` : ''}.`);
  }

  /** Gặp lại từ sắp quên khi đang đọc là lúc ôn tốt nhất: có sẵn ngữ cảnh, chỉ mất hai lần bấm. */
  #recall(s: Session, saved: SavedInfo): HTMLElement[] {
    const show = (step: Session['recall']) => () => ((s.recall = step), this.#update(s));
    if (s.recall === 'hidden') {
      return [
        h('p', { className: 'state' }, 'Bạn đã lưu từ này và mực đang phai. Thử nhớ nghĩa trước nhé.'),
        h('div', { className: 'actions' }, h('button', { className: 'primary', type: 'button', 'data-key': 'reveal', onclick: show('shown') }, 'Xem nghĩa')),
      ];
    }
    return [
      h('p', { className: 'answer' }, saved.meaning || 'Bạn chưa ghi nghĩa cho từ này.'),
      ...(saved.sentence ? [h('p', { className: 'quote', lang: 'en' }, saved.sentence)] : []),
      h('div', { className: 'actions' },
        h('button', { className: 'secondary', type: 'button', 'data-key': 'forgot', onclick: () => void this.#review(s, 1) }, 'Quên mất'),
        h('button', { className: 'primary', type: 'button', 'data-key': 'recalled', onclick: () => void this.#review(s, 3) }, 'Nhớ đúng'),
        h('button', { className: 'link', type: 'button', 'data-key': 'full', onclick: show('done') }, 'Bỏ qua')),
    ];
  }

  #senses(s: Session, match: LookupMatchView | null, isSentence: boolean): HTMLElement | null {
    if (isSentence) return null;
    const all: readonly DictionarySense[] = match?.senses ?? [];
    const shown = s.expanded ? all.length : Math.min(all.length, VISIBLE_SENSES);
    // Cả từ chỉ có một loại (cụm từ chẳng hạn) thì dòng đầu đã ghi, nhắc lại ở từng nghĩa chỉ thêm rối.
    const mixed = new Set(all.map((x) => x.pos)).size > 1;
    const name = 'sense';
    const radio = (index: number) =>
      h('input', { type: 'radio', name, checked: s.sense === index, 'data-key': `sense${index}`, onchange: () => ((s.sense = index), (s.touched = true), this.#update(s)) });
    const list = h('fieldset', { className: 'senses', 'aria-label': 'Chọn nghĩa đúng với câu' });
    all.slice(0, shown).forEach((sense, i) =>
      list.append(
        h('label', { className: 'sense' }, radio(i),
          h('span', {}, sense.gloss, mixed && ' ', mixed && h('span', { className: 'pos' }, POS_LABEL[sense.pos]), i === s.fits && h('span', { className: 'fits' }, ' hợp câu này'))),
      ),
    );
    const input = h('input', {
      type: 'text', value: s.custom, placeholder: all.length ? 'Tự ghi nghĩa khác' : 'Ghi nghĩa của bạn', 'aria-label': 'Tự ghi nghĩa', maxLength: 300, 'data-key': 'custom',
      onfocus: () => {
        if (s.sense === CUSTOM) return;
        s.sense = CUSTOM;
        s.touched = true;
        this.#update(s);
      },
      oninput: (e: Event) => (s.custom = (e.target as HTMLInputElement).value),
      onkeydown: (e: KeyboardEvent) => {
        e.stopPropagation();
        if (e.key === 'Escape') this.close();
        if (e.key === 'Enter') void this.#save(s);
      },
    });
    const wrapper = h('div', {});
    if (!all.length) wrapper.append(h('p', { className: 'state' }, s.view!.saved ? 'Nghĩa bạn đã ghi:' : `Từ điển offline không có “${s.view!.query}”.`));
    list.append(h('label', { className: 'sense' }, radio(CUSTOM), input));
    wrapper.append(list);
    if (all.length > shown) wrapper.append(h('button', { className: 'more link', type: 'button', 'data-key': 'more', onclick: () => ((s.expanded = true), this.#update(s)) }, `Xem thêm ${all.length - shown} nghĩa`));
    return wrapper;
  }

  #quote(s: Session, match: LookupMatchView | null): HTMLElement | null {
    const { sentence, offset, text } = s.target;
    if (!sentence || normalizeTerm(sentence) === normalizeTerm(text)) return null;
    const surface = match?.surface ?? text;
    // Cụm từ có thể bắt đầu trước chỗ người dùng bấm, nên tìm lại quanh vị trí đó.
    let at = sentence.lastIndexOf(surface, offset);
    if (at < 0 || at + surface.length <= offset) at = sentence.indexOf(surface);
    if (at < 0) return h('p', { className: 'quote', lang: 'en' }, sentence);
    return h('p', { className: 'quote', lang: 'en' }, sentence.slice(0, at), h('mark', {}, surface), sentence.slice(at + surface.length));
  }

  #translation(s: Session, isSentence: boolean): HTMLElement | null {
    if (s.translation) {
      return h('div', {},
        h('p', { className: 'vi' }, s.translation),
        h('p', { className: 'origin' }, s.plan === 'online' ? 'Dịch máy, gửi qua MyMemory' : 'Dịch máy, ngay trên máy bạn'));
    }
    if (s.translating) return h('p', { className: 'origin', role: 'status' }, s.translating);
    if (s.plan === 'ask') {
      return h('p', { className: 'vi' }, h('button', { className: 'link', type: 'button', 'data-key': 'translate', onclick: () => void this.#translate(s, 'device') }, 'Dịch cả câu'), ' (lần đầu Chrome cần tải bộ dịch)');
    }
    if (isSentence) {
      return h('p', { className: 'vi' }, 'Trình duyệt này không có sẵn bộ dịch. ', h('button', { className: 'link', type: 'button', 'data-key': 'settings', onclick: () => void this.#api.open('/cai-dat') }, 'Bật dịch trực tuyến trong Cài đặt'));
    }
    return null;
  }

  #actions(s: Session, match: LookupMatchView | null): HTMLElement {
    const saved = this.#current(s);
    const row = h('div', { className: 'actions' });
    if (s.justSaved && saved) {
      row.append(
        h('span', { role: 'status' }, s.justSaved === 'new' ? 'Đã lưu vào kho.' : 'Đã thêm câu này.'),
        h('button', { className: 'link', type: 'button', 'data-key': 'open', onclick: () => void this.#api.open(`/kho/${encodeURIComponent(saved.id)}`) }, 'Mở trong kho'),
      );
      if (s.justSaved === 'new') row.append(h('button', { className: 'link', type: 'button', 'data-key': 'undo', onclick: () => void this.#undo(s, saved) }, 'Bỏ lưu'));
    } else {
      row.append(
        h('button', { className: saved ? 'secondary' : 'primary', type: 'button', disabled: s.saving, 'data-key': 'save', onclick: () => void this.#save(s) }, s.saving ? 'Đang lưu…' : saved ? 'Thêm câu này' : 'Lưu từ'),
      );
      if (saved) row.append(h('button', { className: 'link', type: 'button', 'data-key': 'open', onclick: () => void this.#api.open(`/kho/${encodeURIComponent(saved.id)}`) }, 'Mở trong kho'));
    }
    if (s.view!.ai && s.ai.step !== 'done') {
      row.append(h('button', { className: 'link', type: 'button', disabled: s.ai.step === 'loading', 'data-key': 'ai', onclick: () => void this.#explain(s, match) }, s.ai.step === 'loading' ? 'AI đang đọc câu…' : 'Hỏi AI về câu này'));
    }
    const others = s.view!.matches.map((m, i) => ({ m, i })).filter(({ i }) => i !== s.match);
    const wrapper = h('div', { className: 'foot' }, row, s.saveError && h('p', { className: 'error', role: 'alert' }, s.saveError));
    if (others.length) {
      wrapper.append(
        h('p', { className: 'vi' }, 'Tra riêng: ',
          ...others.flatMap(({ m, i }, n) => [
            n ? ', ' : '',
            h('button', { className: 'link', type: 'button', lang: 'en', 'data-key': `match${i}`, onclick: () => ((s.match = i), (s.touched = false), (s.justSaved = null), (s.recall = 'hidden'), (s.ai = { step: 'idle' }), this.#preselect(s), this.#pickByTranslation(s), this.#update(s)) }, m.term),
          ])),
      );
    }
    return wrapper;
  }

  #explanation(s: Session): HTMLElement | null {
    if (s.ai.step === 'failed') return h('p', { className: 'error', role: 'alert' }, s.ai.message);
    if (s.ai.step !== 'done') return null;
    const v = s.ai.value;
    const box = h('div', { className: 'ai' }, h('p', {}, v.why_vi));
    if (!s.translation && v.sentence_vi) box.append(h('p', { className: 'soft' }, v.sentence_vi));
    if (v.structure.length) box.append(h('h3', {}, 'Cấu trúc câu'), h('dl', { className: 'structure' }, ...v.structure.flatMap((p) => [h('dt', { lang: 'en' }, p.text), h('dd', {}, p.role_vi)])));
    if (v.examples.length) box.append(h('h3', {}, 'Ví dụ khác'), h('ul', {}, ...v.examples.map((e) => h('li', {}, h('span', { className: 'en', lang: 'en' }, e.en), ' ', h('span', { className: 'soft' }, e.vi)))));
    if (v.synonyms.length) box.append(h('h3', {}, 'Từ gần nghĩa'), h('ul', {}, ...v.synonyms.map((e) => h('li', {}, h('span', { className: 'en', lang: 'en' }, e.term), ' ', h('span', { className: 'soft' }, e.difference_vi)))));
    if (v.collocations.length) box.append(h('h3', {}, 'Hay đi với'), h('p', { className: 'en', lang: 'en' }, v.collocations.join(', ')));
    if (v.memory_hook_vi) box.append(h('h3', {}, 'Mẹo nhớ'), h('p', {}, v.memory_hook_vi));
    return box;
  }

  #origin(s: Session, match: LookupMatchView | null): HTMLElement | null {
    const parts = [match && 'Nghĩa: từ điển offline', s.ai.step === 'done' && 'Giải thích: AI'].filter(Boolean);
    return parts.length ? h('p', { className: 'origin' }, parts.join('. ')) : null;
  }

  // ── Hành động ─────────────────────────────────────────────────────────

  #meaning(s: Session): string {
    return s.sense === CUSTOM ? s.custom.trim() : (s.view?.matches[s.match]?.senses[s.sense]?.gloss ?? '');
  }

  async #save(s: Session): Promise<void> {
    const match = s.view?.matches[s.match] ?? null;
    const isSentence = !match && normalizeTerm(s.target.text).split(' ').length > 6;
    const meaning = isSentence ? s.translation : this.#meaning(s);
    if (!meaning) {
      s.saveError = isSentence ? 'Cần bản dịch trước khi lưu cả câu.' : 'Chọn hoặc ghi một nghĩa trước khi lưu.';
      return this.#update(s);
    }
    s.saving = true;
    s.saveError = '';
    this.#update(s);
    const ai = s.ai.step === 'done' ? s.ai.value : null;
    try {
      const result = await this.#api.save({
        term: match?.term ?? s.target.text,
        meaning,
        pos: match?.senses[s.sense === CUSTOM ? 0 : s.sense]?.pos ?? '',
        ipa: match?.ipa ?? '',
        cefr: match?.cefr ?? '',
        cefrEstimated: match?.cefrEstimated ?? false,
        surface: match?.surface ?? s.target.text,
        sentence: isSentence ? '' : s.target.sentence,
        translation: s.translation || ai?.sentence_vi || '',
        ...(ai ? { topic: ai.topic, synonyms: ai.synonyms.map((x) => x.term) } : {}),
        ...this.#page(),
      });
      if (match) match.saved = result.saved;
      else s.view!.saved = result.saved;
      s.justSaved = result.created ? 'new' : 'context';
    } catch (error) {
      s.saveError = `Chưa lưu được: ${(error as Error).message}`;
    }
    s.saving = false;
    this.#update(s);
  }

  async #undo(s: Session, saved: SavedInfo): Promise<void> {
    await this.#api.remove(saved.id);
    const match = s.view?.matches[s.match];
    if (match) match.saved = null;
    else if (s.view) s.view.saved = null;
    s.justSaved = null;
    this.#update(s);
  }

  async #review(s: Session, grade: 1 | 3): Promise<void> {
    const match = s.view!.matches[s.match];
    const saved = this.#current(s)!;
    s.recall = 'done';
    const next = (await this.#api.review(saved.id, grade)) ?? saved;
    if (match) match.saved = next;
    else s.view!.saved = next;
    this.#update(s);
  }

  async #explain(s: Session, match: LookupMatchView | null): Promise<void> {
    s.ai = { step: 'loading' };
    this.#update(s);
    try {
      const value = await this.#api.explain({ term: match?.surface ?? s.target.text, sentence: s.target.sentence });
      s.ai = { step: 'done', value };
      if (!s.touched && !this.#current(s)) {
        s.custom = value.meaning_vi;
        s.sense = CUSTOM;
      }
    } catch (error) {
      s.ai = { step: 'failed', message: (error as Error).message };
    }
    this.#update(s);
  }
}
