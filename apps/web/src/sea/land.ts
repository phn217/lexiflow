/** Những đảo đá vôi ngoài khơi. */
import { randomFrom } from './waves.ts';

export const LAND = { width: 2048, height: 256 };

type Island = [place: number, width: number, height: number, peaks: number];
type Point = [number, number];

/** Ba lớp, xa trước gần sau. Chỗ đứng đặt tay để chừa trời cho tiêu đề và cho con thuyền. */
const LAYERS: Island[][] = [
  [[0.03, 150, 0.14, 4], [0.15, 110, 0.1, 3], [0.26, 90, 0.12, 3], [0.345, 170, 0.46, 6], [0.5, 190, 0.3, 6], [0.63, 120, 0.2, 4], [0.735, 200, 0.6, 6], [0.9, 150, 0.34, 4]],
  [[0.14, 70, 0.1, 2], [0.3, 60, 0.12, 2], [0.455, 130, 0.62, 4], [0.62, 60, 0.14, 2], [0.83, 170, 0.86, 5], [0.94, 90, 0.4, 3]],
  [[0.0, 160, 0.7, 4], [0.36, 34, 0.1, 1], [0.6, 60, 0.36, 2], [0.955, 170, 1.0, 5]],
];

/** Mỗi lớp núi nằm trong một kênh màu; độ sáng là mặt đón nắng hay khuất nắng. */
export function drawLand(): ImageData {
  const out = new ImageData(LAND.width, LAND.height);
  LAYERS.forEach((islands, layer) => {
    const c = Object.assign(document.createElement('canvas'), LAND).getContext('2d', { willReadFrequently: true })!;
    islands.forEach(([place, width, height, peaks], n) => {
      for (const shift of [-LAND.width, 0, LAND.width]) drawIsland(c, place * LAND.width + shift, width, height * LAND.height, peaks, randomFrom(layer * 97 + n * 31 + 11));
    });
    const { data } = c.getImageData(0, 0, LAND.width, LAND.height);
    for (let i = 0; i < data.length; i += 4) out.data[i + layer] = data[i]!;
  });
  for (let i = 3; i < out.data.length; i += 4) out.data[i] = 255;
  return out;
}

/** Vài ngọn dựng đứng chụm chân vào nhau, mỗi ngọn có mặt sáng và mặt tối chia bởi một sống núi gãy khúc. */
function drawIsland(c: CanvasRenderingContext2D, at: number, width: number, height: number, peaks: number, random: () => number): void {
  const grey = (v: number) => `rgb(${v},${v},${v})`;
  const trace = (points: Point[]) => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  };
  const list = Array.from({ length: peaks }, (_, i) => {
    const u = peaks > 1 ? (i / (peaks - 1)) * 2 - 1 : 0;
    const h = height * (1 - Math.abs(u) ** 1.4 * 0.6) * (0.62 + random() * 0.5);
    return { x: at + u * width * 0.42 + (random() - 0.5) * width * 0.1, h, right: 13 + h * (0.15 + random() * 0.12), left: 13 + h * (0.15 + random() * 0.12), k: 2.3 + random() * 2 };
  }).sort((m, n) => n.h - m.h);

  for (const peak of list) {
    // Đường viền: đỉnh tròn, sườn dốc, chân loe; gợn theo tán cây.
    const edge: Point[] = [];
    let bump = 0;
    for (let u = -1.75; u <= 1.751; u += 0.03) {
      const size = u < 0 ? peak.left : peak.right;
      bump = bump * 0.72 + (random() - 0.5) * Math.min(7, peak.h * 0.07);
      const y = peak.h * Math.exp(-(Math.abs(u) ** peak.k));
      edge.push([peak.x + u * size, LAND.height - Math.max(0, y + bump * Math.min(1, y / 22))]);
    }
    const summit = edge.reduce((best, p, i) => (p[1] < edge[best]![1] ? i : best), 0);
    const [first, last] = [edge[0]!, edge.at(-1)!];
    trace([[first[0], LAND.height], ...edge, [last[0], LAND.height]]);
    c.fillStyle = grey(146);
    c.fill();

    // Sống núi đi từ đỉnh xuống chân, phần bên phải là mặt đón nắng.
    const ridge: Point[] = [];
    let x = edge[summit]![0];
    for (let y = edge[summit]![1]; y < LAND.height; y += 5 + random() * 9) {
      ridge.push([x, y]);
      x += (random() - 0.44) * 12;
    }
    ridge.push([x, LAND.height]);
    trace([...edge.slice(summit), [last[0], LAND.height], ...ridge.reverse()]);
    c.fillStyle = grey(222);
    c.fill();

    // Vách đá trơ và rãnh cây, toàn nét dọc.
    c.save();
    trace(edge);
    c.clip();
    for (let i = 0; i < 7 + peak.h / 9; i++) {
      const u = (random() - 0.5) * 1.7;
      const px = peak.x + u * (u < 0 ? peak.left : peak.right);
      const roof = LAND.height - peak.h * Math.exp(-(Math.abs(u) ** peak.k));
      const py = roof + 8 + random() * (LAND.height - roof) * 0.7;
      const [bright, dim] = px > peak.x ? [250, 186] : [176, 132];
      c.strokeStyle = grey(random() < 0.4 ? bright : dim);
      c.lineWidth = 1.2 + random() * 2.4;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px + (random() - 0.5) * 6, py + 7 + random() * peak.h * 0.2);
      c.stroke();
    }
    c.restore();
  }
}
