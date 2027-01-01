import { addDays, dayKey, dueByDay } from '@lexiflow/core';
import { useMemo } from 'react';
import { useData } from '../../app/data.tsx';
import { asDate, WEEKDAYS, weekdayOf } from './dates.ts';

const STEP = 52;
const DEEPEST = 132;

/** Bảy ngày tới: mỗi ngày một dây câu, càng nhiều từ tới lượt thì dây thả càng sâu. */
export function WeekAhead() {
  const { words, cards, now } = useData();
  const counts = useMemo(() => dueByDay(words, cards, now), [words, cards, now]);
  const today = dayKey(now);
  const days = counts.map((count, i) => {
    const day = addDays(today, i);
    return { count, name: i ? WEEKDAYS[weekdayOf(day)]! : 'Nay', date: asDate(day).toLocaleDateString('vi', { day: 'numeric', month: 'numeric' }) };
  });
  const most = Math.max(1, ...counts);
  return (
    <section className="ahead">
      <h2>Bảy ngày tới</h2>
      <svg viewBox={`0 0 ${8 + days.length * STEP} 236`} role="img" aria-label={`Số từ tới lượt ôn mỗi ngày: ${days.map((d) => `${d.name} ${d.count}`).join(', ')}`}>
        <path className="ahead-surface" d={`M0 38${'c13 -7 13 -7 26 0s13 7 26 0'.repeat(days.length)}`} />
        {days.map(({ count, name, date }, i) => {
          const x = 28 + i * STEP;
          const y = 44 + (count / most) * DEEPEST;
          const wide = count > 9;
          return (
            <g key={date}>
              <title>{`${i ? `${name} ${date}` : 'Hôm nay'}: ${count ? `${count} từ tới lượt` : 'không có từ nào'}`}</title>
              <rect x={x - STEP / 2} y={0} width={STEP} height={236} fill="transparent" />
              {count > 0 && (
                <>
                  <path className="ahead-line" d={`M${x} 38V${y}`} />
                  <circle className="ahead-load" cx={x} cy={y + 7} r={wide ? 13 : 9} />
                  <text className="ahead-count" x={x} y={y + (wide ? 39 : 35)}>{count}</text>
                </>
              )}
              <path className="ahead-buoy" d={`M${x - 8} 38a8 8 0 0 1 16 0z`} />
              <path className="ahead-buoy low" d={`M${x - 8} 38a8 8 0 0 0 16 0z`} />
              <text x={x} y={18}>{name}</text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}
