/** Hai đàn cá nhỏ và Cá Ông, vị thần giữ thuyền của dân biển, lướt rất chậm ở tầng nước sâu. Đều chỉ là bóng nhạt. */
import { css, type Day } from './day.ts';
import type { Frame } from './scene.ts';
import { clamp, randomFrom } from './waves.ts';

type Context = CanvasRenderingContext2D;
const random = randomFrom(77);
const FISH = Array.from({ length: 26 }, (_, i) => ({ school: i % 2, dx: (random() - 0.5) * 190, dy: (random() - 0.5) * 70, phase: random() * 6, size: 7 + random() * 7 }));

export function drawFish(c: Context, { w, h, time, sea }: Frame, day: Day): void {
  c.fillStyle = css(day.water[0]!, 0.34);
  for (const f of FISH) {
    const span = w + 700;
    const x = f.school ? w + 350 - ((time * 26 + 500) % span) + f.dx : ((time * 19 + 180) % span) - 350 + f.dx;
    const y = sea + (f.school ? 330 : 210) + f.dy + Math.sin(time * 0.6 + f.phase) * 9 + Math.sin(x * 0.006) * 24;
    if (y < sea + 30 || y > h + 20) continue;
    const s = f.size * (f.school ? -1 : 1);
    const tall = Math.abs(s);
    const tail = Math.sin(time * 7 + f.phase) * 0.18 * tall;
    c.beginPath();
    c.moveTo(x + s, y);
    c.quadraticCurveTo(x + s * 0.3, y - tall * 0.42, x - s * 0.7, y);
    c.lineTo(x - s * 1.25, y - tall * 0.34 + tail);
    c.lineTo(x - s * 1.25, y + tall * 0.34 + tail);
    c.lineTo(x - s * 0.7, y);
    c.quadraticCurveTo(x + s * 0.3, y + tall * 0.42, x + s, y);
    c.fill();
  }
}

export function swimWhale(c: Context, { w, h, time, sea }: Frame, day: Day): void {
  const size = clamp(w * 0.42, 250, 560);
  const y = sea + 1180 + Math.sin(time * 0.25) * 26;
  if (y > -size * 0.3 && y < h + size * 0.3) drawWhale(c, w + size - ((time * 24 + 320) % (w + size * 2)), y, size, time, css(day.water[0]!, 0.3), css(day.water[3]!, 0.5));
}

/** Quay đầu sang trái, dài `size` điểm ảnh, tâm ở (x, y). */
function drawWhale(c: Context, x: number, y: number, size: number, time: number, color: string, shade: string): void {
  const beat = Math.sin(time * 0.9);
  const lift = Math.sin(time * 0.9 - 0.9) * 7;
  const tail = beat * 15;
  c.save();
  c.translate(x, y);
  c.scale(size / 420, size / 420);
  c.translate(-210, -62);
  c.rotate(Math.sin(time * 0.22) * 0.03);
  c.fillStyle = color;

  // Thân và đuôi.
  c.beginPath();
  c.moveTo(2, 58);
  c.bezierCurveTo(8, 26, 74, 8, 150, 12);
  c.bezierCurveTo(200, 14, 226, 18, 252, 26);
  c.quadraticCurveTo(262, 14, 274, 13);
  c.quadraticCurveTo(272, 24, 278, 34);
  c.bezierCurveTo(314, 46 + lift * 0.3, 338, 56 + lift, 362, 56 + tail);
  c.bezierCurveTo(374, 40 + tail, 394, 26 + tail * 1.5, 418, 24 + tail * 1.7);
  c.bezierCurveTo(412, 44 + tail * 1.5, 402, 54 + tail * 1.2, 392, 62 + tail);
  c.bezierCurveTo(404, 72 + tail, 412, 84 + tail * 1.2, 412, 98 + tail * 1.5);
  c.bezierCurveTo(390, 96 + tail * 1.3, 372, 84 + tail, 358, 72 + tail);
  c.bezierCurveTo(318, 88 + lift, 262, 108, 176, 112);
  c.bezierCurveTo(92, 114, 6, 100, 2, 58);
  c.fill();

  // Vây ngực dài.
  c.beginPath();
  c.moveTo(118, 86);
  c.bezierCurveTo(142, 112 - lift, 176, 146 - lift * 2, 214, 158 - lift * 2.4);
  c.bezierCurveTo(196, 126 - lift, 176, 100, 158, 84);
  c.fill();

  // Rãnh bụng, miệng và mắt.
  c.strokeStyle = shade;
  c.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(14 + i * 4, 74 + i * 5.4);
    c.bezierCurveTo(60, 86 + i * 5, 110, 90 + i * 4.4, 150 + i * 7, 92 + i * 3.4);
    c.stroke();
  }
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(3, 62);
  c.bezierCurveTo(34, 66, 62, 62, 82, 70);
  c.stroke();
  c.fillStyle = shade;
  c.beginPath();
  c.arc(90, 62, 3.6, 0, 7);
  c.fill();
  c.restore();
}
