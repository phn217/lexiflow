import { addDays, dayKey, reviewsByDay, streak } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { type KeyboardEvent, useMemo, useRef, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { db } from '../../app/services.ts';

const WEEKS = 20;
const CELL = 19;
const MIN_R = 3;
const MAX_R = 7.6;
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const long = new Intl.DateTimeFormat('vi', { weekday: 'long', day: 'numeric', month: 'long' });
const asDate = (day: string) => new Date(`${day}T12:00:00`);

/** Lịch sử học: mỗi ngày một giọt mực, giọt càng to thì hôm đó ôn càng nhiều. */
export function StudyCalendar() {
  const { now } = useData();
  const today = dayKey(now);
  const reviews = useLiveQuery(() => db.reviews.filter((r) => !r.deleted).toArray(), [], []);
  const days = useMemo(() => reviewsByDay(reviews), [reviews]);
  const [tip, setTip] = useState<{ day: string; x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const show = (day: string) => {
    const box = svg.current?.querySelector(`[data-day="${day}"]`)?.getBoundingClientRect();
    if (box) setTip({ day, x: box.left + box.width / 2, y: box.top });
  };
  const move = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    show(addDays(tip?.day ?? today, step));
  };

  const weekday = (asDate(today).getDay() + 6) % 7;
  const first = addDays(today, -weekday - (WEEKS - 1) * 7);
  const cells = Array.from({ length: (WEEKS - 1) * 7 + weekday + 1 }, (_, i) => ({ day: addDays(first, i), column: Math.floor(i / 7), row: i % 7 }));
  const busiest = Math.max(20, ...cells.map((c) => days.get(c.day) ?? 0));
  const months = cells.filter((c) => c.row === 0 && Number(c.day.slice(8)) <= 7);
  const chain = streak(days, today);
  const total = cells.reduce((n, c) => n + (days.get(c.day) ?? 0), 0);

  return (
    <section>
      <h2>Lịch sử học</h2>
      <p className="soft">
        {chain > 1 ? `${chain} ngày liền chưa đứt quãng. ` : ''}
        {days.get(today) ? `Hôm nay đã ôn ${days.get(today)} lượt.` : 'Hôm nay chưa ôn lượt nào.'}
      </p>
      <svg ref={svg} className="calendar" tabIndex={0} onFocus={() => show(today)} onBlur={() => setTip(null)} onKeyDown={move} viewBox={`0 0 ${30 + WEEKS * CELL} ${20 + 7 * CELL}`} role="img" aria-label={`Số lượt ôn mỗi ngày trong ${WEEKS} tuần gần đây, tổng cộng ${total} lượt. Dùng phím mũi tên để xem từng ngày.`}>
        {months.map((m) => (
          <text key={m.day} x={30 + m.column * CELL} y={11}>{`Th${Number(m.day.slice(5, 7))}`}</text>
        ))}
        {WEEKDAYS.map((label, row) => row % 2 === 0 && <text key={label} x={0} y={20 + row * CELL + CELL / 2 + 4}>{label}</text>)}
        {cells.map(({ day, column, row }) => {
          const count = days.get(day) ?? 0;
          const cx = 30 + column * CELL + CELL / 2;
          const cy = 20 + row * CELL + CELL / 2;
          return (
            <g key={day} data-day={day} className={tip?.day === day ? 'on' : undefined} onPointerEnter={() => show(day)} onPointerLeave={() => setTip(null)}>
              <rect x={cx - CELL / 2} y={cy - CELL / 2} width={CELL} height={CELL} fill="transparent" />
              <circle cx={cx} cy={cy} r={count ? MIN_R + (MAX_R - MIN_R) * Math.sqrt(count / busiest) : 1.4} className={count ? 'ink-dot' : 'no-dot'} />
            </g>
          );
        })}
      </svg>
      {tip && (
        <div className="tip" role="status" style={{ left: tip.x, top: tip.y - 8, transform: 'translate(-50%, -100%)' }}>
          <b>{days.get(tip.day) ?? 0} lượt</b> {long.format(asDate(tip.day))}
        </div>
      )}
      <details>
        <summary>Xem dạng bảng</summary>
        <table className="data-table">
          <thead>
            <tr>
              <th>Tuần từ ngày</th>
              <th>Số ngày học</th>
              <th>Số lượt ôn</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 8 }, (_, i) => cells.filter((c) => c.column === WEEKS - 1 - i)).map((week) => (
              <tr key={week[0]!.day}>
                <td>{asDate(week[0]!.day).toLocaleDateString('vi')}</td>
                <td>{week.filter((c) => days.has(c.day)).length}</td>
                <td>{week.reduce((n, c) => n + (days.get(c.day) ?? 0), 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
