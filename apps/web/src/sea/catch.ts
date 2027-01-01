/** Con mực đang ôn: từ đáy bơi lên bám dây câu, chấm xong thì chìm xuống, lên thuyền hoặc phóng khỏi mặt nước. */
import { drawSquid, type Skin, type Squid } from '@lexiflow/design/squid.ts';
import type { Bubbles } from './bubbles.ts';
import type { Frame } from './scene.ts';
import { clamp } from './waves.ts';

type Context = CanvasRenderingContext2D;
type Look = [number, number];
type Grade = 1 | 2 | 3 | 4;

interface Hero {
  skin: Skin;
  seed: number;
  size: number;
  x: number;
  y: number;
  flash: number;
  jet: number;
  look: Look;
}
interface Leaver extends Squid {
  grade: Grade;
  age: number;
  fromX: number;
  fromY: number;
  /** Bơi xa dần nên nhỏ lại bấy nhiêu phần. */
  far: number;
  splashed: boolean;
}

export interface CatchView extends Frame {
  lamp: number;
  scroll: number;
  boatX: number;
  pointer: { on: boolean; x: number; y: number };
}

const ease = (t: number) => 1 - (1 - t) ** 3;

export class Catch {
  /** Chỗ con mực đang ôn đậu lại, do trang Ôn đo từ khung chừa sẵn. */
  spot: { x: number; y: number; size: number } | null = null;
  /** 0..1, đốm sắc tố nở ra: hồi hộp lúc sắp lộ đáp án. */
  mood = 0;
  /** Nhìn về hướng này thay vì nhìn theo chuột. */
  gaze: Look | null = null;
  #hero: Hero | null = null;
  #leaving: Leaver[] = [];
  readonly #bubbles: Bubbles;

  constructor(bubbles: Bubbles) {
    this.#bubbles = bubbles;
  }

  /** Nơi dây câu buộc vào, null khi dây đang trống. */
  get hook(): [number, number] | null {
    return this.#hero && [this.#hero.x, this.#hero.y - this.#hero.size * 0.5];
  }

  /** Chỗ mực phun ra. */
  get mouth(): [number, number] | null {
    return this.#hero && [this.#hero.x + this.#hero.size * 0.12, this.#hero.y + this.#hero.size * 0.24];
  }

  bring(skin: Skin, seed: number, { w, h }: { w: number; h: number }): void {
    this.mood = 0;
    this.gaze = null;
    this.#hero = { skin, seed, size: this.spot?.size ?? 160, x: this.spot?.x ?? w / 2, y: h + 150, flash: 0.4, jet: 1, look: [0, 0] };
  }

  /** 1 chìm xuống, 2 và 3 bơi lên thuyền, 4 phóng vọt khỏi mặt nước. */
  release(grade: Grade): void {
    const hero = this.#hero;
    if (!hero) return;
    this.#hero = null;
    this.#leaving.push({ ...hero, skin: grade > 2 ? 'mastered' : grade === 2 ? 'learning' : hero.skin, grade, age: 0, fromX: hero.x, fromY: hero.y, far: 0.5, splashed: false });
    this.#bubbles.puff(hero.x, hero.y + hero.size * 0.3, 8);
  }

  /** Bỏ con mực đi mà không diễn gì, khi rời trang. */
  drop(): void {
    this.#hero = null;
    this.spot = null;
  }

  /** Một con mực phóng khỏi mặt nước cho vui, lúc ôn xong. */
  leap({ w }: { w: number }, surface: Frame['surface']): void {
    const x = w * (0.06 + Math.random() * 0.8);
    const y = surface(x) + 150;
    this.#leaving.push({ skin: Math.random() < 0.7 ? 'mastered' : 'learning', seed: Math.ceil(Math.random() * 90), size: 60 + Math.random() * 34, x, y, fromX: x, fromY: y, flash: 1, look: [0, 0], grade: 4, age: 0, far: 0.1, splashed: false });
  }

  /** Con mực đang ôn bơi về chỗ đậu. Phải xong trước khi vẽ dây câu thì đầu dây mới đúng chỗ của nó. */
  swim({ time, dt, scroll, pointer }: CatchView): void {
    const { spot } = this;
    const hero = this.#hero;
    if (!hero || !spot) return;
    const k = dt ? 1 - Math.exp(-dt * 5) : 1;
    const before = hero.y;
    hero.x += (spot.x + Math.sin(time * 0.6) * 5 - hero.x) * k;
    hero.y += (spot.y - scroll + Math.sin(time * 0.95) * 7 - hero.y) * k;
    hero.size += (spot.size - hero.size) * k;
    const speed = dt ? Math.abs(hero.y - before) / dt : 0;
    hero.jet += (clamp(speed / 420, 0, 1) - hero.jet) * k;
    hero.flash += (this.mood - hero.flash) * k;
    const want: Look = this.gaze ?? (pointer.on ? [clamp((pointer.x - hero.x) / 260, -1, 1), clamp((pointer.y - hero.y) / 220, -1, 1)] : [0.7, 0.1]);
    hero.look = [hero.look[0] + (want[0] - hero.look[0]) * k, hero.look[1] + (want[1] - hero.look[1]) * k];
    if (hero.jet > 0.5 && Math.random() < 0.3) this.#bubbles.puff(hero.x, hero.y + hero.size * 0.5, 1);
  }

  draw(c: Context, view: CatchView): void {
    const { time, lamp } = view;
    if (this.#hero) drawSquid(c, { ...this.#hero, angle: Math.sin(time * 0.7) * 0.05, time, glow: 0.35 + 0.35 * lamp });
    this.#leaving = this.#leaving.filter((a) => a.age < 1.5);
    for (const a of this.#leaving) {
      a.age += view.dt || 2;
      if (a.grade === 1) this.#sink(c, view, a);
      else this.#rise(c, view, a);
    }
  }

  #sink(c: Context, { time }: Frame, a: Leaver): void {
    const t = a.age;
    a.y = a.fromY + t * t * 260 + t * 40;
    a.x = a.fromX + Math.sin(t * 3) * 18;
    drawSquid(c, { ...a, angle: Math.sin(t * 2.4) * 0.3, jet: 0, time, skin: 'fading', alpha: clamp(1.4 - t, 0, 1), look: [0, 1] });
  }

  #rise(c: Context, { time, surface, w, boatX, scale }: CatchView, a: Leaver): void {
    const t = a.age;
    const top = surface(a.x);
    const u = ease(clamp(t / 0.95, 0, 1));
    let angle = 0.14;
    if (a.grade === 4) {
      const leap = Math.sin(clamp((t - 0.5) / 0.9, 0, 1) * Math.PI) * 120;
      a.x = a.fromX + (w > 760 ? 260 : 120) * u;
      a.y = a.fromY + (top - a.fromY) * u - leap;
      angle = 0.28 + clamp((t - 0.7) * 2.2, 0, 2.4);
    } else {
      a.x = a.fromX + (boatX - 30 * scale - a.fromX) * u * u;
      a.y = a.fromY + (top - 40 * scale - a.fromY) * u;
    }
    if (!a.splashed && a.y < top + 12) {
      a.splashed = true;
      this.#bubbles.puff(a.x, top + 6, 14, true);
    }
    drawSquid(c, { ...a, angle, jet: 1, flash: 1, size: a.size * (1 - a.far * u), time, alpha: clamp(a.grade === 4 ? 3 - t * 2.1 : 2.2 - t * 2, 0, 1), look: [0, -1] });
  }
}
