/** Theo dõi máy có vẽ kịp không, để biết lúc nào nên cho biển đứng yên. Mọi số đo tính bằng mili giây. */

/** Khung nào lâu hơn chừng này là mắt thấy giật. */
const LATE = 50;
/** Đang ì mà vẽ được nhanh cỡ này thì là đang khoẻ lại. */
const QUICK = 25;
/** Giật dồn lại tới chừng này thì là ì. */
const ENOUGH = 2000;

export class Pace {
  slow = false;
  #lag = 0;

  /** Ghi lại một khung vừa mất `cost`. Trả về true nếu tới khung này thì máy thành ra ì, hoặc hết ì. */
  add(cost: number): boolean {
    // Trang đang mở có khi chững cả giây, không phải tại biển, nên mỗi khung chỉ tính có chừng.
    if (cost > LATE) this.#lag += Math.min(cost, 200);
    else if (!this.slow) this.#lag -= cost * 2;
    else if (cost < QUICK) this.#lag -= ENOUGH / 20;
    this.#lag = Math.min(ENOUGH, Math.max(0, this.#lag));
    const before = this.slow;
    this.slow = before ? this.#lag > 0 : this.#lag === ENOUGH;
    return this.slow !== before;
  }

  reset(): void {
    this.slow = false;
    this.#lag = 0;
  }
}
