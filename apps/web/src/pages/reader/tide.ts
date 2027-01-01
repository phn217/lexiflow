/** Mực nước của bài đọc: nước dâng theo phần chữ đã biết, nâng thuyền thúng lên tới cầu tàu 95% là đọc trôi. */
import { COVERAGE_HARD } from '@lexiflow/core';
import { css, type Day } from '../../sea/day.ts';

const TOP = 34;

export class Tide {
  readonly #canvas: HTMLCanvasElement;
  readonly #c: CanvasRenderingContext2D;
  /** Đáy thước là bao nhiêu phần chữ. Bài càng khó thì thước càng dài, để nước không bao giờ cạn trơ đáy. */
  #low = 0.8;
  #level = 0;
  #ahead = 0;
  #speed = 0;
  #target: { level: number; ahead: number } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#c = canvas.getContext('2d')!;
  }

  /** `level` là phần đang biết, `ahead` là phần sẽ biết khi học xong các từ đã lưu. */
  set(level: number, ahead: number): void {
    if (!this.#target) {
      this.#low = Math.min(0.8, 1 - 2.3 * (1 - level));
      this.#level = this.#ahead = this.#low;
    }
    this.#target = { level, ahead };
  }

  /** `dt` bằng 0 nghĩa là máy đang tắt chuyển động: nước đứng ngay ở mức cuối. */
  draw(dt: number, time: number, day: Day, ink: string): void {
    const [canvas, c, target] = [this.#canvas, this.#c, this.#target];
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!w || !target) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const [across, down] = [Math.round(w * ratio), Math.round(h * ratio)];
    if (canvas.width !== across || canvas.height !== down) Object.assign(canvas, { width: across, height: down });
    if (dt) {
      this.#speed += ((target.level - this.#level) * 26 - this.#speed * 5) * dt;
      this.#level += this.#speed * dt;
      this.#ahead += (target.ahead - this.#ahead) * (1 - Math.exp(-dt * 4));
    } else [this.#level, this.#ahead, this.#speed] = [target.level, target.ahead, 0];
    const [level, ahead] = [this.#level, this.#ahead];

    const y = (v: number) => TOP + ((1 - v) / (1 - this.#low)) * (h - TOP);
    const surface = (x: number, base: number, phase: number, size: number) => y(base) + Math.sin(x * 0.035 + time * 1.4 + phase) * size + Math.sin(x * 0.071 - time * 1.9 + phase) * size * 0.45;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, css(day.sky[1]!));
    sky.addColorStop(0.7, css(day.sky[2]!));
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);

    const water = (base: number, phase: number, size: number, fill: string | CanvasGradient) => {
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, surface(x, base, phase, size));
      c.lineTo(w, h);
      c.fillStyle = fill;
      c.fill();
    };
    const deck = y(COVERAGE_HARD);
    drawJetty(c, w, h, deck, time);
    if (ahead > level + 0.002) water(ahead, 2.1, 2.4, css(day.water[0]!, 0.5));
    const deep = c.createLinearGradient(0, y(level), 0, h);
    deep.addColorStop(0, css(day.water[0]!));
    deep.addColorStop(0.3, css(day.water[1]!));
    deep.addColorStop(1, css(day.water[2]!));

    const boatX = w * 0.3;
    const slope = (surface(boatX + 24, level, 0, 3.4) - surface(boatX - 24, level, 0, 3.4)) / 48;
    drawCoracle(c, boatX, surface(boatX, level, 0, 3.4), slope + Math.sin(time * 1.2) * 0.02);
    water(level, 0, 3.4, deep);
    c.strokeStyle = 'rgba(242,255,250,.9)';
    c.lineWidth = 2.4;
    c.beginPath();
    for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, surface(x, level, 0, 3.4));
    c.stroke();

    c.font = "600 15px 'Signika Variable', 'Segoe UI', sans-serif";
    c.fillStyle = ink;
    if (ahead > level + 0.012 && ahead < COVERAGE_HARD - 0.004) {
      c.textAlign = 'left';
      c.fillText(`${w < 320 ? 'sẽ lên' : 'học xong từ đã lưu:'} ${Math.floor(ahead * 100)}%`, 18, y(ahead) - 9);
    }
    // Cờ sát mép trên thì chữ dời sang bên trái cầu tàu.
    c.textAlign = 'right';
    const [textX, textY] = deck - 46 > 14 ? [w - 12, deck - 46] : [w - 122, deck - 12];
    c.fillText('95% là đọc trôi', textX, textY);
  }
}

/** Cầu tàu đứng ở vạch 95%, có cờ. */
function drawJetty(c: CanvasRenderingContext2D, w: number, h: number, deck: number, time: number): void {
  c.fillStyle = '#7a4a2b';
  for (const x of [w - 96, w - 52, w - 12]) c.fillRect(x, deck, 7, h - deck);
  c.fillStyle = '#a4673c';
  c.fillRect(w - 112, deck - 9, 112, 10);
  c.fillStyle = '#f0492e';
  c.fillRect(w - 101, deck - 40, 3.5, 32);
  c.beginPath();
  c.moveTo(w - 98, deck - 40);
  c.lineTo(w - 70 + Math.sin(time * 3) * 2, deck - 33);
  c.lineTo(w - 98, deck - 26);
  c.fill();
}

function drawCoracle(c: CanvasRenderingContext2D, x: number, y: number, tilt: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.fillStyle = '#ffc640';
  c.beginPath();
  c.moveTo(-40, -13);
  c.bezierCurveTo(-34, 14, -18, 21, 0, 21);
  c.bezierCurveTo(18, 21, 34, 14, 40, -13);
  c.fill();
  c.strokeStyle = '#e79a1c';
  c.lineWidth = 1.4;
  for (let i = -3; i <= 3; i++) {
    c.beginPath();
    c.moveTo(i * 11 - 9, -9);
    c.lineTo(i * 8 + 4, 17 - Math.abs(i) * 4);
    c.moveTo(i * 11 + 9, -9);
    c.lineTo(i * 8 - 4, 17 - Math.abs(i) * 4);
    c.stroke();
  }
  c.strokeStyle = '#f0492e';
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-40, -13);
  c.quadraticCurveTo(0, -8, 40, -13);
  c.stroke();
  c.restore();
}
