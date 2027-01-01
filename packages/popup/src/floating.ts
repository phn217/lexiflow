import tokens from '@lexiflow/design/tokens.css?inline';
import type { DeviceSettings } from '@lexiflow/store';
import styles from './popup.css?inline';

export interface Anchor {
  left: number;
  top: number;
  bottom: number;
  /** Mép phải của từ, để đuôi khung chỉ đúng vào giữa từ. */
  right?: number;
}

export interface FloatingOptions {
  /** Trong extension dùng 'closed' để trang web không đọc được kho từ của người dùng. */
  shadow?: ShadowRootMode;
  /** Đặt thẳng vào phần tử này thay vì nổi cạnh chữ. */
  inline?: HTMLElement;
  /** Sáng tối theo trang chứa nó thay vì theo cài đặt của khung tra. */
  matchPage?: boolean;
}

/** Cách mép màn hình, và cách từ đang tra (vừa đủ cho cái đuôi của khung). */
const [GAP, REACH] = [8, 14];
/** Thấp hơn mức này thì thà che lên từ còn hơn không đọc được gì. */
const LOWEST = 290;
/** Đuôi nằm cách mép trái của khung chừng này, và không được chạm vào góc bo. */
const [TAIL, CORNER] = [64, 38];
/** Con mực thò lên khỏi mép trên của khung tra. */
const PEEK = 30;

/** Khung nổi neo vào một đoạn chữ, cô lập khỏi CSS của trang bằng shadow DOM. */
export class Floating {
  readonly host = document.createElement('lexiflow-popup');
  protected readonly root: ShadowRoot;
  protected card: HTMLElement | null = null;
  readonly #inline: HTMLElement | undefined;
  readonly #matchPage: boolean;

  constructor({ shadow = 'open', inline, matchPage = false }: FloatingOptions = {}) {
    this.#inline = inline;
    this.#matchPage = matchPage;
    if (inline) this.host.dataset.inline = '';
    this.root = this.host.attachShadow({ mode: shadow });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(tokens + styles);
    this.root.adoptedStyleSheets = [sheet];
    // Gõ trong khung thì trang bên dưới không được hiểu là phím tắt của nó.
    for (const type of ['keydown', 'keyup', 'keypress'] as const) this.host.addEventListener(type, (e) => e.stopPropagation());
  }

  get isOpen(): boolean {
    return this.card !== null;
  }

  protected setTheme(theme: DeviceSettings['theme']): void {
    const panel = this.#matchPage ? document.documentElement.dataset.panel : theme === 'system' ? undefined : theme;
    if (panel) this.host.dataset.panel = panel;
    else delete this.host.dataset.panel;
    // Đặt thêm ở style vì CSS của trang lạ có thể đè lên :host.
    this.host.style.setProperty('color-scheme', panel ?? 'light dark', 'important');
  }

  protected mount(card: HTMLElement, anchor: Anchor, range?: Range): void {
    this.close();
    this.card = card;
    this.root.append(card);
    document.addEventListener('keydown', this.#escape, true);
    if (this.#inline) return this.#inline.append(this.host);
    // Hộp thoại modal và chế độ toàn màn hình che mọi thứ nằm ngoài chúng, nên khung phải nằm bên trong.
    const element = range && (range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement);
    (element?.closest('dialog:modal') ?? document.fullscreenElement ?? document.documentElement).append(this.host);
    this.#place(card, anchor);
    document.addEventListener('pointerdown', this.#outside, true);
  }

  close(): void {
    this.card?.remove();
    this.card = null;
    this.host.remove();
    document.removeEventListener('pointerdown', this.#outside, true);
    document.removeEventListener('keydown', this.#escape, true);
  }

  /** Đặt khung ở phía rộng hơn của từ. Chỗ hẹp thì khung thấp lại và cuộn bên trong, chứ không tràn khỏi màn hình. */
  #place(card: HTMLElement, anchor: Anchor): void {
    const origin = this.host.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const below = innerHeight - anchor.bottom - REACH - GAP;
    const above = anchor.top - REACH - GAP - PEEK;
    const down = below >= Math.max(card.offsetHeight, Number(card.dataset.reserve ?? 0)) || below >= above;
    const lowest = card.dataset.reserve ? LOWEST : card.offsetHeight;
    card.dataset.side = down ? 'below' : 'above';
    card.style.setProperty('--room', `${Math.max(lowest, down ? below : above)}px`);
    // Có mép phải thì khung lệch sang trái một chút, cho đuôi chỉ vào giữa từ.
    const middle = (anchor.left + (anchor.right ?? anchor.left + TAIL * 2)) / 2;
    const x = Math.max(GAP, Math.min(middle - TAIL, width - card.offsetWidth - GAP));
    card.style.setProperty('--x', `${x - origin.left}px`);
    card.style.setProperty('--tail', `${Math.max(CORNER, Math.min(middle - x, card.offsetWidth - CORNER))}px`);
    // Nằm trên từ thì neo cạnh dưới, để nội dung tải thêm làm khung cao lên phía trên.
    const y = down ? Math.min(anchor.bottom + REACH, innerHeight - GAP - lowest) : Math.max(anchor.top - REACH, lowest + PEEK + GAP);
    card.style.setProperty('--y', `${y - origin.top}px`);
  }

  readonly #outside = (event: Event): void => {
    if (!event.composedPath().includes(this.host)) this.close();
  };
  readonly #escape = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      this.close();
    }
  };
}
