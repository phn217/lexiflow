/** Bong bóng khí và giọt nước bắn. */
import type { Surface } from './scene.ts';

interface Bubble {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  splash: boolean;
  age: number;
}

export class Bubbles {
  #all: Bubble[] = [];

  puff(x: number, y: number, count: number, splash = false): void {
    for (let i = 0; i < count; i++) {
      const [vx, vy] = splash ? [190, -120 - Math.random() * 190] : [34, -40 - Math.random() * 60];
      this.#all.push({ x: x + (Math.random() - 0.5) * 34, y, r: 1.5 + Math.random() * 4.5, vx: (Math.random() - 0.5) * vx, vy, splash, age: 0 });
    }
  }

  /** Lâu lâu một bong bóng tự nổi lên từ đáy. */
  drift(dt: number, width: number, height: number): void {
    if (Math.random() < dt * 1.3) this.#all.push({ x: Math.random() * width, y: height + 10, r: 1 + Math.random() * 3.6, vx: 0, vy: -34 - Math.random() * 30, splash: false, age: 0 });
  }

  draw(c: CanvasRenderingContext2D, dt: number, height: number, surface: Surface): void {
    // Biển đứng yên thì bong bóng chẳng nổi lên được, để lại chỉ thành vệt lơ lửng.
    if (!dt) this.#all = [];
    this.#all = this.#all.filter((b) => b.age < 16 && b.y < height + 40 && (b.splash ? b.y < surface(b.x) + 14 || b.vy < 0 : b.y > surface(b.x) + 3));
    c.lineWidth = 1.1;
    for (const b of this.#all) {
      b.age += dt;
      if (b.splash) b.vy += 620 * dt;
      b.x += (b.vx + (b.splash ? 0 : Math.sin(b.age * 4 + b.r) * 9)) * dt;
      b.y += b.vy * dt;
      c.beginPath();
      c.arc(b.x, b.y, b.splash ? b.r * 0.6 : b.r, 0, 7);
      if (b.splash) {
        c.fillStyle = 'rgba(240,255,250,.8)';
        c.fill();
        continue;
      }
      c.strokeStyle = 'rgba(225,255,246,.5)';
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,.55)';
      c.beginPath();
      c.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.24, 0, 7);
      c.fill();
    }
  }
}
