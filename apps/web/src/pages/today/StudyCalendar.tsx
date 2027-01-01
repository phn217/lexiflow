import { addDays, dayKey, reviewsByDay, streak } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { type KeyboardEvent, useMemo, useRef, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { Link } from '../../app/router.tsx';
import { db } from '../../app/services.ts';
import { asDate, WEEKDAYS, weekdayOf } from './dates.ts';

const WEEKS = 12;
const CELL = 30;
const [LEFT, TOP] = [34, 26];
const [SMALLEST, LARGEST] = [3.5, 14];

const long = new Intl.DateTimeFormat('vi', { weekday: 'long', day: 'numeric', month: 'long' });

/** Lịch sử học: mỗi ngày một bong bóng, hôm nào ôn nhiều thì bóng to. */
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

  const weekday = weekdayOf(today);
  const first = addDays(today, -weekday - (WEEKS - 1) * 7);
  const cells = Array.from({ length: (WEEKS - 1) * 7 + weekday + 1 }, (_, i) => ({ day: addDays(first, i), column: Math.floor(i / 7), row: i % 7 }));
  const busiest = Math.max(20, ...cells.map((c) => days.get(c.day) ?? 0));
  const months = cells.filter((c) => c.row === 0 && Number(c.day.slice(8)) <= 7);
  const chain = streak(days, today);
  const total = cells.reduce((n, c) => n + (days.get(c.day) ?? 0), 0);

  return (
    <section className="calendar">
      <h2>Mười hai tuần đi biển</h2>
      <svg
        ref={svg} tabIndex={0} onFocus={() => show(today)} onBlur={() => setTip(null)} onKeyDown={move} viewBox={`0 0 ${LEFT + 6 + WEEKS * CELL} ${TOP + 8 + 7 * CELL}`} role="img"
        aria-label={`Số lượt ôn mỗi ngày trong ${WEEKS} tuần gần đây, tổng cộng ${total} lượt. Dùng phím mũi tên để xem từng ngày.`}
      >
        {months.map((m) => (
          <text key={m.day} x={LEFT + m.column * CELL + 5} y={15}>{`Tháng ${Number(m.day.slice(5, 7))}`}</text>
        ))}
        {WEEKDAYS.map((label, row) => row % 2 === 0 && <text key={label} x={0} y={TOP + row * CELL + 20}>{label}</text>)}
        {cells.map(({ day, column, row }) => {
          const count = days.get(day) ?? 0;
          const [x, y] = [LEFT + column * CELL + CELL / 2, TOP + row * CELL + CELL / 2];
          return (
            <g key={day} data-day={day} className={tip?.day === day ? 'on' : undefined} onPointerEnter={() => show(day)} onPointerLeave={() => setTip(null)}>
              <rect x={x - CELL / 2} y={y - CELL / 2} width={CELL} height={CELL} fill="transparent" />
              {count ? <Bubble x={x} y={y} r={SMALLEST + (LARGEST - SMALLEST) * Math.sqrt(count / busiest)} /> : <circle className="no-day" cx={x} cy={y} r={1.8} />}
              {day === today && <circle className="today-ring" cx={x} cy={y} r={14.5} />}
            </g>
          );
        })}
      </svg>
      <p className="soft">
        {chain > 1 ? `${chain} ngày liền chưa đứt quãng. ` : ''}
        {days.get(today) ? `Hôm nay đã ôn ${days.get(today)} lượt.` : 'Hôm nay chưa ôn lượt nào.'}{' '}
        <Link to="/thang">Nhìn lại tháng {Number(today.slice(5, 7))}</Link>
      </p>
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

function Bubble({ x, y, r }: { x: number; y: number; r: number }) {
  const shine = r * 0.64;
  return (
    <>
      <circle className="day" cx={x} cy={y} r={r} />
      <path className="shine" d={`M${x - r * 0.62} ${y - r * 0.12}A${shine} ${shine} 0 0 1 ${x - r * 0.05} ${y - r * 0.63}`} />
    </>
  );
}
