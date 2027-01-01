import type { CSSProperties } from 'react';
import type { Session } from './useSession.ts';

/** Nhiều hơn chừng này thì hạt nhỏ li ti, vẽ một vạch cho gọn. */
const MOST = 60;

/** Chuỗi phao trên đầu trang: mỗi từ một hạt, tô theo lần chấm gần nhất. */
export function Beads({ session: { done, queue, step } }: { session: Session }) {
  const ids = [...new Set([...done.map((d) => d.id), ...queue])];
  const grades = new Map(done.map((d) => [d.id, d.grade]));
  const total = done.length + queue.length;
  const left = new Set(queue).size;
  return (
    <div
      className="beads" style={{ '--n': ids.length } as CSSProperties} role="progressbar" aria-label="Tiến độ lượt ôn"
      aria-valuemin={0} aria-valuemax={total} aria-valuenow={done.length} aria-valuetext={`Còn ${left} từ`}
    >
      {ids.length > MOST ? (
        <>
          <span>
            <b style={{ width: `${(done.length / total) * 100}%` }} />
          </span>
          còn {left}
        </>
      ) : (
        ids.map((id) => <i key={id} className={id === step?.id ? 'now' : grades.has(id) ? `bead-${grades.get(id)}` : undefined} />)
      )}
    </div>
  );
}
