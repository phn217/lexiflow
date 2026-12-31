const TICK = 10_000;

/**
 * Đếm số lần gặp lại từ đã lưu khi đọc. Một từ được tính khi nó ở trên trang ít nhất một nhịp
 * trong lúc người đọc đang xem trang, và mỗi địa chỉ chỉ tính một lần.
 */
export class Encounters {
  readonly #present: () => string[];
  readonly #report: (ids: string[]) => void;
  #timer: ReturnType<typeof setInterval> | undefined;
  #before = new Set<string>();
  #counted = new Set<string>();
  #url = '';

  constructor(present: () => string[], report: (ids: string[]) => void) {
    this.#present = present;
    this.#report = report;
  }

  start(): void {
    this.#timer ??= setInterval(() => this.#tick(), TICK);
  }

  stop(): void {
    clearInterval(this.#timer);
    this.#timer = undefined;
  }

  #tick(): void {
    if (document.hidden) return;
    if (this.#url !== location.href) {
      this.#url = location.href;
      this.#counted.clear();
      this.#before.clear();
    }
    const now = this.#present();
    const met = now.filter((id) => this.#before.has(id) && !this.#counted.has(id));
    this.#before = new Set(now);
    if (!met.length) return;
    for (const id of met) this.#counted.add(id);
    this.#report(met);
  }
}
