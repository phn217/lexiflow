/** Rạn san hô mọc ra theo quy tắc phân nhánh: mọc ở đáy trang Hôm nay và làm bìa cho bài đọc. */
import { randomFrom } from './waves.ts';

interface Palette {
  water: [string, string, string];
  rays: string;
  /** San hô phía xa, ở giữa và gần nhất. */
  coral: [string, string, string];
  stones: [string, string];
}
/** Nước trong, chiều vàng, đêm, và chỗ nông đầy nắng: bìa mỗi bài đọc rơi vào một kiểu. */
const PALETTES: [Palette, ...Palette[]] = [
  { water: ['#2fb7a9', '#0c7a82', '#054455'], rays: 'rgba(255,241,190,.13)', coral: ['#0a6a70', '#ffb84d', '#f0492e'], stones: ['#fde2a6', '#8fd9c4'] },
  { water: ['#f9d58f', '#74b79b', '#0c6470'], rays: 'rgba(255,252,226,.26)', coral: ['#4a9a8c', '#fff1cf', '#e8532f'], stones: ['#ffb84d', '#fde2a6'] },
  { water: ['#12626c', '#06404d', '#02222d'], rays: 'rgba(160,240,220,.07)', coral: ['#0b505b', '#7fd0bf', '#ffc640'], stones: ['#2b7d7f', '#f0492e'] },
  { water: ['#b4ead5', '#45b5a7', '#0a6b76'], rays: 'rgba(255,255,240,.25)', coral: ['#239390', '#f0492e', '#fff3d6'], stones: ['#ffb84d', '#0d7f88'] },
];

interface Options {
  seed?: number;
  /** Có nước phía sau, để làm bìa bài đọc. */
  water?: boolean;
}

export function paintReef(canvas: HTMLCanvasElement, options: Options = {}): void {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (!w || !h) return;
  const ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  const c = canvas.getContext('2d')!;
  c.scale(ratio, ratio);
  drawReef(c, w, h, options);
}

/** Vẽ vào khung rộng `w`, cao `h`, san hô mọc từ mép dưới lên. */
export function drawReef(c: CanvasRenderingContext2D, w: number, h: number, { seed = 5, water = false }: Options = {}): void {
  const random = randomFrom(seed * 7717);
  const palette = (water && PALETTES[Math.floor(seed / 11) % PALETTES.length]) || PALETTES[0];
  if (water) paintWater(c, w, h, random, palette);

  c.lineCap = 'round';
  const branch = (x: number, y: number, angle: number, length: number, width: number, depth: number): void => {
    const [ex, ey] = [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(angle - 0.3) * length * 0.5, y + Math.sin(angle - 0.3) * length * 0.5, ex, ey);
    c.stroke();
    if (depth) for (const side of [-1, 1]) branch(ex, ey, angle + side * (0.28 + random() * 0.3), length * (0.72 + random() * 0.14), width * 0.76, depth - 1);
  };
  const unit = Math.min(h, 340);
  const across = Math.max(3, Math.round(w / 120));
  const row = (color: string, base: number, count: number, size: number, shift: number) => {
    c.strokeStyle = color;
    for (let i = 0; i < count; i++) branch(w * ((i + shift) / count) + (random() - 0.5) * 30, h + 6, -Math.PI / 2 + (random() - 0.5) * 0.3, unit * size * (0.8 + random() * 0.4), unit * base, 4);
  };
  const shift = water ? random() * 0.5 : 0;
  row(palette.coral[0], 0.05, across, 0.2, 0.2 + shift);
  row(palette.coral[1], 0.036, Math.ceil(across * 0.6), 0.15, 0.7 - shift);
  row(palette.coral[2], 0.044, Math.ceil(across * 0.7), 0.16, 0.35 + shift);

  // San hô não phía trước.
  for (let i = 0; i < across * 0.7; i++) {
    const [x, r] = [w * random(), unit * (0.08 + random() * 0.08)];
    c.fillStyle = palette.stones[i % 2]!;
    c.beginPath();
    c.arc(x, h + r * 0.2, r, 0, 7);
    c.fill();
    c.strokeStyle = 'rgba(3,64,80,.28)';
    c.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      c.arc(x, h + r * 0.2, r * (0.3 + k * 0.24), Math.PI * 1.05, Math.PI * 1.95);
      c.stroke();
    }
  }
}

function paintWater(c: CanvasRenderingContext2D, w: number, h: number, random: () => number, { water: colors, rays }: Palette): void {
  const water = c.createLinearGradient(0, 0, 0, h);
  colors.forEach((color, i) => water.addColorStop([0, 0.55, 1][i]!, color));
  c.fillStyle = water;
  c.fillRect(0, 0, w, h);
  c.fillStyle = rays;
  for (let i = 0; i < 6; i++) {
    const x = w * (0.1 + i * 0.17);
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + 18 + random() * 26, 0);
    c.lineTo(x - h * 0.28 + 60, h);
    c.lineTo(x - h * 0.28 - 10, h);
    c.fill();
  }
}
