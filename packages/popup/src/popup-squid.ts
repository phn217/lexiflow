/** Con mực ló lên ở đầu khung tra. Từ chưa lưu thì nó còn mờ; vừa lưu hay vừa nhớ ra thì nó đổi màu, và lúc lưu thì phụt một làn mực. */
import { drawSquid, type Skin } from '@lexiflow/design/squid.ts';

/** Cạnh của canvas và chiều cao con mực; phần thừa để làn mực có chỗ loang. */
const [ROOM, SIZE] = [108, 82];
const PUFF = 1.1;
const CLOUDS = Array.from({ length: 11 }, (_, i) => ({ angle: 2.3 + Math.sin(i * 5.1) * 0.75, reach: 22 + (i % 4) * 9, size: 5 + ((i * 7) % 5) * 2, late: (i % 3) * 0.07 }));
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export interface Face {
  skin: Skin;
  seed: number;
  /** Từ đã nằm trong kho. */
  caught: boolean;
}

export class PopupSquid {
  readonly canvas = Object.assign(document.createElement('canvas'), { className: 'squid', ariaHidden: 'true' });
  #face: Face = { skin: 'new', seed: 1, caught: false };
  #flash = 0;
  #solid = 0.5;
  #puff = PUFF;
  #last = 0;

  /** Đổi con mực theo từ đang xem. Cùng một từ mà đổi màu thì đốm sắc tố bừng lên. */
  show(face: Face): void {
    const before = this.#face;
    if (before.seed === face.seed && (before.skin !== face.skin || before.caught !== face.caught)) this.#flash = 1.6;
    if (before.seed !== face.seed) this.#solid = face.caught ? 1 : 0.5;
    this.#face = face;
    if (this.canvas.isConnected && calm.matches) this.#draw(0);
  }

  squirt(): void {
    this.#puff = 0;
  }

  /** Gọi sau khi khung đã nằm trên trang. Khung đóng thì vòng vẽ tự dừng. */
  swim = (now = performance.now()): void => {
    if (!this.canvas.isConnected) return;
    const dt = Math.min(0.05, (now - this.#last) / 1000);
    this.#last = now;
    this.#draw(calm.matches ? 0 : dt, now / 1000);
    if (!calm.matches) requestAnimationFrame(this.swim);
  };

  /** `dt` bằng 0 là vẽ một lần rồi thôi. */
  #draw(dt: number, time = 2.4): void {
    const { skin, seed, caught } = this.#face;
    const solid = caught ? 1 : 0.5;
    this.#solid += (solid - this.#solid) * (dt ? 1 - Math.exp(-dt * 6) : 1);
    this.#flash = dt ? Math.max(0, this.#flash - dt * 1.3) : 0;
    this.#puff = dt ? this.#puff + dt : PUFF;

    const { canvas } = this;
    const ratio = Math.min(2.5, devicePixelRatio || 1);
    if (canvas.width !== Math.round(ROOM * ratio)) canvas.width = canvas.height = Math.round(ROOM * ratio);
    const c = canvas.getContext('2d')!;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, ROOM, ROOM);
    const [x, y] = [ROOM / 2, ROOM * 0.46];
    for (const { angle, reach, size, late } of CLOUDS) {
      const t = (this.#puff - late) / (PUFF - 0.2);
      if (t <= 0 || t >= 1) continue;
      const far = reach * (1 - (1 - t) ** 3);
      c.fillStyle = `rgba(3, 34, 44, ${0.8 * (1 - t) ** 1.4})`;
      c.beginPath();
      c.arc(x + Math.cos(angle) * far, y + 14 + Math.sin(angle) * far, size * (0.6 + t * 1.5), 0, 7);
      c.fill();
    }
    drawSquid(c, { x, y, size: SIZE, skin, seed, time, alpha: this.#solid, flash: this.#flash, look: [-0.8, 0.75], jet: Math.max(0, 1 - this.#puff / 0.4) * 0.9 });
  }
}
