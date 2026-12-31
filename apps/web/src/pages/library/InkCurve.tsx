import { newCard, rate, recall, type Review, TARGET_RETENTION } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { type PointerEvent, useMemo, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { db } from '../../app/services.ts';
import { percent } from '../../ui/words.tsx';

const W = 340;
const H = 92;
const FLOOR = 0.5;
const LABEL = 34;

interface Point {
  at: number;
  value: number;
}

/** Tính lại mực còn bao nhiêu ở từng thời điểm, từ lần ôn đầu tới lúc hẹn ôn kế tiếp. */
function curveOf(word: WordView, reviews: readonly Review[], now: number): Point[] {
  const ordered = reviews.toSorted((a, b) => a.at - b.at);
  if (!ordered.length) return [];
  const end = Math.max(now, word.card?.due ?? now);
  const points: Point[] = [];
  let card = newCard(word.id, word.createdAt);
  ordered.forEach((r, i) => {
    card = rate(card, r.grade, r.at);
    const until = ordered[i + 1]?.at ?? end;
    const steps = Math.max(1, Math.min(14, Math.ceil((until - r.at) / 7_200_000)));
    for (let s = 0; s <= steps; s++) {
      const at = r.at + ((until - r.at) * s) / steps;
      points.push({ at, value: recall(card, at) });
    }
  });
  return points;
}

/** Đường phai mực: mỗi lần ôn kéo mực về đậm, và lần sau phai chậm hơn lần trước. */
export function InkCurve({ word }: { word: WordView }) {
  const { now } = useData();
  const reviews = useLiveQuery(() => db.reviews.where('wordId').equals(word.id).filter((r) => !r.deleted).toArray(), [word.id]);
  const points = useMemo(() => curveOf(word, reviews ?? [], now), [word, reviews, now]);
  const [hover, setHover] = useState<Point | null>(null);
  const start = points[0]?.at ?? 0;
  const end = points.at(-1)?.at ?? 0;
  // Mới ôn trong ngày thì đường gần như phẳng, vẽ ra không nói lên điều gì.
  if (end - start < 36 * 3_600_000) return null;
  const x = (at: number) => ((at - start) / (end - start)) * (W - LABEL);
  const y = (v: number) => 6 + (1 - (Math.max(FLOOR, v) - FLOOR) / (1 - FLOOR)) * (H - 12);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.at).toFixed(1)} ${y(p.value).toFixed(1)}`).join('');
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = start + ((e.clientX - box.left) / box.width) * (W / (W - LABEL)) * (end - start);
    setHover(points.reduce((best, p) => (Math.abs(p.at - at) < Math.abs(best.at - at) ? p : best)));
  };
  const current = hover ?? { at: Math.min(now, end), value: word.strength };
  return (
    <figure className="ink-curve">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Đường phai mực qua ${reviews!.length} lần ôn, hiện nhớ khoảng ${percent(word.strength)}`} onPointerMove={move} onPointerLeave={() => setHover(null)}>
        <path d={`${line}L${x(end)} ${H - 6}L0 ${H - 6}Z`} className="curve-area" />
        <line x1={0} x2={W - LABEL} y1={y(TARGET_RETENTION)} y2={y(TARGET_RETENTION)} className="curve-target" />
        <text x={W - LABEL + 6} y={y(TARGET_RETENTION) + 4}>90%</text>
        <path d={line} className="curve-line" />
        <line x1={x(current.at)} x2={x(current.at)} y1={4} y2={H - 6} className="curve-cursor" />
        <circle cx={x(current.at)} cy={y(current.value)} r={4.5} className="curve-dot" />
      </svg>
      <figcaption className="origin">
        {new Date(current.at).toLocaleDateString('vi')}: nhớ {percent(current.value)}. Xuống quanh 90% là tới lượt ôn.
      </figcaption>
    </figure>
  );
}
