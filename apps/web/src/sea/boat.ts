/** Thuyền câu mực: vẽ sẵn một lần thành ảnh, mỗi khung hình chỉ dán lại rồi thêm đèn, cờ và cần câu. */
import { css, type Day } from './day.ts';
import type { Frame } from './scene.ts';
import { waveAt } from './waves.ts';

type Context = CanvasRenderingContext2D;

/** Khổ ảnh thuyền, mực nước trên ảnh và đầu cần câu. */
export const BOAT = { width: 392, height: 236, water: 176, rod: [14, 66] } as const;
const LAMPS = [128, 152, 176, 200, 224, 248, 272, 296, 320, 344];
const HULL = 'M36 98C58 112 88 121 124 125L292 125C326 124 352 117 380 101L373 152C368 180 348 192 320 194L132 194C94 192 58 154 36 98Z';

export class Boat {
  /** Số đăng ký sơn trên mạn thuyền. */
  name = 'MỰC';
  /** 0..1, cần câu cong xuống khi có mực cắn câu. */
  pull = 0;
  readonly #deck = document.createElement('canvas').getContext('2d')!;
  #hull: HTMLCanvasElement | null = null;
  #key = '';
  #at = { x: 0, y: 0, tilt: 0, size: 1 };

  /** Vẽ lại từ đầu, sau khi phông chữ trên mạn thuyền vừa tải xong. */
  repaint(): void {
    this.#key = '';
  }

  draw(c: Context, { time, surface, scale: size, ratio }: Frame, day: Day, x: number): void {
    const pixel = Math.min(3, ratio * size * 1.15);
    const night = day.lamp > 0.45;
    const key = `${night}|${pixel.toFixed(2)}|${this.name}`;
    const deck = this.#deck;
    if (key !== this.#key || !this.#hull) {
      this.#key = key;
      this.#hull = paintHull(pixel, night, this.name);
      Object.assign(deck.canvas, { width: this.#hull.width, height: this.#hull.height });
    }
    const y = surface(x) + 3;
    const tilt = ((waveAt(x + 90, time) - waveAt(x - 90, time)) / 180) * 0.9 + Math.sin(time * 0.7) * 0.008;
    this.#at = { x, y, tilt, size };

    // Nhuộm thuyền theo màu trời, phần dưới mặt nước thì nhuộm màu nước.
    deck.setTransform(1, 0, 0, 1, 0, 0);
    deck.globalCompositeOperation = 'source-over';
    deck.clearRect(0, 0, deck.canvas.width, deck.canvas.height);
    deck.drawImage(this.#hull, 0, 0);
    deck.scale(pixel, pixel);
    deck.globalCompositeOperation = 'source-atop';
    const shade = day.night ? 0.52 : 0.1 + 0.16 * day.lamp;
    const dusk = deck.createLinearGradient(0, 40, 0, 190);
    dusk.addColorStop(0, css(day.sky[0]!, shade * 0.32));
    dusk.addColorStop(0.55, css(day.sky[0]!, shade * 0.5));
    dusk.addColorStop(1, css(day.sky[0]!, shade));
    deck.fillStyle = dusk;
    deck.fillRect(0, 0, BOAT.width, BOAT.height);
    deck.fillStyle = css(day.water[1]!, 0.72);
    deck.beginPath();
    deck.moveTo(0, BOAT.height);
    for (let i = 0; i <= BOAT.width; i += 14) {
      const along = i - BOAT.width / 2;
      deck.lineTo(i, BOAT.water + (waveAt(x + along * size, time) - waveAt(x, time) - 3) / size - tilt * along);
    }
    deck.lineTo(BOAT.width, BOAT.height);
    deck.fill();

    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.scale(size, size);
    c.translate(-BOAT.width / 2, -BOAT.water);
    c.drawImage(deck.canvas, 0, 0, BOAT.width, BOAT.height);
    drawMovingParts(c, time, day.lamp, this.pull);
    c.restore();
  }

  /** Đầu cần câu, tính theo màn hình. */
  get rod(): [number, number] {
    const { x, y, tilt, size } = this.#at;
    const dx = (BOAT.rod[0] - BOAT.width / 2) * size;
    const dy = (BOAT.rod[1] + this.pull * 16 - BOAT.water) * size;
    return [x + dx * Math.cos(tilt) - dy * Math.sin(tilt), y + dx * Math.sin(tilt) + dy * Math.cos(tilt)];
  }
}

function paintHull(scale: number, night: boolean, name: string): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: BOAT.width * scale, height: BOAT.height * scale });
  const c = canvas.getContext('2d')!;
  c.scale(scale, scale);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const fill = (color: string, d: string | Path2D) => {
    c.fillStyle = color;
    c.fill(typeof d === 'string' ? new Path2D(d) : d);
  };
  const line = (color: string, width: number, d: string) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(new Path2D(d));
  };
  const round = (color: string, x: number, y: number, w: number, h: number, r: number) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };

  // Cột và giàn đèn.
  line('#7a4a2b', 5, 'M112 124V42M356 112V38');
  line('#5d3820', 3, 'M112 44H356');
  line('#7a4a2b', 4.5, 'M206 60V10');
  line('#0a3b44', 1.2, 'M206 12L112 44M206 12L356 40M206 12L380 100');

  // Buồng lái.
  fill('#f6e3bd', 'M222 74H330V126H222Z');
  fill('#e4c897', 'M300 74H330V126H300Z');
  fill('#0d5a63', 'M212 76L220 64H334L342 76Z');
  fill('#127480', 'M220 64H334L336 67H218Z');
  for (const x of [230, 254, 278]) {
    round(night ? '#ffd98a' : '#0b4650', x, 84, 17, 17, 3);
    if (!night) line('#ffffff66', 2, `M${x + 4} 96L${x + 11} 88`);
  }
  round('#0d5a63', 306, 84, 15, 42, 2);

  // Người câu đội nón lá.
  fill('#0f5e68', 'M88 126C87 106 94 99 105 99 117 99 123 108 123 126Z');
  fill('#0b4650', 'M106 99C117 99 123 108 123 126H112C113 112 111 104 106 99Z');
  fill('#cf9468', 'M97 88A8.5 8.5 0 1 0 114 88 8.5 8.5 0 1 0 97 88Z');
  fill('#f7d995', 'M82 88C92 76 100 67 105 64 110 67 119 76 128 88 114 94 96 94 82 88Z');
  fill('#dfb566', 'M105 64C110 67 119 76 128 88 120 91.5 113 92.5 106 92.5 110 82 109 72 105 64Z');
  line('#c79a4e', 0.8, 'M105 65L94 91M105 65L104 92.5');

  // Thân thuyền.
  const hull = new Path2D(HULL);
  fill('#e5462a', hull);
  c.save();
  c.clip(hull);
  fill('#c93519', 'M200 90H400V200H200C240 180 262 150 268 125Z');
  fill('#0a3d47', 'M20 163C90 174 300 175 392 158V210H20Z');
  line('#fff0cf', 3, 'M20 161.5C90 172.5 300 173.5 392 156.5');
  line('#9e2410', 1.2, 'M40 118C80 140 130 144 200 144H392M52 136C92 154 140 157 210 157H392');
  c.restore();
  line('#fff0cf', 6, 'M38 101C60 115 90 124 125 127.5L292 127.5C326 126.5 351 119.5 378 104');
  line('#0d5a63', 2.4, 'M37 97C60 111 90 120 125 123.5L292 123.5C326 122.5 351 115.5 379 100');

  // Mắt thuyền.
  c.save();
  c.translate(86, 141);
  c.rotate(0.2);
  fill('#fff8e6', 'M-19 0C-10-13 10-13 19 0 10 11-10 11-19 0Z');
  fill('#0a2a33', 'M-8-1A7 7 0 1 0 6-1 7 7 0 1 0-8-1Z');
  fill('#fff', 'M-5.7-3.5A2.2 2.2 0 1 0-1.3-3.5 2.2 2.2 0 1 0-5.7-3.5Z');
  c.restore();
  c.fillStyle = '#fff0cf';
  c.font = "800 21px 'Phudu Variable', 'Arial Narrow', sans-serif";
  c.textAlign = 'center';
  c.fillText(name, 214, 153);

  // Lốp xe treo mạn.
  for (const x of [152, 286, 330]) {
    line('#0a2a33', 1.4, `M${x} 128V136`);
    line('#13262b', 6, `M${x - 8} 145A8 8 0 1 0 ${x + 8} 145 8 8 0 1 0 ${x - 8} 145Z`);
  }

  // Bóng đèn.
  for (const x of LAMPS) {
    line('#0a3b44', 1.4, `M${x} 44V53`);
    round('#0a3b44', x - 3, 52, 6, 4, 0);
    drawLamp(c, x, 6.2, 7.4, night ? '#fffbe6' : '#fdf3d3');
  }
  return canvas;
}

function drawLamp(c: Context, x: number, rx: number, ry: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, 62, rx, ry, 0, 0, 7);
  c.fill();
}

/** Phần động: cờ đuôi nheo, cần câu, quầng đèn. Gốc toạ độ là góc trên trái của ảnh thuyền. */
function drawMovingParts(c: Context, time: number, lamp: number, pull: number): void {
  c.fillStyle = '#e5462a';
  c.beginPath();
  c.moveTo(207, 11);
  for (let i = 0; i <= 8; i++) c.lineTo(207 + i * 4.6, 11 + i * 0.95 + Math.sin(time * 4 + i * 0.8) * (i * 0.32));
  for (let i = 8; i >= 0; i--) c.lineTo(207 + i * 4.6, 27 - i * 0.9 + Math.sin(time * 4 + i * 0.8 + 0.5) * (i * 0.32));
  c.fill();

  const [rx, ry] = BOAT.rod;
  c.lineCap = 'round';
  c.strokeStyle = '#cf9468';
  c.lineWidth = 5.5;
  c.beginPath();
  c.moveTo(103, 107);
  c.lineTo(84, 109);
  c.stroke();
  c.strokeStyle = '#f7d995';
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(94, 113);
  c.quadraticCurveTo(48, 78 - pull * 4, rx, ry + pull * 16);
  c.stroke();

  if (lamp <= 0.02) return;
  c.globalCompositeOperation = 'screen';
  LAMPS.forEach((x, i) => {
    const strength = lamp * (0.86 + 0.14 * Math.sin(time * 2.3 + i * 1.9) * Math.sin(time * 5.1 + i));
    const halo = c.createRadialGradient(x, 62, 1, x, 62, 58);
    halo.addColorStop(0, `rgba(255,238,180,${0.85 * strength})`);
    halo.addColorStop(0.12, `rgba(255,214,120,${0.42 * strength})`);
    halo.addColorStop(1, 'rgba(255,190,90,0)');
    c.fillStyle = halo;
    c.fillRect(x - 58, 4, 116, 116);
  });
  c.globalCompositeOperation = 'source-over';
  for (const x of LAMPS) drawLamp(c, x, 6.4, 7.6, `rgba(255,250,222,${Math.min(1, lamp * 1.2)})`);
}
