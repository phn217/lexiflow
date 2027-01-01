/** Màu trời, màu nước và màu chữ theo giờ trong ngày. Không giờ nào đi qua màu tím. */

export type Rgb = [number, number, number];

interface Stop {
  hour: number;
  sky: string[];
  water: string[];
  land: string[];
  glow: string;
  foam: string;
  ray: number;
  lamp: number;
  stars: number;
  /** 1 là trời tối: khung đổi sang màu tối. */
  night: number;
}

const STOPS: Stop[] = [
  { hour: 5.5, sky: ['#2f7f88', '#8fc4b0', '#ffe0a0', '#ffb566'], water: ['#369c90', '#0d6c73', '#064858', '#032d3c'], land: ['#c9c79c', '#7fa892', '#2f6a68'], glow: '#ffcf87', ray: 0.55, lamp: 0.25, stars: 0.1, night: 0, foam: '#fff3d6' },
  { hour: 8, sky: ['#3fb0c4', '#8fd9d5', '#d6f0da', '#fbf0c6'], water: ['#27a69c', '#08727a', '#045365', '#033848'], land: ['#a9dacb', '#5fb09f', '#23786f'], glow: '#fff1b8', ray: 1, lamp: 0, stars: 0, night: 0, foam: '#ffffff' },
  { hour: 14, sky: ['#2aa3c0', '#7fd3d6', '#c8eedd', '#f4f3cf'], water: ['#22a39c', '#076f7a', '#045164', '#023548'], land: ['#a0d8cc', '#54ab9e', '#1d746f'], glow: '#fff4c4', ray: 1, lamp: 0, stars: 0, night: 0, foam: '#ffffff' },
  { hour: 16.6, sky: ['#2f8f9e', '#96c9b8', '#f7dc9c', '#ffb765'], water: ['#349f8c', '#0a6a72', '#054a5a', '#022e3c'], land: ['#e0b981', '#97936f', '#2c6361'], glow: '#ffd98a', ray: 0.8, lamp: 0.1, stars: 0, night: 0, foam: '#fff0cf' },
  { hour: 17.8, sky: ['#1a7682', '#86c6b0', '#fdd388', '#f26a38'], water: ['#4aa78f', '#0d666e', '#054455', '#022935'], land: ['#e2814d', '#9a5a42', '#1f4a4e'], glow: '#ffc06a', ray: 0.6, lamp: 0.75, stars: 0.05, night: 0, foam: '#ffe6bd' },
  { hour: 18.7, sky: ['#062733', '#14525d', '#4b8576', '#ef8d4a'], water: ['#238e85', '#0a5561', '#043443', '#02202b'], land: ['#7d6a52', '#2f4f50', '#0d3239'], glow: '#ff9d55', ray: 0.12, lamp: 1, stars: 0.5, night: 1, foam: '#ffdfae' },
  { hour: 20.5, sky: ['#02141c', '#062a36', '#0d4652', '#1f6f70'], water: ['#14807c', '#074a56', '#032c3a', '#021a24'], land: ['#12505a', '#0b3b46', '#062630'], glow: '#bfe9d2', ray: 0, lamp: 1, stars: 1, night: 1, foam: '#d9fff0' },
  { hour: 24, sky: ['#010f16', '#04212c', '#0a3a46', '#165a60'], water: ['#117370', '#06424e', '#022734', '#02161f'], land: ['#0e434d', '#08313b', '#051f28'], glow: '#bfe9d2', ray: 0, lamp: 1, stars: 1, night: 1, foam: '#d9fff0' },
];
export const [DAWN, MIDNIGHT] = [STOPS[0]!.hour, STOPS.at(-1)!.hour];

/** Vùng biển lúc một giờ nào đó. Màu là số 0..1, đi từ trên xuống dưới. */
export interface Day {
  hour: number;
  sky: Rgb[];
  water: Rgb[];
  land: Rgb[];
  glow: Rgb;
  foam: Rgb;
  /** Nắng xiên trong nước, đèn trên thuyền, sao: 0..1. */
  ray: number;
  lamp: number;
  stars: number;
  night: boolean;
  /** 0 lúc mặt trời mọc, 1 lúc lặn. */
  sun: number;
  moon: number;
}

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const channel = (hex: string, i: number) => toLinear(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255);

/** Pha màu trong OKLab để cam sang xanh đi qua xám ấm chứ không lẫn tím. */
function toLab(hex: string): Rgb {
  const [r, g, b] = [channel(hex, 0), channel(hex, 1), channel(hex, 2)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function fromLab(L: number, a: number, b: number): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const out = (v: number) => Math.min(1, Math.max(0, toGamma(Math.max(0, v))));
  return [out(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), out(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), out(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
function mix(a: string, b: string, t: number): Rgb {
  const [x, y] = [toLab(a), toLab(b)];
  return fromLab(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
}

export const css = ([r, g, b]: Rgb, alpha = 1) => `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)} / ${alpha})`;

export function dayAt(at: number): Day {
  const hour = Math.min(MIDNIGHT, Math.max(DAWN, at));
  const next = Math.max(1, STOPS.findIndex((s) => s.hour >= hour));
  const [a, b] = [STOPS[next - 1]!, STOPS[next]!];
  const t = (hour - a.hour) / (b.hour - a.hour);
  const colors = (key: 'sky' | 'water' | 'land') => a[key].map((c, i) => mix(c, b[key][i]!, t));
  const number = (key: 'ray' | 'lamp' | 'stars' | 'night') => a[key] + (b[key] - a[key]) * t;
  return {
    hour, sky: colors('sky'), water: colors('water'), land: colors('land'), glow: mix(a.glow, b.glow, t), foam: mix(a.foam, b.foam, t),
    ray: number('ray'), lamp: number('lamp'), stars: number('stars'), night: number('night') > 0.5,
    // Mặt trời mọc lúc 5,3 giờ và lặn lúc 18,4 giờ; trăng lên sau đó.
    sun: (hour - 5.3) / (18.4 - 5.3), moon: Math.min(1, Math.max(0, (hour - 18.6) / 1.6)),
  };
}

const light = (color: Rgb) => 0.2126 * toLinear(color[0]) + 0.7152 * toLinear(color[1]) + 0.0722 * toLinear(color[2]);
/** Chữ nằm trên trời: nền ấy hợp chữ đậm hay chữ kem, bên nào tương phản hơn thì dùng. */
function tone(a: Rgb, b: Rgb, share: number): 'light' | 'dark' {
  const sky = light(a) * (1 - share) + light(b) * share + 0.05;
  return sky / 0.075 > 1.03 / sky ? 'light' : 'dark';
}
/** Trời cao và trời sát chân trời. */
export const skyTones = ({ sky }: Day) => ({ sky: tone(sky[1]!, sky[2]!, 0.35), low: tone(sky[2]!, sky[3]!, 0.4) });

/** Giờ thật trên đồng hồ. Quá nửa đêm vẫn là đêm cho tới lúc hửng sáng. */
export function realHour(now = new Date()): number {
  const hour = now.getHours() + now.getMinutes() / 60;
  return hour < DAWN ? MIDNIGHT : hour;
}

export function clockText(hour: number): string {
  const minutes = Math.round(hour * 60) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
