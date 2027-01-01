/** Cả vùng biển sau lưng app: máy quay, thuyền, mực, cá, bong bóng. */
import type { Squid } from '@lexiflow/design/squid.ts';
import { Boat, BOAT } from './boat.ts';
import { Bubbles } from './bubbles.ts';
import { Catch, type CatchView } from './catch.ts';
import { type Day, dayAt } from './day.ts';
import { drawFish, swimWhale } from './fish.ts';
import { Ink } from './ink.ts';
import { Pace } from './pace.ts';
import { type Shot, SHOTS, type ShotName } from './shots.ts';
import { Shoal } from './shoal.ts';
import { type Backdrop, PlainWater, type View, Water } from './water.ts';
import { clamp, waveAt } from './waves.ts';

/** Mặt nước tại hoành độ x, tính theo màn hình. */
export type Surface = (x: number) => number;

/** Những gì mọi vật trong cảnh cần biết để vẽ một khung hình. */
export interface Frame {
  w: number;
  h: number;
  ratio: number;
  time: number;
  /** Số giây từ khung trước; 0 khi cảnh đứng yên. */
  dt: number;
  sea: number;
  scale: number;
  surface: Surface;
}

/** Con mực mang một từ, đậu cố định ở độ sâu của từ đó. */
export interface Actor extends Squid {
  angle: number;
  alpha: number;
  flash: number;
  look: [number, number];
  /** Chỗ đậu: x theo màn hình, y tính từ mặt nước. Đổi chỗ thì nó tự bơi sang. */
  home: { x: number; y: number };
  at: { x: number; y: number };
  show: boolean;
  /** Đợi bấy nhiêu giây mới bơi lên. */
  delay: number;
  seen: number;
  focus: boolean;
  /** Chỗ đặt nhãn chữ, chuột còn cách bao xa và mức được rọi đèn 0..1. */
  labelX: number;
  labelY: number;
  reach: number;
  near: number;
}
export const newActor = (actor: Pick<Actor, 'skin' | 'size' | 'seed' | 'delay'>): Actor => ({
  ...actor, x: 0, y: 0, angle: 0, alpha: 0, flash: 0, look: [0, 0], home: { x: 0, y: 0 }, at: { x: 0, y: 0 }, show: true, seen: -actor.delay, focus: false, labelX: 0, labelY: 0, reach: 1e4, near: 0,
});

const FULL_SPEED = 0;
/** Nền biển mờ tới mức này là thôi, mờ hơn thì nhìn ra từng ô vuông. */
const SOFTEST = 0.65;
const ease = (t: number) => 1 - (1 - t) ** 3;
const newCanvas = (name: string) => Object.assign(document.createElement('canvas'), { className: `sea sea-${name}`, ariaHidden: 'true' });
const calmer = matchMedia('(prefers-reduced-motion: reduce)');

export class Scene {
  readonly boat = new Boat();
  readonly bubbles = new Bubbles();
  readonly catch = new Catch(this.bubbles);
  readonly pointer = { x: -999, y: -999, toX: -999, toY: -999, power: 0, on: false };
  actors: Actor[] = [];
  w = 1;
  h = 1;
  ratio = 1;
  time = 20;
  day: Day = dayAt(17.75);
  view!: View;

  #shot: ShotName = 'today';
  #camera = { sea: 0, boat: 0, scale: 1, deep: 560 };
  /** Vừa đổi trang: giữ mặt nước đúng chỗ đang thấy rồi mới trôi đi. */
  #from: number | null = null;
  #allowed = true;
  #request = 0;
  /** Có gì mới cần vẽ. Biển đứng yên thì chỉ vẽ khi có. */
  #due = false;
  #last = 0;
  /** Vừa vẽ xong một khung, nhịp kế tới sẽ biết nó mất bao lâu. */
  #timing = false;
  /** Vẽ xong thì trang tự nhắn cho mình một tin, tin tới lúc nào là trang rảnh tay lúc ấy. */
  readonly #bell = new MessageChannel();
  #free = 0;
  #touched = 0;
  readonly #pace = new Pace();
  #quality = 1;
  #speed = { sum: 0, count: 0, before: 0, done: false };
  #pageHeight = 0;
  #water!: Backdrop;
  /** Card đồ hoạ đã bỏ cuộc mấy lần. */
  #lost = 0;
  #ink: Ink | null | undefined;
  readonly #canvas: { water: HTMLCanvasElement; life: HTMLCanvasElement; ink: HTMLCanvasElement };
  readonly #life: CanvasRenderingContext2D;
  readonly #shoal = new Shoal();
  readonly #frames = new Set<(dt: number) => void>();
  readonly #resized = new Set<() => void>();

  constructor(body: HTMLElement) {
    this.#canvas = { water: newCanvas('water'), life: newCanvas('life'), ink: newCanvas('ink') };
    body.prepend(this.#canvas.water, this.#canvas.life);
    body.append(this.#canvas.ink);
    this.#fillWater();
    // Mất card đồ hoạ thì canvas thành một tấm trắng đục, mà lớp mực lại phủ trên cùng: phải cất đi ngay.
    this.#canvas.ink.addEventListener('webglcontextlost', () => {
      this.#canvas.ink.hidden = true;
      this.#ink = null;
    });
    this.#life = this.#canvas.life.getContext('2d')!;

    this.#resize();
    window.addEventListener('resize', () => this.#resize());
    new ResizeObserver(() => {
      this.#pageHeight = document.documentElement.scrollHeight;
      this.wake();
    }).observe(body);
    window.addEventListener('scroll', () => this.#touch(), { passive: true });
    window.addEventListener('keydown', () => this.#touch());
    window.addEventListener('pointerdown', () => this.#touch());
    window.addEventListener('pointermove', (e) => {
      this.#touch();
      if (e.pointerType === 'touch') return;
      const p = this.pointer;
      Object.assign(p, { toX: e.clientX, toY: e.clientY, on: true });
      if (p.x < -900) Object.assign(p, { x: e.clientX, y: e.clientY });
    });
    document.documentElement.addEventListener('pointerleave', () => {
      this.pointer.on = false;
      this.wake();
    });
    document.addEventListener('visibilitychange', () => this.wake());
    this.#bell.port1.onmessage = ({ data }) => {
      if (data === this.#last) this.#free = performance.now();
    };
    calmer.addEventListener('change', () => {
      this.#tellPage();
      this.wake();
    });
  }

  /** Nền biển vẽ bằng card đồ hoạ. Máy không có, hoặc card vừa bị ngắt, thì vẽ bằng canvas thường rồi lát sau thử lại. */
  #fillWater(plain = false): void {
    const fresh = () => {
      const canvas = newCanvas('water');
      this.#canvas.water.replaceWith(canvas);
      return (this.#canvas.water = canvas);
    };
    try {
      if (plain) throw new Error('Card đồ hoạ vừa bị ngắt');
      const canvas = fresh();
      this.#water = new Water(canvas);
      canvas.addEventListener('webglcontextlost', () => {
        this.#fillWater(true);
        if (++this.#lost < 3) setTimeout(() => this.#fillWater(), 3000);
      });
    } catch {
      this.#water = new PlainWater(fresh());
    }
    if (this.w > 1) this.#sharpen(this.#quality);
    this.wake();
  }

  // ── Điều khiển ────────────────────────────────────────────────────────

  get shot(): Shot {
    return SHOTS[this.#shot](this);
  }

  /** Cảnh có được chuyển động không: theo cài đặt của máy, công tắc trong app, và máy có vẽ kịp không. */
  get moving(): boolean {
    return this.#allowed && !calmer.matches && !this.#pace.slow;
  }

  allowMotion(on: boolean): void {
    this.#allowed = on;
    this.#tellPage();
    this.wake();
  }

  /** Đưa máy quay sang trang khác. */
  go(shot: ShotName): void {
    if (shot === this.#shot && this.view) return;
    this.#shot = shot;
    this.#from = this.moving && this.view ? this.view.sea : null;
    if (this.#from === null) this.#camera = this.target;
    this.#tellPage();
    this.wake();
  }

  /** Trang xếp chữ theo mặt nước nên cần biết mặt nước nằm ở đâu. Biển đứng yên thì vật nổi trong trang cũng đứng yên. */
  #tellPage(): void {
    const root = document.documentElement;
    root.style.setProperty('--sea', `${Math.round(this.shot.sea)}px`);
    root.dataset.shot = this.#shot;
    root.toggleAttribute('data-still', !this.moving);
    // Biển đứng yên thì mực không tan được nữa, để lại sẽ che mất chữ.
    if (!this.moving) this.#ink?.wipe();
  }

  setHour(hour: number): void {
    this.day = dayAt(hour);
    this.wake();
  }

  /** Chỗ máy quay sẽ dừng ở trang hiện tại. */
  get target(): { sea: number; boat: number; scale: number; deep: number } {
    const { sea, boat, scale, deep } = this.shot;
    return { sea, scale, boat: boat ?? this.w * 0.5, deep: deep ?? Math.max(560, this.h * 0.96) };
  }

  /** Mặt nước còn cách chỗ dừng bao xa, để vật nổi trong trang trôi theo. */
  get drift(): number {
    return this.#camera.sea - this.shot.sea;
  }

  get scroll(): number {
    return this.shot.follow * scrollY;
  }

  readonly surface: Surface = (x) => this.view.sea + waveAt(x, this.time);

  /** Mực loang phủ lên giao diện; null khi máy không chạy nổi hoặc cảnh đang đứng yên. */
  get ink(): Ink | null {
    if (!this.moving) return null;
    if (this.#ink === undefined) {
      try {
        this.#ink = new Ink(this.#canvas.ink);
        this.#ink.resize(this.w, this.h);
      } catch {
        this.#ink = null;
      }
    }
    return this.#ink;
  }

  onFrame(run: (dt: number) => void): () => void {
    this.#frames.add(run);
    this.wake();
    return () => void this.#frames.delete(run);
  }

  onResize(run: () => void): () => void {
    this.#resized.add(run);
    return () => void this.#resized.delete(run);
  }

  // ── Vòng lặp ──────────────────────────────────────────────────────────

  /** Có gì vừa đổi. Cảnh đang chuyển động thì tự vẽ tiếp, đang đứng yên thì vẽ lại đúng một khung. */
  wake(): void {
    this.#due = true;
    this.#ask();
  }

  #ask(): void {
    if (!this.#request && !document.hidden) this.#request = requestAnimationFrame(this.#tick);
  }

  #touch(): void {
    this.#touched = performance.now();
    this.wake();
  }

  /** Mấy mili giây vẽ một khung. Lâu không ai đụng vào thì vẽ thưa đi cho đỡ tốn pin, phải vẽ bằng CPU thì chừa sức cho trang. */
  #gap(now: number): number {
    if (this.#pace.slow) return 250;
    if (!this.moving) return FULL_SPEED;
    const idle = now - this.#touched;
    if (this.shot.calm) return idle > 4000 ? 66 : 33;
    return idle > 30_000 || this.#water instanceof PlainWater ? 33 : FULL_SPEED;
  }

  readonly #tick = (now: number): void => {
    this.#request = 0;
    const since = now - this.#last;
    if (this.#timing) this.#judge(since);
    this.#timing = false;
    const { moving } = this;
    if (document.hidden || !(moving || this.#due)) return;
    this.#ask();
    const gap = this.#gap(now);
    if (since < gap - 4) return;
    const dt = moving ? Math.min(gap ? 0.07 : 0.05, Math.max(0.001, since / 1000)) : 0;
    this.#last = now;
    this.#due = false;
    this.#timing = true;
    this.#free = Infinity;
    if (moving && gap === FULL_SPEED) this.#watchSpeed(dt);
    this.#draw(dt);
    this.#bell.port2.postMessage(now);
  };

  /** Khung vừa rồi mất `gap` mili giây. Vẽ không kịp thì giảm độ nét của nước, vẫn không kịp thì cho biển đứng yên để trang còn bấm được. */
  #judge(gap: number): void {
    if (!this.#pace.add(gap, Math.min(gap, this.#free - this.#last))) return;
    if (this.#pace.slow && this.#quality > SOFTEST && this.#water instanceof Water) {
      this.#pace.reset();
      this.#speed.done = true;
      return this.#sharpen(SOFTEST);
    }
    this.#tellPage();
    this.wake();
  }

  /** Máy yếu thì giảm độ nét của nền biển, chữ vẫn nét nguyên. Giảm mà không nhanh hơn thì trả lại như cũ và thôi. */
  #watchSpeed(dt: number): void {
    const speed = this.#speed;
    if (speed.done || dt >= 0.05) return;
    speed.sum += dt;
    if (++speed.count < 90) return;
    const average = speed.sum / speed.count;
    Object.assign(speed, { sum: 0, count: 0 });
    if (speed.before && average > speed.before * 0.88) {
      this.#sharpen(1);
      speed.done = true;
    } else if (average > 0.021 && this.#quality > SOFTEST) {
      speed.before = average;
      this.#sharpen(Math.max(SOFTEST, this.#quality - 0.18));
    } else speed.before = 0;
  }

  #sharpen(quality: number): void {
    this.#quality = quality;
    this.#water.resize(this.w, this.h, Math.min(1.25, this.ratio) * quality);
  }

  #resize(): void {
    // Đo khung canvas chứ không đo cửa sổ: trên điện thoại, thanh địa chỉ ẩn hiện làm cửa sổ đổi cỡ liên tục.
    const { clientWidth: w, clientHeight: h } = this.#canvas.life;
    const ratio = Math.min(2, devicePixelRatio || 1);
    if (w === this.w && h === this.h && ratio === this.ratio) return;
    Object.assign(this, { w: w || innerWidth, h: h || innerHeight, ratio });
    this.#sharpen(this.#quality);
    this.#life.canvas.width = Math.round(this.w * ratio);
    this.#life.canvas.height = Math.round(this.h * ratio);
    this.#ink?.resize(this.w, this.h);
    this.#camera = this.target;
    this.#pageHeight = document.documentElement.scrollHeight;
    this.#tellPage();
    for (const run of this.#resized) run();
    this.wake();
  }

  // ── Vẽ ────────────────────────────────────────────────────────────────

  #draw(dt: number): void {
    this.time += dt;
    const { shot, w, h, day, pointer } = this;
    if (this.#from !== null) {
      this.#camera.sea = this.#from + this.scroll;
      this.#from = null;
    }
    this.#follow(shot, dt);
    this.view = this.#look(shot);
    this.#water.draw(this.view, day);

    const c = this.#life;
    const { sea } = this.view;
    const frame: Frame = { w, h, ratio: this.ratio, time: this.time, dt, sea, scale: this.#camera.scale, surface: this.surface };
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    if (this.#shot === 'today') swimWhale(c, frame, day);
    drawFish(c, frame, day);
    if (sea > -260) this.boat.draw(c, frame, day, this.#camera.boat);
    const view: CatchView = { ...frame, lamp: day.lamp, scroll: this.scroll, boatX: this.#camera.boat, pointer };
    this.catch.swim(view);
    if (shot.line && sea > -220) this.#drawLine(c);
    for (const actor of this.actors) this.#move(actor, dt);
    this.#shoal.draw(c, this.actors, this.time, this.ratio, !dt);
    this.catch.draw(c, view);
    if (dt && !shot.calm) this.bubbles.drift(dt, w, h);
    this.bubbles.draw(c, dt, h, this.surface);

    for (const run of this.#frames) run(dt);
    if (dt) this.#ink?.step(dt);
  }

  #follow(shot: Shot, dt: number): void {
    const target = this.target;
    const p = this.pointer;
    const cam = this.#camera;
    const k = dt ? 1 - Math.exp(-dt * 4.2) : 1;
    const { spot } = this.catch;
    if (shot.boat === null && spot) target.boat = spot.x + (BOAT.width / 2 - BOAT.rod[0]) * cam.scale;
    for (const key of ['sea', 'scale', 'deep', 'boat'] as const) cam[key] += (target[key] - cam[key]) * k;
    const quick = dt ? 1 - Math.exp(-dt * 11) : 1;
    p.x += (p.toX - p.x) * quick;
    p.y += (p.toY - p.y) * quick;
    p.power += (Number(p.on && !shot.calm && p.y > cam.sea - this.scroll) - p.power) * quick;
  }

  #look(shot: Shot): View {
    const { w, h, day, pointer: p } = this;
    const cam = this.#camera;
    const narrow = w < 760;
    const sea = cam.sea - this.scroll;
    const band = clamp(h * 0.058, 30, 54);
    const horizon = sea - band;
    const room = Math.max(160, cam.sea - band);
    const arc = clamp(day.sun, 0, 1.08);
    const disc = narrow ? 15 : 21;
    // Trang chừa ít trời thì trăng thấp xuống cho lọt khung, khỏi bị mép trên cắt mất.
    const moon = Math.max(disc + 8, cam.sea - band - room * (0.2 + 0.36 * day.moon)) - this.scroll;
    return {
      time: this.time, sea, band, deep: cam.deep, skyHeight: Math.max(230, cam.sea * 0.98),
      floor: shot.floor ? this.#pageHeight - scrollY : 1e5,
      sun: [w * (0.1 + 0.46 * arc), horizon - Math.sin(Math.PI * Math.min(arc, 1)) * room * 0.72 + 8 + Math.max(0, arc - 1) * 900, narrow ? 26 : 38],
      moon: [w * (this.#shot === 'done' ? 0.17 : narrow ? 0.64 : 0.47), moon, disc],
      boat: [cam.boat, 96 * cam.scale, 34, 1], torch: [p.x, p.y, p.power], land: [narrow ? 1150 : 1900, narrow ? 92 : clamp(cam.sea * 0.45, 60, 168)],
    };
  }

  /** Dây câu: buộc con mực đang ôn, hoặc thả que sáng nhử mực. */
  #drawLine(c: CanvasRenderingContext2D): void {
    const { time, day } = this;
    const [x, y] = this.boat.rod;
    const { hook } = this.catch;
    const [ex, ey] = hook ?? [x + Math.sin(time * 0.7) * 12 - 6, this.view.sea + 128 * this.#camera.scale + Math.sin(time * 1.1) * 7];
    c.strokeStyle = 'rgba(255,244,214,.72)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + (ex - x) * 0.2 + Math.sin(time) * 5, (y + ey) / 2, ex, ey);
    c.stroke();
    if (hook || this.#shot === 'review') return;
    const glow = c.createRadialGradient(ex, ey + 7, 1, ex, ey + 7, 46);
    glow.addColorStop(0, `rgba(214,255,190,${0.5 + 0.3 * day.lamp})`);
    glow.addColorStop(0.2, `rgba(160,255,190,${0.24 + 0.16 * day.lamp})`);
    glow.addColorStop(1, 'rgba(120,255,190,0)');
    c.fillStyle = glow;
    c.fillRect(ex - 46, ey - 40, 92, 92);
    c.fillStyle = '#f4ffd9';
    c.beginPath();
    c.roundRect(ex - 2.6, ey, 5.2, 15, 2.6);
    c.fill();
  }

  #move(a: Actor, dt: number): void {
    const { time, day, pointer: p } = this;
    a.seen = dt ? clamp(a.seen + (a.show ? dt * 1.1 : -dt * 3.4), -a.delay, 1) : Number(a.show);
    const shown = ease(clamp(a.seen, 0, 1));
    const swim = dt && shown ? 1 - Math.exp(-dt * 3) : 1;
    a.at = { x: a.at.x + (a.home.x - a.at.x) * swim, y: a.at.y + (a.home.y - a.at.y) * swim };
    a.labelX = a.at.x + Math.sin(time * 0.45 + a.seed * 1.7) * 6;
    a.labelY = this.view.sea + a.at.y + Math.sin(time * 0.85 + a.seed * 2.1) * 5 + (1 - shown) * 90;
    a.alpha = a.labelY > -90 && a.labelY < this.h + 90 ? shown : 0;
    const [dx, dy] = [a.labelX - p.x, a.labelY - p.y];
    a.reach = a.focus ? 0 : Math.hypot(Math.max(0, Math.abs(dx + 40) - 50), dy);
    const near = p.power * clamp(1.25 - a.reach / 118, 0, 1);
    a.near = near + (a.focus ? 1 - near : 0);
    a.flash += (a.near - a.flash) * (dt ? 1 - Math.exp(-dt * 7) : 1);
    a.glow = a.flash * 0.7 * (0.4 + 0.6 * day.lamp);
    const away = Math.hypot(dx, dy) || 1;
    a.x = a.labelX + (dx / away) * near * 7;
    a.y = a.labelY + (dy / away) * near * 7;
    a.jet = (1 - shown) * 0.9;
    a.angle = Math.sin(time * 0.6 + a.seed) * 0.12 + (dx / away) * near * 0.16;
    const gaze = p.power > 0.1 ? [-dx / Math.max(90, away), -dy / Math.max(90, away)] : [Math.sin(time * 0.3 + a.seed) * 0.6, 0.25];
    a.look = [a.look[0] + (clamp(gaze[0]!, -1, 1) - a.look[0]) * 0.12, a.look[1] + (clamp(gaze[1]!, -1, 1) - a.look[1]) * 0.12];
  }
}
