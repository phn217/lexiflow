import type { Explanation } from '@lexiflow/core/ai.ts';
import { type DictionarySense, normalizeTerm, POS_LABEL, rankSenses, STATUS_LABEL } from '@lexiflow/core';
import type { LookupMatchView, LookupView, PopupApi, SavedInfo } from '@lexiflow/store';
import { seedOf, skinOf } from '@lexiflow/design/squid.ts';
import { h, icon, wave } from './dom.ts';
import { type Anchor, Floating, type FloatingOptions } from './floating.ts';
import { markActive } from './highlighter.ts';
import { PopupSquid } from './popup-squid.ts';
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

/** Dài mà không khớp mục từ nào: người dùng bôi cả câu để xem bản dịch. */
const isSentence = (s: Session, match: LookupMatchView | null) => !match && normalizeTerm(s.target.text).split(' ').length > 6;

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
  /** Từ đang chìm: nhớ lại trước, xem nghĩa sau. */
  recall: 'hidden' | 'shown' | 'done';
}

/** Ba phần của khung: mặt nước ở trên, nội dung cuộn được ở giữa, hàng nút ở dưới. Vẽ lại thì chỉ thay phần chữ, sóng và con mực vẫn trôi tiếp. */
interface Parts {
  water: HTMLElement;
  head: HTMLElement;
  body: HTMLElement;
  foot: HTMLElement;
  squid: PopupSquid;
}
type Content = (HTMLElement | null)[];

export class LookupPopup extends Floating {
  readonly #api: PopupApi;
  readonly #page: LookupPopupOptions['page'];
  #session: Session | null = null;
  #parts: Parts | null = null;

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
    const squid = new PopupSquid();
    const head = h('div', {});
    const water = h('header', { className: 'water' }, head, h('div', { className: 'wave' }, wave()), squid.canvas, this.#closeButton());
    const parts: Parts = { water, head, body: h('div', { className: 'scroll' }), foot: h('div', { className: 'foot' }), squid };
    const card = h('section', { className: 'card', role: 'dialog', 'aria-label': `Tra từ: ${target.text.slice(0, 60)}`, tabIndex: -1, 'data-sheet': true, 'data-reserve': 400 }, water, parts.body, parts.foot, h('i', { className: 'tail' }));
    this.#draw(session, parts);
    this.mount(card, target.anchor, target.range);
    this.#session = session;
    this.#parts = parts;
    squid.swim();
    markActive(target.range ?? null);
    if (focus) card.focus({ preventScroll: true });
    void this.#load(session);
  }

  override close(): void {
    this.#session = null;
    this.#parts = null;
    markActive(null);
    super.close();
  }

  #update(session: Session): void {
    if (this.#session !== session || !this.#parts) return;
    const { body } = this.#parts;
    const focused = (this.root.activeElement as HTMLElement | null)?.dataset.key;
    const scroll = body.scrollTop;
    this.#draw(session, this.#parts);
    body.scrollTop = scroll;
    if (focused) this.root.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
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

  #draw(s: Session, { water, head, body, foot, squid }: Parts): void {
    const match = s.view?.matches[s.match] ?? null;
    const term = match?.term ?? s.view?.query ?? s.target.text;
    const saved = this.#current(s);
    water.classList.toggle('long', term.length > 34);
    head.replaceChildren(h('h2', { lang: 'en', style: `--letters: ${Math.max(...term.split(/[\s-]/).map((part) => part.length))}` }, term), this.#facts(s, match, term));
    squid.show({ skin: saved ? skinOf({ status: saved.status, strength: saved.recall }) : 'new', seed: seedOf(term), caught: saved !== null });
    const [content, buttons] = this.#content(s, match, saved);
    body.replaceChildren(...content.filter((n) => n !== null));
    foot.replaceChildren(...buttons.filter((n) => n !== null));
  }

  #closeButton(): HTMLElement {
    return h('button', { className: 'icon close', type: 'button', title: 'Đóng', 'aria-label': 'Đóng', 'data-key': 'close', onclick: () => this.close() }, icon('close'));
  }

  #content(s: Session, match: LookupMatchView | null, saved: SavedInfo | null): [body: Content, foot: Content] {
    if (s.error) {
      const retry = () => (void this.#load(s), (s.error = ''), this.#update(s));
      return [[h('p', { className: 'error', role: 'alert' }, s.error)], [h('div', { className: 'actions' }, h('button', { className: 'secondary', type: 'button', 'data-key': 'retry', onclick: retry }, 'Thử lại'))]];
    }
    if (!s.view) return [[h('div', { className: 'loading', role: 'status', 'aria-label': 'Đang tra từ' }, h('i'), h('i'), h('i'))], []];
    if (saved?.due && s.recall !== 'done') return this.#recall(s, saved);
    return [
      [this.#savedNote(s, match, saved), this.#senses(s, match), this.#quote(s, match), this.#translation(s, match), this.#explanation(s), this.#origin(s, match)],
      this.#actions(s, match, saved),
    ];
  }

  #facts(s: Session, match: LookupMatchView | null, term: string): HTMLElement {
    const pos = [...new Set(match?.senses.map((x) => POS_LABEL[x.pos]))].slice(0, 2).join(', ');
    return h('p', { className: 'facts' },
      match?.ipa && h('span', { className: 'ipa', lang: 'en-fonipa' }, match.ipa),
      h('button', { className: 'icon', type: 'button', title: 'Nghe phát âm', 'aria-label': 'Nghe phát âm', 'data-key': 'speak', onclick: () => speak(term, s.view?.device.accent ?? 'en-US') }, icon('speak')),
      match && h('span', {}, pos, ' ', match.cefr && h('span', { title: match.cefrEstimated ? 'Ước lượng từ độ phổ biến của từ' : 'Theo danh sách CEFR-J' }, `${match.cefrEstimated ? 'khoảng ' : ''}${match.cefr}`)),
    );
  }

  #current(s: Session): SavedInfo | null {
    return s.view?.matches[s.match]?.saved ?? (s.view?.matches.length ? null : (s.view?.saved ?? null));
  }

  #savedNote(s: Session, match: LookupMatchView | null, saved: SavedInfo | null): HTMLElement | null {
    if (!saved || s.justSaved) return null;
    if (s.recall === 'done') return h('p', { className: 'state', role: 'status' }, saved.status === 'learning' ? 'Từ này sẽ quay lại sớm trong lượt ôn.' : 'Đã kéo từ này lên lại.');
    const when = new Date(saved.createdAt).toLocaleDateString('vi-VN');
    return h('p', { className: 'state' }, h('b', {}, STATUS_LABEL[saved.status]), `. Bạn lưu ${isSentence(s, match) ? 'câu' : 'từ'} này ngày ${when}${saved.contexts > 1 ? `, đã gặp trong ${saved.contexts} câu` : ''}.`);
  }

  /** Gặp lại từ sắp quên khi đang đọc là lúc ôn tốt nhất: có sẵn ngữ cảnh, chỉ mất hai lần bấm. */
  #recall(s: Session, saved: SavedInfo): [body: Content, foot: Content] {
    const show = (step: Session['recall']) => () => ((s.recall = step), this.#update(s));
    if (s.recall === 'hidden') {
      return [
        [h('p', { className: 'state' }, 'Bạn đã lưu từ này và nó đang chìm. Thử nhớ nghĩa trước nhé.')],
        [h('div', { className: 'actions' }, h('button', { className: 'primary', type: 'button', 'data-key': 'reveal', onclick: show('shown') }, 'Xem nghĩa'))],
      ];
    }
    return [
      [h('p', { className: 'answer' }, saved.meaning || 'Bạn chưa ghi nghĩa cho từ này.'), saved.sentence ? h('p', { className: 'quote', lang: 'en' }, saved.sentence) : null],
      [
        h('div', { className: 'actions' },
          h('button', { className: 'secondary', type: 'button', 'data-key': 'forgot', onclick: () => void this.#review(s, 1) }, 'Quên mất'),
          h('button', { className: 'primary', type: 'button', 'data-key': 'recalled', onclick: () => void this.#review(s, 3) }, 'Nhớ đúng'),
          h('button', { className: 'link', type: 'button', 'data-key': 'full', onclick: show('done') }, 'Bỏ qua')),
      ],
    ];
  }

  #senses(s: Session, match: LookupMatchView | null): HTMLElement | null {
    if (isSentence(s, match)) return null;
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
          h('span', {}, sense.gloss, mixed && ' ', mixed && h('span', { className: 'pos' }, POS_LABEL[sense.pos]), i === s.fits && ' ', i === s.fits && h('span', { className: 'fits' }, 'hợp câu này'))),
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

  #translation(s: Session, match: LookupMatchView | null): HTMLElement | null {
    if (s.translation) {
      return h('div', {},
        h('p', { className: 'vi' }, s.translation),
        h('p', { className: 'origin' }, s.plan === 'online' ? 'Dịch máy, gửi qua MyMemory' : 'Dịch máy, ngay trên máy bạn'));
    }
    if (s.translating) return h('p', { className: 'origin', role: 'status' }, s.translating);
    if (s.plan === 'ask') {
      return h('p', { className: 'vi' }, h('button', { className: 'link', type: 'button', 'data-key': 'translate', onclick: () => void this.#translate(s, 'device') }, 'Dịch cả câu'), ' (lần đầu Chrome cần tải bộ dịch)');
    }
    if (isSentence(s, match)) {
      return h('p', { className: 'vi' }, 'Trình duyệt này không có sẵn bộ dịch. ', h('button', { className: 'link', type: 'button', 'data-key': 'settings', onclick: () => void this.#api.open('/cai-dat') }, 'Bật dịch trực tuyến trong Cài đặt'));
    }
    return null;
  }

  #actions(s: Session, match: LookupMatchView | null, saved: SavedInfo | null): Content {
    const row = h('div', { className: 'actions' });
    const whole = isSentence(s, match);
    if (s.justSaved && saved) {
      row.append(
        h('span', { className: 'done', role: 'status' }, s.justSaved === 'new' ? 'Đã lưu vào kho.' : 'Đã thêm câu này.'),
        h('button', { className: 'link', type: 'button', 'data-key': 'open', onclick: () => void this.#api.open(`/kho/${encodeURIComponent(saved.id)}`) }, 'Mở trong kho'),
      );
      if (s.justSaved === 'new') row.append(h('button', { className: 'link', type: 'button', 'data-key': 'undo', onclick: () => void this.#undo(s, saved) }, 'Bỏ lưu'));
    } else {
      const label = saved ? 'Thêm câu này' : whole ? 'Lưu câu' : 'Lưu từ';
      // Câu đã nằm trong kho thì không còn gì để thêm.
      if (!saved || !whole) row.append(h('button', { className: saved ? 'secondary' : 'primary', type: 'button', disabled: s.saving, 'data-key': 'save', onclick: () => void this.#save(s) }, s.saving ? 'Đang lưu…' : label));
      if (saved) row.append(h('button', { className: 'link', type: 'button', 'data-key': 'open', onclick: () => void this.#api.open(`/kho/${encodeURIComponent(saved.id)}`) }, 'Mở trong kho'));
    }
    if (s.view!.ai && s.ai.step !== 'done') {
      row.append(h('button', { className: 'link', type: 'button', disabled: s.ai.step === 'loading', 'data-key': 'ai', onclick: () => void this.#explain(s, match) }, s.ai.step === 'loading' ? 'AI đang đọc câu…' : 'Hỏi AI về câu này'));
    }
    // Báo lỗi ngay cạnh nút vừa bấm. Để trong phần cuộn thì nó rơi khỏi tầm mắt.
    const trouble = s.saveError || (s.ai.step === 'failed' ? s.ai.message : '');
    const others = s.view!.matches.map((m, i) => ({ m, i })).filter(({ i }) => i !== s.match);
    const pick = (i: number) => () => ((s.match = i), (s.touched = false), (s.justSaved = null), (s.recall = 'hidden'), (s.ai = { step: 'idle' }), this.#preselect(s), this.#pickByTranslation(s), this.#update(s));
    return [
      row,
      trouble ? h('p', { className: 'error', role: 'alert' }, trouble) : null,
      others.length
        ? h('p', { className: 'vi' }, 'Tra riêng: ', ...others.flatMap(({ m, i }, n) => [n ? ', ' : '', h('button', { className: 'link', type: 'button', lang: 'en', 'data-key': `match${i}`, onclick: pick(i) }, m.term)]))
        : null,
    ];
  }

  #explanation(s: Session): HTMLElement | null {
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
    const whole = isSentence(s, match);
    const meaning = whole ? s.translation : this.#meaning(s);
    if (!meaning) {
      s.saveError = whole ? 'Cần bản dịch trước khi lưu cả câu.' : 'Chọn hoặc ghi một nghĩa trước khi lưu.';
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
        sentence: whole ? '' : s.target.sentence,
        translation: s.translation || ai?.sentence_vi || '',
        ...(ai ? { topic: ai.topic, synonyms: ai.synonyms.map((x) => x.term) } : {}),
        ...this.#page(),
      });
      if (match) match.saved = result.saved;
      else s.view!.saved = result.saved;
      s.justSaved = result.created ? 'new' : 'context';
      if (this.#session === s) this.#parts!.squid.squirt();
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
    // Lời giải thích nằm dưới bản dịch, nên cuộn nó vào tầm mắt.
    const [body, answer] = [this.#parts?.body, this.root.querySelector<HTMLElement>('.ai')];
    if (this.#session === s && body && answer) body.scrollTop = answer.offsetTop - 8;
  }
}
