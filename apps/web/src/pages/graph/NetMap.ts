/** Lưới từ: mỗi nút lưới là một từ có con mực mang nó, dây nối là quan hệ giữa hai từ. Từ càng sắp quên thì treo càng sâu. */
import type { EdgeKind, GraphEdge } from '@lexiflow/core';
import { drawSquid, type Skin } from '@lexiflow/design/squid.ts';
import { type Force, forceLink, forceManyBody, forceSimulation, forceX, forceY, type Simulation, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force';
import { sea } from '../../sea/index.ts';
import { clamp } from '../../sea/waves.ts';
import { squidSprite } from '../../ui/Squid.tsx';
import { drawMesh } from './mesh.ts';

export interface MapWord {
  id: string;
  term: string;
  skin: Skin;
  seed: number;
  /** 0 sát mặt nước, 1 sát đáy. */
  depth: number;
}

interface Node extends MapWord, SimulationNodeDatum {
  x: number;
  y: number;
  /** Cỡ chữ khi chưa phóng, bề ngang của chữ ở cỡ ấy. */
  size: number;
  width: number;
  links: number;
  /** Chỗ đang thấy trên màn hình đuổi theo chỗ đã xếp, mỗi nút một tốc độ. */
  at: { x: number; y: number };
  speed: number;
  shown: number;
  /** 0..1, mờ đi khi đang xem một từ khác không dính gì tới nó. */
  dim: number;
  /** Khung hình này có đủ chỗ ghi chữ không. */
  labelled: boolean;
}
type Cord = SimulationLinkDatum<Node> & Pick<GraphEdge, 'kind' | 'weight'> & { source: Node; target: Node; dim: number };

export interface CordStyle {
  color: string;
  width: number;
  dash: number[];
}
/** Ba quan hệ đáng chú ý có màu và kiểu nét riêng, đã kiểm bằng công cụ là người mù màu vẫn phân biệt được trên nền nước. Hai quan hệ yếu chỉ là nét mảnh nhạt. */
const FAMILY: CordStyle = { color: '#36b789', width: 2.6, dash: [] };
export const CORDS: Record<EdgeKind, CordStyle> = {
  confused: { color: '#f3572a', width: 3.4, dash: [] },
  family: FAMILY,
  contains: FAMILY,
  synonym: { color: '#59a3eb', width: 2.6, dash: [9, 6] },
  source: { color: 'rgb(210 240 232 / 0.5)', width: 1.4, dash: [2, 6] },
  topic: { color: 'rgb(210 240 232 / 0.22)', width: 1, dash: [] },
};

const FONT = '"Literata Variable", Georgia, serif';
/** Chữ trên màn hình không bao giờ nhỏ hơn cỡ này: hết chỗ thì thôi ghi, chỉ còn con mực. */
const SMALLEST = 13.5;
/** Hai nhãn cạnh nhau hở bấy nhiêu; con mực cộng nhãn cao gấp mấy lần nửa cỡ chữ. */
const APART = 36;
const TALL = 2.1;
/** Lúc mới mở thì không thu nhỏ quá mức này, kho đông từ thì phần thừa tràn ra ngoài màn hình cho người dùng kéo tới. */
const READABLE = 0.72;
/** Nguội tới mức này thì coi như lưới đã yên. */
const STILL = 0.02;
/** Con mực cao gấp mấy lần cỡ chữ của nó. */
const SQUID = 2.5;
const PALE = '#f2fffa';
const DARK = '#07303a';

/** Phần màn hình không bị tiêu đề và khung chi tiết che. */
export interface Room {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
interface View {
  x: number;
  y: number;
  k: number;
}

export class NetMap {
  readonly #canvas: HTMLCanvasElement;
  readonly #c: CanvasRenderingContext2D;
  readonly #onSelect: (id: string | null) => void;
  readonly #stop: () => void;
  #simulation: Simulation<Node, Cord> | null = null;
  /** Xếp từ nhiều liên hệ tới ít: chỗ chật thì từ nhiều liên hệ được ghi chữ trước. */
  #nodes: Node[] = [];
  #cords: Cord[] = [];
  #room: Room = { top: 0, right: 0, bottom: 0, left: 0 };
  /** Khung nhìn đang thấy trôi dần về khung nhìn đích. */
  #view: View = { x: 0, y: 0, k: 1 };
  #goal: View = { x: 0, y: 0, k: 1 };
  /** Tự canh cho vừa màn hình, không thu nhỏ quá mức này; null là người dùng đang tự kéo, tự phóng. */
  #fitting: number | null = READABLE;
  #selected: string | null = null;
  #hover: Node | null = null;
  readonly #pointers = new Map<number, { x: number; y: number }>();
  #drag: { node: Node | null; startX: number; startY: number; moved: boolean } | null = null;

  constructor(canvas: HTMLCanvasElement, onSelect: (id: string | null) => void) {
    this.#canvas = canvas;
    this.#c = canvas.getContext('2d')!;
    this.#onSelect = onSelect;
    canvas.addEventListener('pointerdown', this.#down);
    canvas.addEventListener('pointermove', this.#move);
    canvas.addEventListener('pointerup', this.#up);
    canvas.addEventListener('pointercancel', this.#up);
    canvas.addEventListener('pointerleave', this.#leave);
    canvas.addEventListener('wheel', this.#wheel, { passive: false });
    this.#stop = sea.onFrame((dt) => this.#draw(dt));
    void document.fonts.load(`600 18px ${FONT}`).then(() => (this.#measure(), sea.wake()));
  }

  destroy(): void {
    this.#stop();
  }

  setRoom(room: Room): void {
    this.#room = room;
    sea.wake();
  }

  setData(words: readonly MapWord[], edges: readonly GraphEdge[]): void {
    const old = new Map(this.#nodes.map((n) => [n.id, n]));
    const links = new Map<string, number>();
    for (const e of edges) for (const id of [e.a, e.b]) links.set(id, (links.get(id) ?? 0) + e.weight);
    this.#nodes = words
      .map((word, i): Node => {
        const n = links.get(word.id) ?? 0;
        const kept = old.get(word.id) ?? { x: Math.cos(i * 2.4) * Math.sqrt(i) * 40, y: Math.sin(i * 2.4) * Math.sqrt(i) * 40, at: { x: NaN, y: 0 }, speed: 3 + ((i * 7) % 10) / 5, shown: 0, dim: 0 };
        return { ...kept, ...word, links: n, size: Math.min(24, 15 + Math.sqrt(n) * 3), width: 0, labelled: true };
      })
      .sort((a, b) => b.links - a.links);
    this.#measure();
    const byId = new Map(this.#nodes.map((n) => [n.id, n]));
    this.#cords = edges.flatMap((e) => {
      const [source, target] = [byId.get(e.a), byId.get(e.b)];
      return source && target ? [{ source, target, kind: e.kind, weight: e.weight, dim: 0 }] : [];
    });
    this.#arrange(this.#nodes.some((n) => !old.has(n.id)));
    this.#castFromBoat();
    sea.wake();
  }

  /** Xếp chỗ cho mọi nút rồi mới vẽ, nên lưới bung ra một lần là yên chứ không giật qua giật lại. */
  #arrange(fresh: boolean): void {
    const { top, right, bottom, left } = this.#room;
    const nodes = this.#nodes;
    // Khổ lưới theo khổ phần màn hình còn trống, vừa đủ chỗ cho mọi nhãn rồi nới thêm.
    const shape = clamp((sea.w - left - right) / Math.max(1, sea.h - top - bottom), 0.45, 2.6);
    const area = nodes.reduce((sum, n) => sum + (n.width + APART) * n.size * 2 * TALL, 0) * 1.1;
    const tall = Math.sqrt(area / shape);
    this.#simulation?.stop();
    this.#simulation = forceSimulation(nodes)
      .force('link', forceLink<Node, Cord>(this.#cords).distance((e) => 58 + (1 - e.weight) * 60 + (e.source.width + e.target.width) / 4).strength((e) => 0.04 + e.weight * 0.3))
      .force('charge', forceManyBody().strength(-220).distanceMax(500))
      .force('x', forceX(0).strength(0.05 / shape))
      .force('y', forceY<Node>((n) => (n.depth - 0.5) * tall).strength(0.45))
      .force('apart', keepApart())
      .alpha(fresh ? 1 : 0.4)
      .stop();
    this.#simulation.tick(fresh ? 300 : 160);
    // Chiều nào còn thiếu thì kéo giãn ra cho kín khổ. Giãn thì không làm nhãn nào chồng thêm lên nhãn nào.
    const [x0, x1, y0, y1] = extent(nodes);
    const wide = (x1 - x0) / (y1 - y0) / shape;
    for (const n of nodes) {
      n.x *= clamp(1 / wide, 1, 1.7);
      n.y *= clamp(wide, 1, 1.7);
    }
    this.#remember();
    if (fresh) this.#fitting = READABLE;
  }

  /** Xếp xong thì mỗi nút nhớ chỗ của mình: kéo một nút là lôi cả đám theo, buông ra lưới lại co về. */
  #remember(): void {
    const home = new Map(this.#nodes.map((n) => [n, { x: n.x, y: n.y }]));
    this.#simulation!.force('charge', null)
      .force('link', forceLink<Node, Cord>(this.#cords).distance((e) => Math.hypot(e.source.x - e.target.x, e.source.y - e.target.y)).strength(0.5))
      .force('x', forceX<Node>((n) => home.get(n)!.x).strength(0.3))
      .force('y', forceY<Node>((n) => home.get(n)!.y).strength(0.3))
      .alpha(0);
  }

  /** Nút mới thì tung ra từ mạn thuyền. */
  #castFromBoat(): void {
    if (this.#fitting !== null && this.#nodes.length) this.#goal = this.#frame(this.#nodes, this.#fitting);
    const first = this.#nodes.every((n) => Number.isNaN(n.at.x));
    if (first) this.#view = { ...this.#goal };
    const { x, y, k } = this.#view;
    const from = sea.view ? { x: (sea.view.boat[0] - x) / k, y: (sea.view.sea + 30 - y) / k } : { x: 0, y: 0 };
    for (const n of this.#nodes) if (Number.isNaN(n.at.x)) n.at = { ...from };
  }

  /** `center`: đưa từ ấy cùng những từ dính với nó vào giữa. Không thì chỉ kéo lưới khi con mực đang bị khung nào che mất. */
  select(id: string | null, center = false): void {
    this.#selected = id;
    const node = this.#nodes.find((n) => n.id === id);
    if (node) {
      this.#fitting = null;
      const near = this.#cords.flatMap(({ source, target }) => (source === node ? [target] : target === node ? [source] : []));
      const goal = center ? this.#frame([node, ...near], READABLE) : this.#goal;
      const { top, right, bottom, left } = this.#room;
      const { wide, squid } = this.#tag(node);
      const [x, y] = [goal.x + node.x * goal.k, goal.y + node.y * goal.k];
      this.#goal = {
        k: goal.k,
        x: goal.x + clamp(x, left + wide / 2, sea.w - right - wide / 2) - x,
        y: goal.y + clamp(y, top + squid + 14, sea.h - bottom - 24) - y,
      };
    }
    sea.wake();
  }

  zoomBy(factor: number): void {
    const { top, right, bottom, left } = this.#room;
    this.#goal = zoomed(this.#goal, factor, (left + sea.w - right) / 2, (top + sea.h - bottom) / 2);
    this.#fitting = null;
    sea.wake();
  }

  fit(): void {
    this.#fitting = 0.2;
    sea.wake();
  }

  #measure(): void {
    for (const n of this.#nodes) {
      this.#c.font = `600 ${n.size}px ${FONT}`;
      n.width = this.#c.measureText(n.term).width;
    }
  }

  /** Khung nhìn vừa khít một nhóm nút, không thu nhỏ quá `least`. Không đủ chỗ thì chừa phần đáy ra ngoài, vì lưới treo từ mặt nước xuống. */
  #frame(nodes: readonly Node[], least: number): View {
    const [x0, x1, y0, y1] = extent(nodes);
    const { top, right, bottom, left } = this.#room;
    const [w, h] = [sea.w - left - right, sea.h - top - bottom];
    const across = w / (x1 - x0);
    // Bề ngang chỉ thiếu chút ít thì thu nhỏ thêm một nấc, còn hơn để vài chữ chui xuống dưới khung bên cạnh.
    const k = clamp(Math.min(across, h / (y1 - y0)), Math.min(least, Math.max(across, least * 0.88)), 1.15);
    return { k, x: left + w / 2 - ((x0 + x1) / 2) * k, y: top + Math.max(0, h - (y1 - y0) * k) / 2 - y0 * k };
  }

  // ── Vẽ ────────────────────────────────────────────────────────────────

  #draw(dt: number): void {
    const { w, h, ratio, time } = sea;
    const c = this.#c;
    const [across, down] = [Math.round(w * ratio), Math.round(h * ratio)];
    if (this.#canvas.width !== across || this.#canvas.height !== down) Object.assign(this.#canvas, { width: across, height: down });
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, across, down);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawMesh(c, sea);
    if (!this.#nodes.length) return;

    // Đang kéo một nút thì cả lưới bị lôi theo, buông ra thì đung đưa thêm một lúc. Cảnh đứng yên thì xếp luôn cho xong.
    const simulation = this.#simulation!;
    if (simulation.alpha() > STILL) simulation.tick();
    while (!dt && !this.#drag && simulation.alpha() > STILL) simulation.tick();
    if (this.#fitting !== null) this.#goal = this.#frame(this.#nodes, this.#fitting);
    const glide = dt ? 1 - Math.exp(-dt * 8) : 1;
    const view = this.#view;
    for (const key of ['x', 'y', 'k'] as const) view[key] += (this.#goal[key] - view[key]) * glide;
    for (const n of this.#nodes) {
      const near = dt ? 1 - Math.exp(-dt * (n === this.#drag?.node ? 30 : n.speed)) : 1;
      n.at.x += (n.x - n.at.x) * near;
      n.at.y += (n.y - n.at.y) * near;
      n.shown = dt ? Math.min(1, n.shown + dt * 2.4) : 1;
    }

    const center = this.#hover?.id ?? this.#selected ?? null;
    const linked = new Set<string>(center ? [center] : []);
    if (center) for (const e of this.#cords) if (e.source.id === center || e.target.id === center) linked.add(e.source.id).add(e.target.id);
    const place = (n: Node): [number, number] => [view.x + n.at.x * view.k, view.y + n.at.y * view.k + Math.sin(time * 1.05 + n.seed) * 2.6];

    // Lưới nằm dưới nước: kéo lên cao quá thì khuất sau mặt nước chứ không bay lên trời.
    c.save();
    c.beginPath();
    c.rect(0, sea.view.sea + 10, w, h);
    c.clip();
    c.lineCap = 'round';
    for (const cord of this.#cords) {
      const style = CORDS[cord.kind];
      const lit = cord.source.id === center || cord.target.id === center;
      cord.dim += (Number(center !== null && !lit) - cord.dim) * glide;
      const [[ax, ay], [bx, by]] = [place(cord.source), place(cord.target)];
      c.globalAlpha = Math.min(cord.source.shown, cord.target.shown) * (1 - 0.88 * cord.dim);
      c.strokeStyle = style.color;
      c.lineWidth = style.width * clamp(view.k, 0.62, 1.2) * (lit ? 1.35 : 1);
      c.setLineDash(style.dash);
      // Dây chùng xuống vì sức nặng của chính nó.
      const sag = Math.min(44, Math.hypot(bx - ax, by - ay) * 0.14) + Math.sin(time * 0.9 + cord.source.seed) * 3;
      c.beginPath();
      c.moveTo(ax, ay);
      c.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag, bx, by);
      c.stroke();
    }
    c.restore();

    // Từ đang chọn được giữ chỗ ghi chữ trước, rồi tới từ dính với nó, rồi mới tới từ khác. Vẽ thì ngược lại để nó nằm trên cùng.
    const rank = (n: Node) => (n.id === center ? 0 : linked.has(n.id) ? 1 : 2);
    const queue = center ? [...this.#nodes].sort((a, b) => rank(a) - rank(b)) : this.#nodes;
    const taken: [number, number, number, number][] = [];
    for (const n of queue) {
      const [x, y] = place(n);
      const { font, wide, high } = this.#tag(n);
      const box: [number, number, number, number] = [x - wide / 2, y - high / 2, x + wide / 2, y + high / 2];
      n.labelled = rank(n) < 2 || font <= n.size * view.k + 0.6 || !taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]);
      if (n.labelled) taken.push(box);
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const n of queue.toReversed()) {
      n.dim += (Number(center !== null && rank(n) === 2) - n.dim) * glide;
      this.#drawNode(n, place(n), center ? rank(n) : 3);
    }
    c.globalAlpha = 1;
  }

  /** Cỡ của tấm nhãn và con mực trên màn hình. */
  #tag(n: Node): { font: number; wide: number; high: number; squid: number } {
    const { k } = this.#view;
    const font = Math.max(SMALLEST, Math.round(n.size * k * 2) / 2);
    return { font, wide: (n.width * font) / n.size + font * 1.1, high: font * 1.62, squid: Math.max(18, n.size * SQUID * k) };
  }

  #drawNode(n: Node, [x, y]: [number, number], rank: number): void {
    const { w, h, time, pointer } = sea;
    if (x < -160 || x > w + 160 || y < -60 || y > h + 120) return;
    const c = this.#c;
    const { font, wide, high, squid } = this.#tag(n);
    const top = y - (n.labelled ? high / 2 : 0) - squid * 0.84;
    const under = clamp((top - sea.view.sea) / 26, 0, 1);
    if (!under) return;
    c.globalAlpha = n.shown * (1 - 0.68 * n.dim) * under;
    if (rank === 0) {
      const big = squid * 1.3;
      const far = Math.max(120, Math.hypot(pointer.x - x, pointer.y - y));
      const look: [number, number] = pointer.on ? [(pointer.x - x) / far, (pointer.y - y) / far] : [0, 0.3];
      drawSquid(c, { x, y: top + squid * 0.84 - big * 0.43, size: big * 0.82, skin: n.skin, seed: n.seed, time, look, flash: 0.7, glow: 0.35 });
    } else c.drawImage(squidSprite(n.skin, n.seed, 64), x - squid * 0.48, top, squid * 0.96, squid);
    if (!n.labelled) return;
    c.fillStyle = rank === 0 ? '#ffc640' : rank === 1 ? '#fff6df' : 'rgb(3 48 58 / 0.8)';
    c.beginPath();
    c.roundRect(x - wide / 2, y - high / 2, wide, high, high * 0.36);
    c.fill();
    c.fillStyle = rank < 2 ? DARK : PALE;
    c.font = `600 ${font}px ${FONT}`;
    c.fillText(n.term, x, y + font * 0.03);
  }

  // ── Chuột và ngón tay ─────────────────────────────────────────────────

  #at(p: { x: number; y: number }): Node | null {
    let best: Node | null = null;
    let nearest = Infinity;
    for (const n of this.#nodes) {
      const { wide, high, squid } = this.#tag(n);
      const [x, y] = [this.#view.x + n.at.x * this.#view.k, this.#view.y + n.at.y * this.#view.k];
      if (y - squid < sea.view.sea) continue;
      const dx = Math.max(0, Math.abs(p.x - x) - (n.labelled ? wide : squid * 0.7) / 2);
      const dy = p.y < y ? Math.max(0, y - high / 2 - squid * 0.7 - p.y) : Math.max(0, p.y - y - high / 2);
      const d = Math.hypot(dx, dy) + Math.hypot(p.x - x, p.y - y) / 1000;
      if (d < 7 && d < nearest) [best, nearest] = [n, d];
    }
    return best;
  }

  readonly #down = (e: PointerEvent): void => {
    this.#canvas.setPointerCapture(e.pointerId);
    const p = { x: e.clientX, y: e.clientY };
    this.#pointers.set(e.pointerId, p);
    if (this.#pointers.size === 1) this.#drag = { node: this.#at(p), startX: p.x, startY: p.y, moved: false };
    else if (this.#drag) this.#drag.moved = true;
  };

  readonly #move = (e: PointerEvent): void => {
    const p = { x: e.clientX, y: e.clientY };
    const before = this.#pointers.get(e.pointerId);
    if (!before || !this.#drag) {
      this.#hover = this.#at(p);
      this.#canvas.style.cursor = this.#hover ? 'pointer' : '';
      return sea.wake();
    }
    this.#pointers.set(e.pointerId, p);
    if (this.#pointers.size === 2) {
      const other = [...this.#pointers].find(([id]) => id !== e.pointerId)![1];
      const was = Math.hypot(before.x - other.x, before.y - other.y);
      if (was > 0) this.#shift(zoomed(this.#view, Math.hypot(p.x - other.x, p.y - other.y) / was, (p.x + other.x) / 2, (p.y + other.y) / 2));
      return;
    }
    const { node, startX, startY, moved } = this.#drag;
    if (!moved && Math.hypot(p.x - startX, p.y - startY) < 5) return;
    this.#drag.moved = true;
    const view = this.#view;
    if (!node) return this.#shift({ ...view, x: view.x + p.x - before.x, y: view.y + p.y - before.y });
    this.#fitting = null;
    this.#goal = { ...view };
    node.fx = (p.x - view.x) / view.k;
    node.fy = (p.y - view.y) / view.k;
    this.#simulation!.alphaTarget(0.3).alpha(0.3);
    sea.wake();
  };

  readonly #up = (e: PointerEvent): void => {
    this.#pointers.delete(e.pointerId);
    if (this.#pointers.size || !this.#drag) return;
    const { node, moved } = this.#drag;
    this.#drag = null;
    if (node) {
      node.fx = node.fy = null;
      this.#simulation!.alphaTarget(0);
    }
    if (!moved && e.type === 'pointerup') this.#onSelect(node?.id ?? null);
  };

  readonly #leave = (): void => {
    this.#hover = null;
    sea.wake();
  };

  readonly #wheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.#shift(zoomed(this.#view, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX, e.clientY));
  };

  /** Khung nhìn bám sát tay, không trôi. */
  #shift(view: View): void {
    this.#fitting = null;
    this.#view = view;
    this.#goal = { ...view };
    sea.wake();
  }
}

/** Khung bao của một nhóm nút, tính cả nhãn và con mực: [trái, phải, trên, dưới]. */
function extent(nodes: readonly Node[]): [number, number, number, number] {
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const n of nodes) {
    x0 = Math.min(x0, n.x - n.width / 2 - 12);
    x1 = Math.max(x1, n.x + n.width / 2 + 12);
    y0 = Math.min(y0, n.y - n.size * 3);
    y1 = Math.max(y1, n.y + n.size);
  }
  return [x0, x1, y0, y1];
}

function zoomed(view: View, factor: number, x: number, y: number): View {
  const k = clamp(view.k * factor, 0.2, 3.2);
  const ratio = k / view.k;
  return { k, x: x - (x - view.x) * ratio, y: y - (y - view.y) * ratio };
}

/** Đẩy các nút chồng lên nhau ra theo khung thật của nhãn cộng con mực, theo chiều chồng ít hơn. */
function keepApart(): Force<Node, Cord> {
  let nodes: Node[] = [];
  const force = (alpha: number): void => {
    const push = (0.35 + alpha * 0.3) * 0.5;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]!;
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j]!;
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const overX = (a.width + b.width) / 2 + APART - Math.abs(dx);
        const overY = (a.size + b.size) * TALL - Math.abs(dy);
        if (overX <= 0 || overY <= 0) continue;
        if (overY <= overX) {
          const shift = (dy < 0 ? -overY : overY) * push;
          a.y -= shift;
          b.y += shift;
        } else {
          const shift = (dx < 0 ? -overX : overX) * push;
          a.x -= shift;
          b.x += shift;
        }
      }
    }
  };
  return Object.assign(force, { initialize: (all: Node[]) => void (nodes = all) });
}
