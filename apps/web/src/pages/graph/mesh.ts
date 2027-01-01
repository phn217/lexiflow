/** Tấm lưới giăng từ mạn thuyền: dây phao nổi trên mặt nước, mắt lưới thả xuống, đung đưa theo nước và dạt ra quanh con trỏ. */
import type { Scene } from '../../sea/scene.ts';

const FLOATS = ['#f0492e', '#fff6df', '#ffc640'] as const;

export function drawMesh(c: CanvasRenderingContext2D, sea: Scene): void {
  const { w, h, time, surface, pointer, view } = sea;
  const gap = w < 760 ? 42 : 54;
  const drop = gap * 0.62;
  const rows = Math.ceil((h - view.sea) / drop);
  const point = (x: number, row: number): [number, number] => {
    const y = surface(x) + 7 + row * drop;
    const loose = Math.min(1, row / 5);
    let dx = (Math.sin(y * 0.012 + time * 0.6) * 7 + Math.sin(y * 0.031 - time * 0.9 + x * 0.01) * 3) * loose;
    let dy = Math.sin(x * 0.009 + time * 0.5) * 5 * loose;
    if (pointer.on && row) {
      const [px, py] = [x - pointer.x, y - pointer.y];
      const far = Math.hypot(px, py) || 1;
      const push = Math.exp((-far * far) / 11000) * 18;
      dx += (px / far) * push;
      dy += (py / far) * push;
    }
    return [x + dx, y + dy];
  };

  const fade = c.createLinearGradient(0, view.sea, 0, h);
  fade.addColorStop(0, 'rgba(214,240,232,.3)');
  fade.addColorStop(0.45, 'rgba(214,240,232,.13)');
  fade.addColorStop(1, 'rgba(214,240,232,0)');
  c.strokeStyle = fade;
  c.lineWidth = 1;
  c.beginPath();
  // Hai họ dây dích dắc soi gương nhau đan thành mắt lưới hình thoi.
  for (const side of [0.5, -0.5]) {
    for (let x = -gap; x <= w + gap; x += gap) {
      c.moveTo(...point(x, 0));
      for (let row = 1; row <= rows; row++) c.lineTo(...point(x + (row % 2 ? side * gap : 0), row));
    }
  }
  c.stroke();
  drawFloats(c, sea, gap * 2);
}

function drawFloats(c: CanvasRenderingContext2D, { w, surface, view }: Scene, gap: number): void {
  // Dây phao tránh thân thuyền ra.
  const [boat, length] = view.boat;
  const free = (x: number) => Math.abs(x - boat) > length * 1.94;
  c.strokeStyle = '#e9cd96';
  c.lineWidth = 2.2;
  c.beginPath();
  let drawing = false;
  for (let x = -10; x <= w + 10; x += 10) {
    if (free(x)) c[drawing ? 'lineTo' : 'moveTo'](x, surface(x) + 4);
    drawing = free(x);
  }
  c.stroke();
  for (let i = 0, x = gap * 0.35; x < w; i++, x += gap) {
    if (!free(x)) continue;
    c.save();
    c.translate(x, surface(x) + 2);
    c.rotate(Math.atan2(surface(x + 12) - surface(x - 12), 24));
    c.fillStyle = FLOATS[i % FLOATS.length]!;
    c.beginPath();
    c.ellipse(0, 0, 13, 8, 0, 0, 7);
    c.fill();
    // Nửa dưới chìm trong nước.
    c.fillStyle = 'rgba(6,82,92,.42)';
    c.beginPath();
    c.ellipse(0, 0, 13, 8, 0, 0, Math.PI);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.beginPath();
    c.ellipse(-4, -4, 4.5, 1.7, -0.3, 0, 7);
    c.fill();
    c.restore();
  }
}
