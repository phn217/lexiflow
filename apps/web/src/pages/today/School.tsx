import { type LearningStatus, STATUS_LABEL } from '@lexiflow/core';
import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { Link, navigate, wordPath } from '../../app/router.tsx';
import { sea, useFrame } from '../../sea/index.ts';
import { Shoal, type Swimmer } from '../../sea/shoal.ts';
import { randomFrom } from '../../sea/waves.ts';
import { squidOf } from '../../ui/Squid.tsx';
import { percent } from '../../ui/words.tsx';

/** Mỗi đàn nghiêng một kiểu và lệch cao thấp cho tự nhiên. */
const SHOALS: readonly { status: LearningStatus; drop: number; tilt: number }[] = [
  { status: 'mastered', drop: 0, tilt: 0.5 },
  { status: 'learning', drop: 26, tilt: 0.28 },
  { status: 'fading', drop: 40, tilt: -0.12 },
  { status: 'new', drop: 8, tilt: 0.2 },
];
/** Vẽ nhiều hơn thì chỉ còn là một đám, nên kho lớn thì mỗi con thay cho vài từ. */
const MOST = 150;

interface Fish extends Swimmer {
  word: WordView;
  home: { x: number; y: number };
  tilt: number;
}
interface Group {
  status: LearningStatus;
  count: number;
  x: number;
  y: number;
}

/** Cả kho từ là một đàn mực, chia theo trạng thái nhớ. */
export function School() {
  const { words } = useData();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<Fish | null>(null);
  const [shoal] = useState(() => new Shoal());
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  const each = Math.ceil(words.length / MOST);
  const { fish, groups, height } = useMemo(() => gather(words, width, each), [words, width, each]);
  const ratio = Math.min(2, devicePixelRatio || 1);
  useFrame((dt) => {
    const el = canvas.current!;
    const { bottom, top } = el.getBoundingClientRect();
    if (!width || bottom < 0 || top > innerHeight) return;
    const c = el.getContext('2d')!;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, width, height);
    for (const f of fish) {
      f.x = f.home.x + Math.sin(sea.time * 0.6 + f.home.y * 0.03) * 2.5;
      f.y = f.home.y + Math.sin(sea.time * 0.9 + f.home.x * 0.03) * 3;
      f.angle = f.tilt + Math.sin(sea.time * 0.6 + f.home.x * 0.02) * 0.08;
      f.flash = f === hover ? 1 : 0;
      f.zoom = f === hover ? 1.22 : 1;
    }
    shoal.draw(c, fish, sea.time, ratio, !dt);
  });

  const point = (e: PointerEvent) => {
    const { left, top } = canvas.current!.getBoundingClientRect();
    const [x, y] = [e.clientX - left, e.clientY - top];
    setHover(fish.find((f) => Math.abs(f.x - x) < f.size * 0.46 && Math.abs(f.y - y) < f.size * 0.55) ?? null);
  };
  const known = words.filter((w) => w.known).length;
  return (
    <section className="school">
      <h2>Cả đàn {words.length - known} từ</h2>
      <div ref={box} className="school-water" style={{ height: height + 60 }}>
        <canvas
          ref={canvas} width={width * ratio} height={height * ratio} style={{ height, cursor: hover ? 'pointer' : undefined }}
          role="img" aria-label={groups.map((g) => `${g.count} từ ${STATUS_LABEL[g.status].toLowerCase()}`).join(', ')}
          onPointerMove={point} onPointerLeave={() => setHover(null)} onClick={() => hover && navigate(wordPath(hover.word.id))}
        />
        {groups.map((g) => (
          <Link key={g.status} className="school-group" to="/kho" query={{ 'trang-thai': g.status }} style={{ left: g.x, top: g.y }}>
            <b>{g.count}</b> {STATUS_LABEL[g.status].toLowerCase()}
          </Link>
        ))}
        {hover && (
          <div className="school-tip" style={{ left: Math.min(width - 230, Math.max(0, hover.home.x - 60)), top: hover.home.y - hover.size * 0.6 - 44 }}>
            <b className="en" lang="en">{hover.word.term}</b> {hover.word.meaning}
            {hover.word.card ? `, còn nhớ ${percent(hover.word.strength)}` : ''}
          </div>
        )}
      </div>
      {(each > 1 || known > 0) && (
        <p className="soft">
          {each > 1 && `Mỗi con mực thay cho ${each} từ. `}
          {known > 0 && <Link to="/kho" query={{ 'trang-thai': 'known' }}>{known} từ bạn đã biết sẵn</Link>}
          {known > 0 && ' thì không cần bơi ở đây.'}
        </p>
      )}
    </section>
  );
}

/** Xếp mỗi đàn thành một vòng xoắn như hoa hướng dương, từ nhớ chắc hơn bơi phía trên. */
function gather(words: readonly WordView[], width: number, each: number): { fish: Fish[]; groups: Group[]; height: number } {
  const shoals = SHOALS.map((s) => ({ ...s, list: words.filter((w) => w.status === s.status).sort((a, b) => b.strength - a.strength) })).filter((s) => s.list.length);
  const fish: Fish[] = [];
  const groups: Group[] = [];
  let top = 0;
  for (const row of width < 700 && shoals.length > 2 ? [shoals.slice(0, 2), shoals.slice(2)] : [shoals]) {
    const reach = row.map((s) => 26 + 23 * Math.sqrt(Math.ceil(s.list.length / each)));
    const wide = reach.reduce((sum, r) => sum + r * 2.2, 0);
    const scale = Math.min(1.12, Math.max(0, width - (row.length - 1) * 14) / wide);
    const spare = (width - wide * scale) / Math.max(1, row.length - 1);
    const tall = Math.max(...reach) * scale * 0.94;
    let x = 0;
    row.forEach(({ status, drop, tilt, list }, k) => {
      const half = reach[k]! * scale * 1.1;
      const [cx, cy] = [x + half, top + tall + drop];
      const random = randomFrom(k * 41 + 5);
      const sample = list.filter((_, i) => i % each === 0);
      const spots = sample.map((_, n) => {
        const [r, a] = [23 * scale * Math.sqrt(n + 0.3), n * 2.39996 + k];
        return { x: cx + Math.cos(a) * r * 1.12 + (random() - 0.5) * 7, y: cy + Math.sin(a) * r * 0.94 + (random() - 0.5) * 7 };
      }).sort((a, b) => a.y - b.y);
      sample.forEach((word, n) => fish.push({ ...squidOf(word), word, home: spots[n]!, ...spots[n]!, tilt: tilt + (random() - 0.5) * 0.24, size: 47 * scale * (0.92 + random() * 0.18), alpha: 1, angle: 0, look: [0.4, 0.1] }));
      groups.push({ status, count: list.length, x: cx, y: cy + reach[k]! * scale * 0.94 + 4 });
      x += half * 2 + spare;
    });
    top = Math.max(...groups.map((g) => g.y)) + 74;
  }
  return { fish, groups, height: Math.max(0, top - 60) };
}
