import type { EdgeKind, GraphEdge } from '@lexiflow/core';
import { forceLink, forceManyBody, forceSimulation, forceX, forceY, type Simulation, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force';
import { cssColor } from '../../app/theme.ts';

export interface MapWord {
  id: string;
  term: string;
  /** Độ đậm của chữ, 0..1. */
  ink: number;
}

interface Node extends MapWord, SimulationNodeDatum {
  size: number;
  width: number;
}
type Edge = SimulationLinkDatum<Node> & Pick<GraphEdge, 'kind' | 'weight'> & { source: Node; target: Node };

export interface EdgeStyle {
  color: `--${string}`;
  width: number;
  dash: number[];
}

/** Ba quan hệ đáng chú ý có màu riêng và kiểu nét riêng; hai quan hệ yếu chỉ là nét xám mảnh. */
export const EDGE_STYLE: Record<EdgeKind, EdgeStyle> = {
  confused: { color: '--edge-confused', width: 2.5, dash: [] },
  family: { color: '--edge-family', width: 1.6, dash: [] },
  contains: { color: '--edge-family', width: 1.6, dash: [] },
  synonym: { color: '--edge-synonym', width: 2, dash: [7, 4] },
  source: { color: '--ink-faded', width: 1, dash: [2, 4] },
  topic: { color: '--ink-faded', width: 0.6, dash: [] },
};

const FONT = '"Literata Variable", Georgia, serif';
const PADDING = 26;

/** Bản đồ từ vẽ trên canvas: từ là chữ chứ không phải chấm tròn, nên đọc được ngay. */
export class WordMap {
  readonly #canvas: HTMLCanvasElement;
  readonly #pen: CanvasRenderingContext2D;
  readonly #onSelect: (id: string | null) => void;
  readonly #resize: ResizeObserver;
  readonly #calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  #simulation: Simulation<Node, Edge> | null = null;
  #nodes: Node[] = [];
  #edges: Edge[] = [];
  #colors = new Map<string, string>();
  #view = { x: 0, y: 0, k: 1 };
  /** Tự canh vừa khung cho tới khi người dùng tự kéo hoặc phóng. */
  #follow = true;
  #selected: string | null = null;
  #hover: Node | null = null;
  #frame = 0;
  readonly #pointers = new Map<number, { x: number; y: number }>();
  #drag: { node: Node | null; startX: number; startY: number; moved: boolean } | null = null;

  constructor(canvas: HTMLCanvasElement, onSelect: (id: string | null) => void) {
    this.#canvas = canvas;
    this.#pen = canvas.getContext('2d')!;
    this.#onSelect = onSelect;
    this.#resize = new ResizeObserver(() => this.#draw());
    this.#resize.observe(canvas);
    this.recolor();
    canvas.addEventListener('pointerdown', this.#down);
    canvas.addEventListener('pointermove', this.#move);
    canvas.addEventListener('pointerup', this.#up);
    canvas.addEventListener('pointercancel', this.#up);
    canvas.addEventListener('pointerleave', this.#leave);
    canvas.addEventListener('wheel', this.#wheel, { passive: false });
    void document.fonts.load(`500 18px ${FONT}`).then(() => (this.#measure(), this.#draw()));
  }

  destroy(): void {
    this.#simulation?.stop();
    this.#resize.disconnect();
    cancelAnimationFrame(this.#frame);
  }

  recolor(): void {
    for (const name of ['--ink', '--ink-faded', '--paper', '--lamp', '--edge-confused', '--edge-family', '--edge-synonym'] as const) this.#colors.set(name, cssColor(name));
    this.#draw();
  }

  setData(words: readonly MapWord[], edges: readonly GraphEdge[]): void {
    const old = new Map(this.#nodes.map((n) => [n.id, n]));
    const degree = new Map<string, number>();
    for (const e of edges) for (const id of [e.a, e.b]) degree.set(id, (degree.get(id) ?? 0) + e.weight);
    this.#nodes = words.map((w) => ({ ...old.get(w.id), ...w, size: Math.min(27, 14 + Math.sqrt(degree.get(w.id) ?? 0) * 4), width: 0 }));
    this.#measure();
    const byId = new Map(this.#nodes.map((n) => [n.id, n]));
    this.#edges = edges.flatMap((e) => {
      const source = byId.get(e.a);
      const target = byId.get(e.b);
      return source && target ? [{ source, target, kind: e.kind, weight: e.weight }] : [];
    });
    this.#simulation?.stop();
    const shape = Math.max(0.5, Math.min(2.4, this.#canvas.clientWidth / Math.max(1, this.#canvas.clientHeight))) ** 1.6;
    const fresh = this.#nodes.filter((n) => !old.has(n.id)).length;
    this.#simulation = forceSimulation(this.#nodes)
      .force('link', forceLink<Node, Edge>(this.#edges).distance((e) => 26 + (1 - e.weight) * 46 + (e.source.width + e.target.width) / 4).strength((e) => 0.1 + e.weight * 0.5))
      .force('charge', forceManyBody().strength(-95).distanceMax(380))
      // Khung bè ngang thì ép theo chiều dọc, khung đứng như điện thoại thì ép theo chiều ngang, để hình lấp vừa khung.
      .force('x', forceX(0).strength(0.05 / shape))
      .force('y', forceY(0).strength(0.05 * shape))
      .force('collide', separate)
      .alpha(fresh ? 1 : 0.35)
      .on('tick', () => this.#draw());
    if (fresh) this.#follow = true;
    if (this.#calm) {
      this.#simulation.stop().tick(260);
      this.#draw();
    } else if (fresh > this.#nodes.length / 2) this.#simulation.tick(60);
  }

  select(id: string | null, focus = false): void {
    this.#selected = id;
    const node = this.#nodes.find((n) => n.id === id);
    if (node && focus) {
      this.#follow = false;
      const k = Math.max(1, this.#view.k);
      this.#view = { k, x: this.#canvas.clientWidth / 2 - node.x! * k, y: this.#canvas.clientHeight / 2 - node.y! * k };
    }
    this.#draw();
  }

  zoomBy(factor: number): void {
    this.#zoom(factor, this.#canvas.clientWidth / 2, this.#canvas.clientHeight / 2);
  }

  fit(): void {
    this.#follow = true;
    this.#draw();
  }

  #measure(): void {
    for (const n of this.#nodes) {
      this.#pen.font = `500 ${n.size}px ${FONT}`;
      n.width = this.#pen.measureText(n.term).width;
    }
  }

  #zoom(factor: number, x: number, y: number): void {
    this.#follow = false;
    const k = Math.max(0.2, Math.min(4, this.#view.k * factor));
    const ratio = k / this.#view.k;
    this.#view = { k, x: x - (x - this.#view.x) * ratio, y: y - (y - this.#view.y) * ratio };
    this.#draw();
  }

  #fitView(width: number, height: number): void {
    if (!this.#nodes.length) return;
    let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const n of this.#nodes) {
      left = Math.min(left, n.x! - n.width / 2);
      right = Math.max(right, n.x! + n.width / 2);
      top = Math.min(top, n.y! - n.size);
      bottom = Math.max(bottom, n.y! + n.size);
    }
    const k = Math.max(0.2, Math.min(1.35, (width - PADDING * 2) / (right - left), (height - PADDING * 2) / (bottom - top)));
    this.#view = { k, x: width / 2 - ((left + right) / 2) * k, y: height / 2 - ((top + bottom) / 2) * k };
  }

  #draw(): void {
    cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(() => this.#paint());
  }

  #paint(): void {
    const { clientWidth: width, clientHeight: height } = this.#canvas;
    if (!width || !height) return;
    const ratio = devicePixelRatio || 1;
    if (this.#canvas.width !== Math.round(width * ratio) || this.#canvas.height !== Math.round(height * ratio)) {
      this.#canvas.width = Math.round(width * ratio);
      this.#canvas.height = Math.round(height * ratio);
    }
    if (this.#follow) this.#fitView(width, height);
    const pen = this.#pen;
    const { x, y, k } = this.#view;
    // Xoá theo điểm ảnh thật: màn hình 150% có cột cuối lẻ nửa điểm, xoá theo cỡ CSS thì sót vệt chữ cũ ở mép.
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
    pen.setTransform(ratio * k, 0, 0, ratio * k, ratio * x, ratio * y);

    const center = this.#hover?.id ?? this.#selected;
    const near = new Set<string>(center ? [center] : []);
    if (center) for (const e of this.#edges) if (e.source.id === center || e.target.id === center) near.add(e.source.id).add(e.target.id);

    pen.lineCap = 'round';
    for (const e of this.#edges) {
      const style = EDGE_STYLE[e.kind];
      const lit = !center || e.source.id === center || e.target.id === center;
      pen.globalAlpha = lit ? 1 : 0.12;
      pen.strokeStyle = this.#colors.get(style.color)!;
      pen.lineWidth = style.width;
      pen.setLineDash(style.dash);
      pen.beginPath();
      pen.moveTo(e.source.x!, e.source.y!);
      pen.lineTo(e.target.x!, e.target.y!);
      pen.stroke();
    }
    pen.setLineDash([]);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    for (const n of this.#nodes) {
      const lit = !center || near.has(n.id);
      pen.font = `${n.id === this.#selected ? 680 : 500} ${n.size}px ${FONT}`;
      pen.globalAlpha = 1;
      if (n.id === this.#selected) {
        pen.fillStyle = this.#colors.get('--lamp')!;
        pen.globalAlpha = 0.55;
        pen.fillRect(n.x! - n.width / 2 - 5, n.y! + n.size * 0.08, n.width + 10, n.size * 0.5);
        pen.globalAlpha = 1;
      } else {
        // Viền màu giấy quanh chữ để đường nối không gạch ngang mặt chữ.
        pen.strokeStyle = this.#colors.get('--paper')!;
        pen.lineWidth = 5;
        pen.strokeText(n.term, n.x!, n.y!);
      }
      pen.fillStyle = this.#colors.get('--ink')!;
      pen.globalAlpha = lit ? n.ink : 0.16;
      pen.fillText(n.term, n.x!, n.y!);
    }
    pen.globalAlpha = 1;
  }

  #point(e: PointerEvent | WheelEvent): { x: number; y: number } {
    const box = this.#canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }

  #at({ x, y }: { x: number; y: number }): Node | null {
    const wx = (x - this.#view.x) / this.#view.k;
    const wy = (y - this.#view.y) / this.#view.k;
    // Vùng bấm tối thiểu 28px trên màn hình dù đang thu nhỏ.
    const slack = 14 / this.#view.k;
    let best: Node | null = null;
    let distance = Infinity;
    for (const n of this.#nodes) {
      const dx = Math.max(0, Math.abs(wx - n.x!) - n.width / 2);
      const dy = Math.max(0, Math.abs(wy - n.y!) - n.size / 2);
      const d = Math.hypot(dx, dy);
      if (d <= slack && d < distance) [best, distance] = [n, d];
    }
    return best;
  }

  readonly #down = (e: PointerEvent): void => {
    this.#canvas.setPointerCapture(e.pointerId);
    const p = this.#point(e);
    this.#pointers.set(e.pointerId, p);
    if (this.#pointers.size === 1) this.#drag = { node: this.#at(p), startX: p.x, startY: p.y, moved: false };
    else if (this.#drag) this.#drag.moved = true;
  };

  readonly #move = (e: PointerEvent): void => {
    const p = this.#point(e);
    const before = this.#pointers.get(e.pointerId);
    if (!before || !this.#drag) {
      const hover = this.#at(p);
      if (hover !== this.#hover) {
        this.#hover = hover;
        this.#canvas.style.cursor = hover ? 'pointer' : '';
        this.#draw();
      }
      return;
    }
    if (this.#pointers.size === 2) {
      const other = [...this.#pointers].find(([id]) => id !== e.pointerId)![1];
      const was = Math.hypot(before.x - other.x, before.y - other.y);
      const is = Math.hypot(p.x - other.x, p.y - other.y);
      this.#pointers.set(e.pointerId, p);
      if (was > 0) this.#zoom(is / was, (p.x + other.x) / 2, (p.y + other.y) / 2);
      return;
    }
    this.#pointers.set(e.pointerId, p);
    if (!this.#drag.moved && Math.hypot(p.x - this.#drag.startX, p.y - this.#drag.startY) < 5) return;
    this.#drag.moved = true;
    const { node } = this.#drag;
    if (node) {
      this.#follow = false;
      node.fx = (p.x - this.#view.x) / this.#view.k;
      node.fy = (p.y - this.#view.y) / this.#view.k;
      this.#simulation?.alphaTarget(0.2).restart();
    } else {
      this.#follow = false;
      this.#view = { ...this.#view, x: this.#view.x + p.x - before.x, y: this.#view.y + p.y - before.y };
      this.#draw();
    }
  };

  readonly #up = (e: PointerEvent): void => {
    this.#pointers.delete(e.pointerId);
    if (this.#pointers.size || !this.#drag) return;
    const { node, moved } = this.#drag;
    this.#drag = null;
    if (node) {
      node.fx = null;
      node.fy = null;
      this.#simulation?.alphaTarget(0);
    }
    if (!moved && e.type === 'pointerup') this.#onSelect(node?.id ?? null);
  };

  readonly #leave = (): void => {
    if (!this.#hover) return;
    this.#hover = null;
    this.#draw();
  };

  readonly #wheel = (e: WheelEvent): void => {
    e.preventDefault();
    const p = this.#point(e);
    this.#zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), p.x, p.y);
  };
}

/** Đẩy các chữ chồng lên nhau ra theo hình chữ nhật thật của từng chữ, theo chiều chồng ít hơn. */
function separate(alpha: number): void {
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i]!;
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j]!;
      const dx = b.x! - a.x!;
      const dy = b.y! - a.y!;
      const overlapX = (a.width + b.width) / 2 + 12 - Math.abs(dx);
      if (overlapX <= 0) continue;
      const overlapY = (a.size + b.size) * 0.72 - Math.abs(dy);
      if (overlapY <= 0) continue;
      const push = 0.35 + alpha * 0.3;
      if (overlapY <= overlapX) {
        const shift = (dy < 0 ? -overlapY : overlapY) * push * 0.5;
        a.y! -= shift;
        b.y! += shift;
      } else {
        const shift = (dx < 0 ? -overlapX : overlapX) * push * 0.5;
        a.x! -= shift;
        b.x! += shift;
      }
    }
  }
}
let nodes: Node[] = [];
separate.initialize = (list: Node[]): void => {
  nodes = list;
};
