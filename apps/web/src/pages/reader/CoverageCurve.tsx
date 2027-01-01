import { COVERAGE_EASY, COVERAGE_HARD, type GapWord } from '@lexiflow/core';
import { type PointerEvent, useState } from 'react';
import { percent } from '../../ui/words.tsx';

const W = 340;
const H = 132;
const RIGHT = 38;
const TOP = 8;

/** Học thêm mỗi từ thì hiểu thêm được bao nhiêu: đường dốc lúc đầu rồi thoải dần. */
export function CoverageCurve({ curve, gaps }: { curve: readonly number[]; gaps: readonly GapWord[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const last = curve.length - 1;
  const floor = Math.floor((curve[0]! - 0.004) * 50) / 50;
  const x = (i: number) => (i / last) * (W - RIGHT);
  const y = (v: number) => TOP + ((1 - v) / (1 - floor)) * (H - TOP - 4);
  const line = curve.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setHover(Math.max(0, Math.min(last, Math.round((((e.clientX - box.left) / box.width) * W * last) / (W - RIGHT)))));
  };
  const at = hover ?? last;
  return (
    <details className="coverage-curve">
      <summary>Học thêm từng từ thì lên bao nhiêu</summary>
      <figure>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Từ ${percent(curve[0]!)} lên ${percent(curve[last]!, 1)} nếu học ${last} từ đầu danh sách`} onPointerMove={move} onPointerLeave={() => setHover(null)}>
          <path d={`${line}L${x(last)} ${H - 4}L0 ${H - 4}Z`} className="curve-area" />
          {[COVERAGE_HARD, COVERAGE_EASY].filter((v) => v > floor).map((v) => (
            <g key={v}>
              <line x1={0} x2={W - RIGHT} y1={y(v)} y2={y(v)} className="curve-target" />
              <text x={W - RIGHT + 6} y={y(v) + 4}>{percent(v)}</text>
            </g>
          ))}
          <path d={line} className="curve-line" />
          <line x1={x(at)} x2={x(at)} y1={2} y2={H - 4} className="curve-cursor" />
          <circle cx={x(at)} cy={y(curve[at]!)} r={4.5} className="curve-dot" />
        </svg>
        <figcaption className="origin">
          {at === 0 ? `Lúc này: ${percent(curve[0]!, 1)}` : `Học ${at} từ đầu, tới “${gaps[at - 1]!.lemma}”: ${percent(curve[at]!, 1)}`}. Từ 95% là đọc được, từ 98% là thoải mái.
        </figcaption>
      </figure>
      <details>
        <summary>Xem dạng bảng</summary>
        <table className="data-table">
          <thead>
            <tr>
              <th>Học thêm</th>
              <th>Hiểu được</th>
            </tr>
          </thead>
          <tbody>
            {curve.slice(1).map((v, i) => (
              <tr key={gaps[i]!.lemma}>
                <td>
                  {i + 1}. <span className="en">{gaps[i]!.lemma}</span>
                </td>
                <td>{percent(v, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </details>
  );
}
