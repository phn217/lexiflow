import tokens from '@lexiflow/design/tokens.css?inline';
import type { DeviceSettings } from '@lexiflow/store';
import styles from './popup.css?inline';

export interface Anchor {
  left: number;
  top: number;
  bottom: number;
}

export interface FloatingOptions {
  /** Trong extension dùng 'closed' để trang web không đọc được kho từ của người dùng. */
  shadow?: ShadowRootMode;
  /** Đặt thẳng vào phần tử này thay vì nổi cạnh chữ. */
  inline?: HTMLElement;
}

const GAP = 8;
/** Thấp hơn mức này thì thà che lên từ còn hơn không đọc được gì. */
const LOWEST = 260;

/** Khung nổi neo vào một đoạn chữ, cô lập khỏi CSS của trang bằng shadow DOM. */
export class Floating {
  readonly host = document.createElement('lexiflow-popup');
  protected readonly root: ShadowRoot;
  protected card: HTMLElement | null = null;
  readonly #inline: HTMLElement | undefined;

  constructor({ shadow = 'open', inline }: FloatingOptions = {}) {
    this.#inline = inline;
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
    // Kiểu nội tuyến vì `all: initial` ở :host sẽ xoá mọi giá trị kế thừa từ trang.
    this.host.style.setProperty('color-scheme', theme === 'system' ? 'light dark' : theme, 'important');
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
    const below = innerHeight - anchor.bottom - GAP * 2;
    const above = anchor.top - GAP * 2;
    const down = below >= Math.max(card.offsetHeight, Number(card.dataset.reserve ?? 0)) || below >= above;
    const lowest = card.dataset.reserve ? LOWEST : card.offsetHeight;
    card.dataset.side = down ? 'below' : 'above';
    card.style.setProperty('--room', `${Math.max(lowest, down ? below : above)}px`);
    card.style.setProperty('--x', `${Math.max(GAP, Math.min(anchor.left, width - card.offsetWidth - GAP)) - origin.left}px`);
    // Nằm trên từ thì neo cạnh dưới, để nội dung tải thêm làm khung cao lên phía trên.
    const y = down ? Math.min(anchor.bottom + GAP, innerHeight - GAP - lowest) : Math.max(anchor.top - GAP, lowest + GAP);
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
