import { type Grade, GRADE_LABEL, type MemoryCard, newCard, rate, recall, type Review, TARGET_RETENTION } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { type PointerEvent, useId, useMemo, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { db } from '../../app/services.ts';
import { percent } from '../../ui/words.tsx';

const DAY = 86_400_000;
const [W, H, SIDE] = [520, 236, 14];
/** Mặt nước là nhớ trọn vẹn, đáy là chỉ còn nhớ 40%. */
const [SURFACE, FLOOR, LOWEST] = [44, 200, 0.4];
/** Chữ ghi dưới vạch 90% và bề ngang của nó. Chật quá thì chỉ ghi con số. */
const DUE_LABELS = [['90%, tới lượt ôn', 180], ['90%', 46]] as const;
/** Bề ngang dành cho con số nằm cạnh chấm hôm nay. */
const LEVEL_WIDTH = 74;
const WAVE = `M0 ${SURFACE}${'q10 -6 20 0t20 0'.repeat(13)}`;

/** Một lần được kéo lên mặt nước. */
interface Pull {
  id: string;
  at: number;
  grade: Grade;
  card: MemoryCard;
  /** Lúc ấy còn nhớ bao nhiêu; lần đầu thì chưa có gì để nhớ. */
  before: number | null;
}

function pullsOf(word: WordView, reviews: readonly Review[]): Pull[] {
  let card = newCard(word.id, word.createdAt);
  return reviews.toSorted((a, b) => a.at - b.at).map(({ id, at, grade }) => {
    const before = card.lastReview ? recall(card, at) : null;
    card = rate(card, grade, at);
    return { id, at, grade, card, before };
  });
}

const shortDate = (at: number) => `${new Date(at).getDate()}/${new Date(at).getMonth() + 1}`;

/** Đường lặn của một từ: càng quên càng chìm, mỗi lần ôn là một lần được kéo lên, và lần sau chìm chậm hơn lần trước. */
export function DiveCurve({ word }: { word: WordView }) {
  const { now } = useData();
  const reviews = useLiveQuery(() => db.reviews.where('wordId').equals(word.id).filter((r) => !r.deleted).toArray(), [word.id]);
  const pulls = useMemo(() => pullsOf(word, reviews ?? []), [word, reviews]);
  if (!pulls.length) return null;
  const missed = pulls.filter((p) => p.before !== null && p.grade === 1).length;
  return (
    <>
      <Chart word={word} pulls={pulls} now={now} />
      <details className="dive-table">
        <summary>
          Đã ôn {pulls.length} lần{missed > 0 && `, quên ${missed} lần`}
        </summary>
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Ngày</th>
              <th scope="col">Lúc ấy còn nhớ</th>
              <th scope="col">Đã chấm</th>
            </tr>
          </thead>
          <tbody>
            {pulls.toReversed().map((p) => (
              <tr key={p.id}>
                <td>{new Date(p.at).toLocaleDateString('vi')}</td>
                <td>{p.before === null ? 'học lần đầu' : percent(p.before)}</td>
                <td>{GRADE_LABEL[p.grade]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

function Chart({ word, pulls, now }: { word: WordView; pulls: readonly Pull[]; now: number }) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const start = pulls[0]!.at;
  const last = pulls.at(-1)!.card;
  const end = now + Math.min(75 * DAY, Math.max(9 * DAY, (now - start) * 0.28, (last.due - now) * 1.25));
  const x = (at: number) => SIDE + ((at - start) / (end - start)) * (W - SIDE * 2);
  const timeAt = (px: number) => start + ((px - SIDE) / (W - SIDE * 2)) * (end - start);
  const y = (level: number) => SURFACE + ((1 - Math.max(LOWEST, level)) / (1 - LOWEST)) * (FLOOR - SURFACE);
  const at = (time: number) => recall((pulls.findLast((p) => p.at <= time) ?? pulls[0]!).card, time);
  const level = word.strength;
  const nowX = x(now);
  // Đường lặn đi từ trên trái xuống dưới phải, nên phía trên phải của chấm đỏ luôn trống. Còn nông quá, hoặc hết chỗ bên phải, thì số nằm trên trời.
  const beside = level < 0.78 && nowX + LEVEL_WIDTH < W;

  const shape = useMemo(() => {
    const run = (card: MemoryCard, from: number, to: number) => {
      const steps = Math.max(8, Math.ceil((x(to) - x(from)) / 4));
      const points = Array.from({ length: steps + 1 }, (_, i) => {
        const time = from + ((to - from) * i) / steps;
        return `${x(time).toFixed(1)} ${y(recall(card, time)).toFixed(1)}`;
      });
      return `M${points.join('L')}`;
    };
    // Phao nào nằm sát phao trước thì gộp làm một, vì có hôm ôn một từ ba bốn lượt.
    const floats = pulls.filter((p, i) => !i || x(p.at) - x(pulls[i - 1]!.at) > 5);
    return {
      past: pulls.map((p, i) => run(p.card, p.at, pulls[i + 1]?.at ?? now)).join(''),
      future: run(last, now, end),
      floats,
      due: placeDueLabel(y, (px) => at(timeAt(px)), [nowX, nowX + (beside ? LEVEL_WIDTH : 0)]),
    };
  }, [pulls, now]);

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setHover(Math.min(end, Math.max(start, timeAt(((e.clientX - box.left) / box.width) * W))));
  };

  return (
    <figure className="dive">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Đường lặn: hôm nay còn nhớ ${percent(level)}, đã ôn ${pulls.length} lần`} onPointerMove={move} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={`${id}water`} x2="0" y2="1">
            <stop stopColor="#15838b" />
            <stop offset="1" stopColor="#063f4d" />
          </linearGradient>
          <clipPath id={`${id}round`}>
            <rect width={W} height={FLOOR + 10} rx="18" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id}round)`}>
          <rect width={W} height={FLOOR + 10} fill="#ffdf9e" />
          <path d={`${WAVE}V${FLOOR + 10}H0Z`} fill={`url(#${id}water)`} />
          <path d={WAVE} className="dive-foam" />
          <path d={`M0 ${y(TARGET_RETENTION)}H${W}`} className="dive-due" />
          {shape.due && (
            <text x={shape.due.left} y={y(TARGET_RETENTION) + 21} className="dive-on">
              {shape.due.text}
            </text>
          )}
          {pulls.map((p) => p.before !== null && <path key={p.id} d={`M${x(p.at).toFixed(1)} ${y(p.before).toFixed(1)}V${SURFACE}`} className="dive-pull" />)}
          <path d={shape.future} className="dive-future" />
          <path d={shape.past} className="dive-path" />
          {shape.floats.map((p) => (
            <g key={p.id} transform={`translate(${x(p.at).toFixed(1)} ${SURFACE})`}>
              <path d="M-6 0a6 6 0 0 1 12 0z" fill="#f0492e" />
              <path d="M-6 0a6 6 0 0 0 12 0z" fill="#fff6df" />
            </g>
          ))}
          <path d={`M${nowX} ${SURFACE}V${FLOOR + 10}`} className="dive-now" />
          <circle cx={nowX} cy={y(level)} r="7" className="dive-dot" />
          <text
            x={nowX + (beside ? 12 : 0)}
            y={beside ? y(level) - 9 : 31}
            textAnchor={beside || nowX < 40 ? 'start' : nowX > W - 40 ? 'end' : 'middle'}
            className={`dive-level${beside ? '' : ' is-high'}`}
          >
            {percent(level)}
          </text>
          {hover !== null && (
            <g className="dive-hover">
              <path d={`M${x(hover)} ${SURFACE}V${FLOOR + 10}`} />
              <circle cx={x(hover)} cy={y(at(hover))} r="5" />
            </g>
          )}
        </g>
        <g className="dive-axis">
          {nowX > 110 && <text x={SIDE - 10} y={H - 6}>{shortDate(start)}</text>}
          <text x={nowX < 40 ? 4 : nowX} y={H - 6} textAnchor={nowX < 40 ? 'start' : 'middle'}>
            hôm nay
          </text>
          {nowX < W - 110 && (
            <text x={W - 4} y={H - 6} textAnchor="end">
              {shortDate(end)}
            </text>
          )}
        </g>
      </svg>
      {hover !== null && (
        <figcaption style={{ left: `${Math.min(78, Math.max(22, (x(hover) / W) * 100))}%` }}>
          {shortDate(hover)}: {hover > now + DAY / 2 ? 'nếu không ôn thì còn' : 'nhớ'} {percent(at(hover))}
        </figcaption>
      )}
    </figure>
  );
}

/** Nhãn của vạch 90% nằm ngay dưới vạch, ở chỗ mà đường lặn không đi ngang qua và cũng không có vạch hôm nay kèm con số. */
function placeDueLabel(y: (level: number) => number, levelAt: (px: number) => number, [from, to]: readonly [from: number, to: number]) {
  const due = y(TARGET_RETENTION);
  const free = (left: number, width: number) => {
    if (left - 6 < to && from < left + width + 6) return false;
    const depths = Array.from({ length: Math.ceil(width / 4) + 1 }, (_, i) => y(levelAt(left + i * 4)));
    return depths.every((depth) => depth <= due) || depths.every((depth) => depth > due + 28);
  };
  for (const [text, width] of DUE_LABELS) {
    const right = W - 12 - width;
    const left = [right, SIDE, ...Array.from({ length: Math.floor((right - SIDE) / 6) }, (_, i) => right - i * 6)].find((px) => free(px, width));
    if (left !== undefined) return { text, left };
  }
  return null;
}
