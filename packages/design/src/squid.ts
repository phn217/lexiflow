/** Con mực vẽ bằng canvas 2D, dùng chung cho app và khung tra trên trang web. Màu da nói lên trạng thái nhớ, như mực thật đổi màu bằng đốm sắc tố. */

interface Tone {
  top: string;
  low: string;
  spot: string;
  fin: string;
}
type Status = 'new' | 'learning' | 'fading' | 'mastered' | 'known';
/** `sink0` tới `sink4`: từ càng quên thì mực càng bạc màu, sink4 gần tiệp vào nước sâu. */
export type Skin = Exclude<Status, 'known'> | `sink${0 | 1 | 2 | 3 | 4}`;

const LEARNING: Tone = { top: '#f0704c', low: '#ffc9a3', spot: '#c23a22', fin: '#f79370' };
const FADING: Tone = { top: '#d98f7c', low: '#f6d9c6', spot: '#b4543f', fin: '#e8ad99' };
const PALE: Tone = { top: '#b4d0c4', low: '#f3faee', spot: '#74a69b', fin: '#cfe5da' };

const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
const mix = (a: string, b: string, t: number) => `#${[1, 3, 5].map((at) => Math.round(channel(a, at) * (1 - t) + channel(b, at) * t).toString(16).padStart(2, '0')).join('')}`;
const blend = (a: Tone, b: Tone, t: number): Tone => ({ top: mix(a.top, b.top, t), low: mix(a.low, b.low, t), spot: mix(a.spot, b.spot, t), fin: mix(a.fin, b.fin, t) });

const SKINS: Record<Skin, Tone> = {
  new: { top: '#a7e3d2', low: '#f3fff6', spot: '#4fae9d', fin: '#c8f1e4' },
  learning: LEARNING,
  fading: FADING,
  mastered: { top: '#e23f24', low: '#ff9d6b', spot: '#9c1f12', fin: '#ef6340' },
  sink0: LEARNING,
  sink1: blend(LEARNING, FADING, 0.5),
  sink2: FADING,
  sink3: blend(FADING, PALE, 0.4),
  sink4: blend(FADING, PALE, 0.8),
};

const sinkSkin = (strength: number): Skin => `sink${Math.min(4, Math.max(0, Math.round((0.93 - strength) / 0.1))) as 0 | 1 | 2 | 3 | 4}`;
/** Màu da của một từ: đang chìm thì theo độ nhớ, còn lại theo trạng thái. */
export function skinOf({ status, strength }: { status: Status; strength: number }): Skin {
  return status === 'fading' ? sinkSkin(strength) : status === 'known' ? 'mastered' : status;
}

/** Mỗi chữ một con mực riêng, lần nào mở cũng vẫn dáng ấy. */
export function seedOf(text: string): number {
  let n = 7;
  for (const c of text) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return n + 1;
}

export interface Squid {
  x: number;
  y: number;
  /** Chiều cao, tính bằng điểm ảnh. */
  size: number;
  skin: Skin;
  seed: number;
  /** Đầu nhọn hướng lên khi bằng 0. */
  angle?: number;
  time?: number;
  alpha?: number;
  /** 0..1, đốm sắc tố nở ra lúc giật mình hay được rọi đèn. */
  flash?: number;
  /** Hướng mắt nhìn, mỗi chiều -1..1. */
  look?: readonly [number, number];
  /** 0..1, lúc phụt nước thì xúc tu khép lại. */
  jet?: number;
  /** Quầng sáng ấm quanh thân. */
  glow?: number;
  /** Đội nón lá: con mực gia sư. */
  hat?: boolean;
}

const TAU = Math.PI * 2;
const ARMS = 6;
type Context = CanvasRenderingContext2D;

const shape = (d: string) => {
  let path: Path2D | undefined;
  return () => (path ??= new Path2D(d));
};
const BODY = 'M0-100C15-84 45-52 45-14 45 12 29 27 0 27-29 27-45 12-45-14-45-52-15-84 0-100Z';
const FIN = 'M0-98C18-97 50-84 68-55 71-47 63-42 54-41 44-40 34-36 24-26L0-30Z';
const body = shape(BODY);
/** Phần thân khuất sáng, nằm gọn trong thân nên không phải cắt hình. */
const shade = shape('M0-100C15-84 45-52 45-14 45 12 29 27 0 27 16 21 26 4 26-20 26-54 13-80 0-100Z');
const fin = shape(FIN);

/** Mép phải của thân tại t (0 ở chóp, 1 ở ngang mắt). */
function edge(t: number): [number, number] {
  const s = 1 - t;
  return [45 * s * s * t + 135 * s * t * t + 45 * t ** 3, -100 * s ** 3 - 252 * s * s * t - 156 * s * t * t - 14 * t ** 3];
}

interface Spot {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}
const spots = new Map<number, Spot[]>();
function spotsOf(seed: number): Spot[] {
  const made = spots.get(seed);
  if (made) return made;
  let s = seed * 7919 + 13;
  const random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const list = Array.from({ length: 17 }, () => {
    const [wide, y] = edge(0.22 + random() * 0.7);
    const r = 2.2 + random() * 3.6;
    return { x: (random() * 2 - 1) * Math.max(0, wide - r * 1.35), y, r, phase: random() * 6.3, speed: 0.7 + random() * 1.8 };
  });
  spots.set(seed, list);
  return list;
}

/** Thêm vào nét vẽ một xúc tu thuôn dần, uốn theo nhịp bơi. Trả về chỗ đầu xúc tu và hướng của nó. */
function arm(c: Context, x: number, y: number, length: number, base: number, bend: number, curl: number, steps: number): [number, number, number] {
  const back: [number, number][] = [];
  let px = x;
  let py = y;
  let angle = Math.PI / 2 - bend * 0.42;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const w = base * (1 - u) ** 0.8 + 0.7;
    const [dx, dy] = [Math.sin(angle) * w, Math.cos(angle) * w];
    if (i) c.lineTo(px - dx, py + dy);
    else c.moveTo(px - dx, py + dy);
    back.push([px + dx, py - dy]);
    angle += ((bend * 0.35 - curl * u * 1.6) / steps) * 2.2;
    px += (Math.cos(angle) * length) / steps;
    py += (Math.sin(angle) * length) / steps;
  }
  for (const [bx, by] of back.reverse()) c.lineTo(bx, by);
  c.closePath();
  return [px, py, angle];
}

function dot(c: Context, x: number, y: number, r: number): void {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, TAU);
}

/** Quầng sáng ấm quanh con mực, `size` là chiều cao của nó. */
export function drawHalo(c: Context, size: number, glow: number): void {
  const k = size / 190;
  const halo = c.createRadialGradient(0, -20 * k, 10 * k, 0, -20 * k, 170 * k);
  halo.addColorStop(0, `rgba(255,214,150,${0.5 * glow})`);
  halo.addColorStop(1, 'rgba(255,214,150,0)');
  c.fillStyle = halo;
  c.fillRect(-180 * k, -200 * k, 360 * k, 360 * k);
}

/** Nón lá đội lệch trên chóp đầu. */
function drawHat(c: Context): void {
  c.save();
  c.translate(3, -62);
  c.rotate(0.13);
  c.beginPath();
  c.moveTo(-74, 6);
  c.quadraticCurveTo(-30, -34, 0, -58);
  c.quadraticCurveTo(30, -34, 74, 6);
  c.quadraticCurveTo(0, 24, -74, 6);
  c.fillStyle = '#f7d995';
  c.fill();
  c.beginPath();
  c.moveTo(0, -58);
  c.quadraticCurveTo(30, -34, 74, 6);
  c.quadraticCurveTo(44, 14, 12, 15);
  c.quadraticCurveTo(22, -20, 0, -58);
  c.fillStyle = '#dfb566';
  c.fill();
  c.beginPath();
  for (const [x, y] of [[-46, 11], [-20, 14.5], [8, 15], [40, 12]] as const) {
    c.moveTo(0, -56);
    c.quadraticCurveTo(x * 0.45, -24, x, y);
  }
  c.strokeStyle = 'rgba(160,112,48,.55)';
  c.lineWidth = 1.6;
  c.stroke();
  c.restore();
}

export function drawSquid(c: Context, squid: Squid): void {
  const { x, y, size, skin, seed, angle = 0, time = 0, alpha = 1, flash = 0, look = [0, 0], jet = 0, glow = 0, hat = false } = squid;
  const tone = SKINS[skin];
  const t = time * 1.1 + seed * 2.4;
  const pump = Math.sin(t * 1.7) * (1 - jet);
  const joints = size > 70 ? 9 : 5;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha *= alpha;
  if (glow > 0) drawHalo(c, size, glow);
  c.scale(size / 190, size / 190);

  // Hai xúc tu dài và ba tay cùng màu vây vẽ một nét, ba tay sáng màu vẽ nét sau.
  const short = (i: number) => {
    const u = i / (ARMS - 1) - 0.5;
    arm(c, u * 60, 19 - Math.abs(u) * 18, 50 + (0.5 - Math.abs(u)) * 26 + jet * 16, 8, u * 1.7 * (1 - jet * 0.85) + Math.sin(t * 1.3 + i * 0.9) * 0.16, (u > 0 ? 1 : -1) * 0.75 * (1 - jet) + Math.sin(t + i * 1.7) * 0.3, joints);
  };
  c.fillStyle = tone.fin;
  c.beginPath();
  for (const side of [-1, 1]) {
    const [ex, ey, ea] = arm(c, side * 16, 16, 100 + jet * 22, 3.8, side * (0.62 - jet * 0.5) + Math.sin(t + side) * 0.14, side * -0.55 * (1 - jet) + Math.sin(t * 0.8 + side * 2) * 0.35 * (1 - jet), joints);
    c.moveTo(ex + Math.cos(ea) * 11, ey + Math.sin(ea) * 11);
    c.ellipse(ex, ey, 11, 5.2, ea, 0, TAU, true);
  }
  for (let i = 0; i < ARMS; i += 2) short(i);
  c.fill();
  c.fillStyle = tone.low;
  c.beginPath();
  for (let i = 1; i < ARMS; i += 2) short(i);
  c.fill();

  // Vây vỗ.
  c.fillStyle = tone.fin;
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side * (1 + pump * 0.07), 1);
    c.rotate(pump * 0.09);
    c.fill(fin());
    c.restore();
  }

  // Thân, mặt khuất bên phải, vệt sáng bên trái, đốm sắc tố.
  c.scale(1 - pump * 0.035 - jet * 0.08, 1 + pump * 0.03 + jet * 0.06);
  const skinFill = c.createLinearGradient(-14, -100, 12, 30);
  skinFill.addColorStop(0, tone.top);
  skinFill.addColorStop(0.62, tone.fin);
  skinFill.addColorStop(1, tone.low);
  c.fillStyle = skinFill;
  c.fill(body());
  const solid = c.globalAlpha;
  c.fillStyle = tone.spot;
  c.globalAlpha = solid * 0.18;
  c.fill(shade());
  c.fillStyle = '#fff';
  c.globalAlpha = solid * 0.34;
  c.beginPath();
  c.ellipse(-23, -46, 5.5, 25, 0.38, 0, TAU);
  c.fill();
  c.globalAlpha = solid;
  c.fillStyle = tone.spot;
  c.beginPath();
  for (const s of spotsOf(seed)) dot(c, s.x, s.y, Math.max(0.4, s.r * (0.42 + 0.3 * Math.sin(t * s.speed + s.phase) + flash * 0.95)));
  c.fill();
  if (hat) drawHat(c);

  // Mắt.
  const blink = Math.sin(t * 0.47 + seed) > 0.985 ? 0.12 : 1;
  c.fillStyle = '#fffaf0';
  c.beginPath();
  for (const side of [-1, 1]) {
    c.moveTo(side * 18.5 + 13.2, -4);
    c.ellipse(side * 18.5, -4, 13.2, 14.6 * blink, 0, 0, TAU);
  }
  c.fill();
  if (blink === 1) {
    c.fillStyle = '#0a2a33';
    c.beginPath();
    for (const side of [-1, 1]) dot(c, side * 17.1 + look[0] * 5.2, -4 + look[1] * 5.6, 7.4);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    for (const side of [-1, 1]) dot(c, side * 17.1 + look[0] * 5.2 - 2.4, -7 + look[1] * 5.6, 2.3);
    c.fill();
  }
  c.restore();
}

/** Vẽ một con mực vừa khít vào thẻ canvas của riêng nó, cao `size` điểm ảnh. */
export function paintSquid(canvas: HTMLCanvasElement, size: number, squid: Omit<Squid, 'x' | 'y' | 'size'>): void {
  const ratio = Math.min(2.5, devicePixelRatio || 1);
  const width = size * 0.96;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(size * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(size * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${size}px`;
  }
  const c = canvas.getContext('2d')!;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, width, size);
  drawSquid(c, { ...squid, x: width / 2, y: size * 0.45, size: size * 0.82 });
}
