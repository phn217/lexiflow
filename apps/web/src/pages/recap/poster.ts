/** Áp phích của tháng: mỗi từ đã nhặt là một con mực, từ còn nhớ rõ bơi sát mặt nước, từ sắp quên thì ở dưới sâu và bạc màu. */
import { BRAND, type MonthRecap } from '@lexiflow/core';
import { drawSquid, type Skin } from '@lexiflow/design/squid.ts';
import { type Day, skyTones } from '../../sea/day.ts';
import { drawReef } from '../../sea/reef.ts';
import { paintStill } from '../../sea/still.ts';

/** Mọi số đo bên dưới tính theo khổ 540 × 675, ảnh xuất ra nét gấp đôi. */
const [W, H, RATIO] = [540, 675, 2];
export const POSTER = { width: W * RATIO, height: H * RATIO } as const;

const TITLE = '"Phudu Variable", "Arial Narrow", sans-serif';
const UI = '"Signika Variable", system-ui, sans-serif';
const READ = '"Literata Variable", Georgia, serif';
const [EDGE, SEA, SHEET] = [36, 226, 588];
const [INK, SOFT, FOAM, SHELL] = ['#07303a', '#2e5a62', '#f2fffa', '#fffdf6'];

export interface PosterWord {
  term: string;
  strength: number;
  skin: Skin;
  seed: number;
}
export interface PosterData {
  month: string;
  recap: MonthRecap;
  words: readonly PosterWord[];
  day: Day;
}

export async function drawPoster(canvas: HTMLCanvasElement, { month, recap, words, day }: PosterData): Promise<void> {
  const sample = 'Tháng 0123456789 từ mới lượt ôn ngày học nhặt được Gần mực thì nhớ';
  await Promise.all([document.fonts.load(`900 40px ${TITLE}`, sample), document.fonts.load(`600 20px ${UI}`, sample), document.fonts.load(`600 20px ${READ}`)]);
  const c = canvas.getContext('2d')!;
  c.setTransform(RATIO, 0, 0, RATIO, 0, 0);
  paintStill(c, { w: W, h: H, ratio: RATIO, sea: SEA, floor: SHEET + 74, boat: { x: 404, scale: 0.58, name: 'MỰC' }, day });

  // Tên tháng trên trời.
  c.fillStyle = skyTones(day).sky === 'light' ? INK : FOAM;
  c.textBaseline = 'alphabetic';
  c.font = `900 82px ${TITLE}`;
  c.fillText(`Tháng ${Number(month.slice(5))}`, EDGE - 3, 94);
  c.font = `600 23px ${UI}`;
  c.fillText(words.length ? 'tôi nhặt được mấy con mực này' : `tôi ôn ${recap.reviews.toLocaleString('vi')} lượt`, EDGE, 126);

  shoal(c, words, { left: EDGE, top: SEA + 24, right: W - EDGE, bottom: SHEET - 64 });

  c.save();
  c.translate(0, SHEET - 92);
  drawReef(c, W, 104, { seed: Number(month.slice(5)) * 13 });
  c.restore();
  sheet(c, recap);
}

/** Tấm vỏ sò ở đáy: vài con số và tên app, mép trên gợn sóng. */
function sheet(c: CanvasRenderingContext2D, recap: MonthRecap): void {
  c.fillStyle = SHELL;
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) c.lineTo(x, SHEET + Math.sin(x / 13.5) * 3.2);
  c.lineTo(W, H);
  c.fill();

  const facts = [[recap.saved, 'từ mới'], [recap.reviews, 'lượt ôn'], [recap.studyDays, 'ngày học']] as const;
  let x = EDGE;
  for (const [value, label] of facts) {
    const text = value.toLocaleString('vi');
    c.fillStyle = INK;
    c.font = `900 38px ${TITLE}`;
    c.fillText(text, x, SHEET + 45);
    const wide = c.measureText(text).width;
    c.fillStyle = SOFT;
    c.font = `500 15px ${UI}`;
    c.fillText(label, x, SHEET + 65);
    x += Math.max(wide, c.measureText(label).width) + 30;
  }

  drawSquid(c, { x: W - 158, y: SHEET + 40, size: 60, skin: 'mastered', seed: 1, time: 2 });
  c.fillStyle = INK;
  c.font = `900 33px ${TITLE}`;
  c.fillText(BRAND.name, W - 126, SHEET + 43);
  c.fillStyle = SOFT;
  c.font = `500 13.5px ${UI}`;
  c.fillText(BRAND.tagline, W - 126, SHEET + 63);
}

interface Line {
  words: PosterWord[];
  size: number;
}
type Box = { left: number; top: number; right: number; bottom: number };

/** Tính theo cỡ chữ: con mực đứng trước mỗi từ rộng bao nhiêu, và hai từ cách nhau bao nhiêu. */
const [SQUID, GAP, LEADING] = [1.06, 0.4, 1.4];

/** Xếp kín khung như áp phích: mỗi dòng tự phóng cho đầy bề ngang, cỡ chung giảm dần tới khi vừa bề cao. */
function shoal(c: CanvasRenderingContext2D, words: readonly PosterWord[], box: Box): void {
  if (!words.length) return;
  const [room, tall] = [box.right - box.left, box.bottom - box.top];
  let list = [...words].sort((a, b) => b.strength - a.strength);
  for (;;) {
    for (let size = 60; size >= 12.5; size -= 0.5) {
      const lines = arrange(c, list, size, room);
      if (!lines) continue;
      const height = lines.reduce((sum, l) => sum + l.size * LEADING, 0);
      if (height <= tall) return paint(c, lines, box, (tall - height) / (lines.length + 1));
    }
    list = list.slice(0, Math.floor(list.length * 0.85));
  }
}

function arrange(c: CanvasRenderingContext2D, words: readonly PosterWord[], size: number, room: number): Line[] | null {
  c.font = `600 100px ${READ}`;
  const lines: (Line & { units: number })[] = [];
  for (const w of words) {
    // Bề rộng tính theo cỡ chữ 1px, nhân lên là ra bề rộng thật.
    const units = SQUID + c.measureText(w.term).width / 100;
    if (units * size > room) return null;
    const last = lines.at(-1);
    if (last && (last.units + GAP + units) * size <= room) {
      last.words.push(w);
      last.units += GAP + units;
    } else lines.push({ words: [w], units, size });
  }
  return lines.map((l) => ({ words: l.words, size: Math.min(size * 1.3, room / l.units) }));
}

function paint(c: CanvasRenderingContext2D, lines: readonly Line[], box: Box, spare: number): void {
  let y = box.top + spare;
  for (const { words, size } of lines) {
    c.font = `600 ${size}px ${READ}`;
    let x = box.left;
    for (const w of words) {
      const middle = y + (size * LEADING) / 2;
      drawSquid(c, { x: x + size * 0.42, y: middle - size * 0.06, size: size * 1.24, skin: w.skin, seed: w.seed, time: w.seed, angle: Math.sin(w.seed) * 0.16 });
      c.globalAlpha = 0.62 + 0.38 * Math.max(0, Math.min(1, (w.strength - 0.5) / 0.45));
      c.fillStyle = FOAM;
      c.fillText(w.term, x + size * SQUID, middle + size * 0.3);
      c.globalAlpha = 1;
      x += size * (SQUID + GAP) + c.measureText(w.term).width;
    }
    y += size * LEADING + spare;
  }
}
