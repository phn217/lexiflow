import { BRAND, type MonthRecap } from '@lexiflow/core';
import logo from '@lexiflow/design/logo.svg?url';

export const POSTER = { width: 1080, height: 1350 } as const;
const INK = '#4d21b3';
const PAPER = '#fcfbff';
const READ = '"Literata Variable", Georgia, serif';
const UI = '"Bricolage Grotesque Variable", system-ui, sans-serif';
const EDGE = 72;

interface PosterData {
  month: string;
  recap: MonthRecap;
  words: readonly { term: string; strength: number }[];
}

/** Tờ áp phích của tháng: chính những từ đã học là hình vẽ, từ nào sắp quên thì mực loãng hơn. */
export async function drawPoster(canvas: HTMLCanvasElement, { month, recap, words }: PosterData): Promise<void> {
  const [mark] = await Promise.all([loadImage(logo), document.fonts.load(`600 60px ${READ}`), document.fonts.load(`700 60px ${UI}`)]);
  const pen = canvas.getContext('2d')!;
  const { width, height } = POSTER;
  pen.clearRect(0, 0, width, height);
  pen.fillStyle = INK;
  pen.fillRect(0, 0, width, height);

  pen.textBaseline = 'alphabetic';
  pen.fillStyle = PAPER;
  pen.font = `700 62px ${UI}`;
  pen.letterSpacing = '-2px';
  pen.fillText(`Tháng ${Number(month.slice(5))}, tôi nhặt được`, EDGE, 128);
  pen.letterSpacing = '0px';

  wall(pen, words, { left: EDGE, top: 190, right: width - EDGE, bottom: 990 });

  // Tờ giấy trắng góc dưới, góc trên trái vuông như mọi khung khác của Mực.
  pen.fillStyle = PAPER;
  pen.beginPath();
  pen.roundRect(0, 1040, width, height - 1040, [0, 64, 0, 0]);
  pen.fill();
  const facts = [
    [recap.saved, 'từ mới'],
    [recap.reviews, 'lượt ôn'],
    [recap.studyDays, 'ngày học'],
  ] as const;
  let x = EDGE;
  for (const [value, label] of facts) {
    pen.fillStyle = '#25104f';
    pen.font = `700 84px ${UI}`;
    pen.letterSpacing = '-3px';
    const text = value.toLocaleString('vi');
    pen.fillText(text, x, 1152);
    const size = pen.measureText(text).width;
    pen.letterSpacing = '0px';
    pen.font = `500 30px ${UI}`;
    pen.fillStyle = '#5b4b84';
    pen.fillText(label, x, 1194);
    x += Math.max(size, pen.measureText(label).width) + 76;
  }
  pen.drawImage(mark, EDGE - 4, 1236, 58, 58);
  pen.fillStyle = '#25104f';
  pen.font = `700 44px ${UI}`;
  pen.fillText(BRAND.name, EDGE + 66, 1281);
  const name = pen.measureText(BRAND.name).width;
  pen.font = `500 30px ${UI}`;
  pen.fillStyle = '#5b4b84';
  pen.fillText(BRAND.tagline, EDGE + 66 + name + 22, 1280);
}

type Box = { left: number; top: number; right: number; bottom: number };

interface Line {
  words: { term: string; strength: number }[];
  size: number;
}

const GAP = 0.36;
const LEADING = 1.12;

/** Xếp chữ kín khung như áp phích: mỗi dòng tự phóng cho đầy bề ngang, cỡ chung giảm dần tới khi vừa bề cao. */
function wall(pen: CanvasRenderingContext2D, words: PosterData['words'], box: Box): void {
  if (!words.length) return;
  const room = box.right - box.left;
  const tall = box.bottom - box.top;
  let list = [...words].sort((a, b) => b.strength - a.strength);
  for (;;) {
    for (let size = 170; size >= 30; size -= 3) {
      const lines = arrange(pen, list, size, room);
      if (!lines) continue;
      const height = lines.reduce((sum, l) => sum + l.size * LEADING, 0);
      if (height <= tall) return paintWall(pen, lines, box, Math.min(26, (tall - height) / lines.length));
    }
    list = list.slice(0, Math.floor(list.length * 0.8));
  }
}

function arrange(pen: CanvasRenderingContext2D, words: PosterData['words'], size: number, room: number): Line[] | null {
  pen.font = `600 100px ${READ}`;
  const lines: (Line & { units: number })[] = [];
  for (const w of words) {
    // Bề rộng tính theo cỡ chữ 1px, nhân lên là ra bề rộng thật.
    const units = pen.measureText(w.term).width / 100;
    if (units * size > room) return null;
    const last = lines.at(-1);
    if (last && (last.units + GAP + units) * size <= room) {
      last.words.push(w);
      last.units += GAP + units;
    } else lines.push({ words: [w], units, size });
  }
  return lines.map((l) => ({ words: l.words, size: Math.min(size * 1.7, room / l.units) }));
}

function paintWall(pen: CanvasRenderingContext2D, lines: readonly Line[], box: Box, spare: number): void {
  let y = box.top;
  pen.fillStyle = PAPER;
  for (const { words, size } of lines) {
    pen.font = `600 ${size}px ${READ}`;
    let x = box.left;
    for (const w of words) {
      pen.globalAlpha = 0.34 + 0.66 * Math.max(0, Math.min(1, (w.strength - 0.4) / 0.6));
      pen.fillText(w.term, x, y + size * 0.86);
      x += pen.measureText(w.term).width + size * GAP;
    }
    y += size * LEADING + spare;
  }
  pen.globalAlpha = 1;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Không mở được logo.'));
    image.src = src;
  });
}
