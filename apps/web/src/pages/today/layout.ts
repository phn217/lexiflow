/** Xếp chỗ cho đàn mực trên trang Hôm nay. Chỉ tính toán, không đụng tới trang; mọi chiều cao tính từ mặt nước xuống. */
import { type Shot, SHOTS } from '../../sea/shots.ts';
import { randomFrom } from '../../sea/waves.ts';

export interface Spot {
  x: number;
  y: number;
}
interface Box extends Spot {
  w: number;
  h: number;
}
export interface Sinking {
  id: string;
  /** Bề ngang của con mực kèm nhãn chữ. */
  width: number;
  /** 0 là vừa tới hẹn, 1 là chìm sâu nhất. */
  depth: number;
}
export interface HeroLayout {
  height: number;
  /** Chỗ từng từ đậu. Từ nào không còn chỗ thì không có tên ở đây. */
  spots: ReadonlyMap<string, Spot>;
  /** Que sáng nhử mực ở cuối dây câu, đàn từ mới quây quanh nó. */
  lure: Spot;
  hintBottom: number;
}

const [ABOVE, BELOW] = [66, 52];
const ROW = 44;
const [ROUNDS, TRIES] = [4, 260];

/** Thuyền thúng là nút bấm chính, nằm cố định ở mép trái. */
const CORACLE = { desktop: { left: 52, width: 326 }, phone: { left: 10, width: 228 } };

export const columnOf = (size: { w: number; h: number }) => {
  const phone = size.w < 760;
  return Math.max(size.h - SHOTS.today(size).sea - (phone ? 84 : 26), phone ? 430 : 380);
};
export const depthOf = (column: number, depth: number) => ABOVE + depth * (column - ABOVE - BELOW);

/** Que sáng nằm ở cuối dây câu, phía trước mũi thuyền. */
export const lureOf = ({ boat, scale }: Shot): Spot => ({ x: boat! - 182 * scale - 6, y: 128 * scale + 8 });

export function layoutHero(size: { w: number; h: number }, words: readonly Sinking[], { gaugeLabel = 0, newer = 0, hint = 0 }: { gaugeLabel?: number; newer?: number; hint?: number }): HeroLayout {
  const phone = size.w < 760;
  const shot = SHOTS.today(size);
  const { sea, boat, scale } = shot;
  const column = columnOf(size);
  const height = sea + column + 40;
  // Điện thoại có thanh mục ở cạnh dưới, câu nhắc phải nằm trên nó.
  const hintBottom = Math.max(34, height - size.h + (phone ? 80 : 16));
  const lure = lureOf(shot);

  const float = phone ? CORACLE.phone : CORACLE.desktop;
  const fixed: Box[] = [
    { x: float.left - 14, y: -60, w: float.width + 28, h: 106 },
    { x: boat! - 190 * scale, y: -60, w: 380 * scale, h: 72 },
    { x: lure.x - 24, y: -20, w: 48, h: lure.y + 50 },
  ];
  // Quanh chữ thì chừa rộng hơn, để không con mực nào đè lên.
  if (gaugeLabel) fixed.push({ x: size.w - 65 - gaugeLabel, y: ABOVE - 26, w: gaugeLabel + 14, h: 52 });
  if (hint) fixed.push({ x: phone ? 6 : 50, y: height - sea - hintBottom - 40, w: hint + 28, h: 48 });
  if (newer) fixed.push({ x: lure.x - 104, y: lure.y - 52, w: 208, h: 164 });

  const [from, to] = [phone ? 10 : 40, size.w - (phone ? 74 : 150)];
  const random = randomFrom(phone ? 91 : 4242);
  const boxes = new Map<string, Box>();
  const seat = ({ id, width, depth }: Sinking) => {
    const others = [...fixed, ...[...boxes].flatMap(([other, box]) => (other === id ? [] : box))];
    let best = boxes.get(id) ?? { x: 0, y: 0, w: width, h: ROW };
    let most = boxes.has(id) ? roomAround(best, others) : -Infinity;
    for (let i = 0; i < TRIES; i++) {
      const x = from + random() * Math.max(1, to - from - width);
      const y = Math.max(ROW, depthOf(column, depth) + (random() - 0.5) * 34) - ROW / 2;
      const box = { x, y, w: width, h: ROW };
      const room = roomAround(box, others);
      if (room > most) [best, most] = [box, room];
    }
    if (most > 0) boxes.set(id, best);
  };
  // Màn rộng thì xếp từ dài trước cho dễ lọt; điện thoại chật nên nhường chỗ cho từ quên nhiều.
  const order = words.toSorted((a, b) => (phone ? b.depth - a.depth : b.width - a.width));
  // Lượt đầu ai tới trước ngồi trước nên mấy từ sau phải chen. Các lượt sau dời dần sang chỗ thoáng hơn.
  for (let round = 0; round < ROUNDS; round++) order.forEach(seat);
  const spots = new Map([...boxes].map(([id, { x, y }]) => [id, { x: x + ROW / 2, y: y + ROW / 2 }]));
  return { height, spots, lure, hintBottom };
}

const roomAround = (box: Box, others: readonly Box[]): number => others.reduce((least, other) => Math.min(least, roomBetween(other, box)), 90);

/** Khoảng trống giữa hai khung; âm là đè lên nhau, càng âm càng đè nhiều. */
function roomBetween(a: Box, b: Box): number {
  const dx = Math.max(a.x - b.x - b.w, b.x - a.x - a.w);
  const dy = Math.max(a.y - b.y - b.h, b.y - a.y - a.h);
  return dx < 0 && dy < 0 ? Math.max(dx, dy) - 40 : Math.sqrt(0.49 * Math.max(0, dx) ** 2 + Math.max(0, dy) ** 2);
}

/** Đàn từ mới quây nửa vòng dưới que sáng. */
export function aroundLure(lure: Spot, i: number, count: number): Spot {
  const angle = Math.PI * (0.08 + (i / Math.max(1, count - 1)) * 0.94);
  return { x: lure.x + Math.cos(angle) * (66 + (i % 2) * 22), y: lure.y + 6 + Math.sin(angle) * (44 + (i % 2) * 20) };
}
