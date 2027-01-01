/** Vẽ cả đàn mực nhỏ cho nhẹ máy: mỗi con có một ô trong tấm ảnh chung, mỗi khung hình chỉ vẽ lại vài con, còn vị trí thì con nào cũng trôi mượt. */
import { drawHalo, drawSquid, type Squid } from '@lexiflow/design/squid.ts';

export interface Swimmer extends Squid {
  alpha: number;
  angle: number;
  zoom?: number;
}

/** Ô rộng, cao gấp mấy lần con mực, và tâm con mực nằm ở đâu trong ô. */
const [WIDE, TALL, LEFT, TOP] = [1.16, 1.5, 0.58, 0.6];
const TURNS = 4;
const SHEET = 2000;

export class Shoal {
  readonly #sheet = document.createElement('canvas').getContext('2d')!;
  readonly #drawn = new Set<number>();
  #squids: readonly Swimmer[] | null = null;
  #key = '';
  #turn = 0;

  /** `squids` phải là cùng một mảng qua các khung hình. Con nào `alpha` gần 0 thì bỏ qua. `still`: cảnh đứng yên nên vẽ lại đủ mọi con. */
  draw(c: CanvasRenderingContext2D, squids: readonly Swimmer[], time: number, ratio: number, still: boolean): void {
    if (!squids.length) return;
    const most = squids.reduce((size, s) => Math.max(size, s.size), 0);
    const [w, h] = [Math.ceil(most * WIDE * ratio), Math.ceil(most * TALL * ratio)];
    const columns = Math.max(1, Math.floor(SHEET / w));
    const key = `${squids.length}|${w}|${h}`;
    const sheet = this.#sheet;
    if (squids !== this.#squids || key !== this.#key) {
      Object.assign(sheet.canvas, { width: Math.min(columns, squids.length) * w, height: Math.ceil(squids.length / columns) * h });
      this.#squids = squids;
      this.#key = key;
      this.#drawn.clear();
    }
    this.#turn = (this.#turn + 1) % TURNS;

    squids.forEach((s, i) => {
      if (s.alpha < 0.02 || (!still && this.#drawn.has(i) && i % TURNS !== this.#turn && !((s.flash ?? 0) > 0.04))) return;
      const [left, top] = [(i % columns) * w, Math.floor(i / columns) * h];
      sheet.setTransform(1, 0, 0, 1, 0, 0);
      sheet.clearRect(left, top, w, h);
      sheet.setTransform(ratio, 0, 0, ratio, left, top);
      drawSquid(sheet, { ...s, x: most * LEFT, y: most * TOP, angle: 0, alpha: 1, glow: 0, time });
      this.#drawn.add(i);
    });
    squids.forEach((s, i) => {
      if (s.alpha < 0.02) return;
      const zoom = s.zoom ?? 1;
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.angle);
      c.scale(zoom, zoom);
      c.globalAlpha = s.alpha;
      if ((s.glow ?? 0) > 0.01) drawHalo(c, s.size, s.glow!);
      c.drawImage(sheet.canvas, (i % columns) * w, Math.floor(i / columns) * h, w, h, -most * LEFT, -most * TOP, w / ratio, h / ratio);
      c.restore();
    });
  }
}
