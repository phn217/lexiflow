/** Một tấm ảnh tĩnh của vùng biển, vẽ vào canvas bất kỳ. Áp phích tháng dùng nó làm nền. */
import { Boat } from './boat.ts';
import type { Day } from './day.ts';
import { drawFish } from './fish.ts';
import { type Backdrop, PlainWater, type View, Water } from './water.ts';
import { waveAt } from './waves.ts';

export interface Still {
  w: number;
  h: number;
  /** Mấy điểm ảnh thật cho một đơn vị đo. */
  ratio: number;
  /** Mặt nước và đáy cát cách mép trên bao nhiêu. */
  sea: number;
  floor: number;
  boat: { x: number; scale: number; name: string };
  day: Day;
}

/** Giây thứ mấy của cảnh thì sóng và cá đứng chỗ đẹp. */
const MOMENT = 24;

export function paintStill(c: CanvasRenderingContext2D, { w, h, ratio, sea, floor, boat, day }: Still): void {
  const band = sea * 0.13;
  const horizon = sea - band;
  const arc = Math.min(1.08, Math.max(0, day.sun));
  const view: View = {
    time: MOMENT, sea, band, floor, deep: (h - sea) * 0.92, skyHeight: sea,
    // Trưa thì mặt trời ở góc phải cho khỏi đè lên tiêu đề, chiều thì ngả xuống cạnh mũi thuyền.
    sun: [w * (arc > 0.8 ? 0.4 : 0.84), horizon - Math.sin(Math.PI * Math.min(arc, 1)) * horizon * 0.66 + 6 + Math.max(0, arc - 1) * 900, w * 0.058],
    moon: [w * 0.85, horizon * 0.3, w * 0.034],
    boat: [boat.x, 96 * boat.scale, 34, 1], torch: [0, 0, 0], land: [w * 2.1, sea * 0.42],
  };
  const [canvas, water] = open();
  water.resize(w, h, ratio);
  water.draw(view, day);
  c.drawImage(canvas, 0, 0, w, h);
  water.release?.();

  const frame = { w, h, ratio, time: MOMENT, dt: 0, sea, scale: boat.scale, surface: (x: number) => sea + waveAt(x, MOMENT) };
  drawFish(c, frame, day);
  const ship = new Boat();
  ship.name = boat.name;
  ship.draw(c, frame, day, boat.x);
}

function open(): [HTMLCanvasElement, Backdrop] {
  try {
    const canvas = document.createElement('canvas');
    return [canvas, new Water(canvas)];
  } catch {
    const canvas = document.createElement('canvas');
    return [canvas, new PlainWater(canvas)];
  }
}
