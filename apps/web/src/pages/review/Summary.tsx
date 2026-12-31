import { useMemo, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { Link, wordPath } from '../../app/router.tsx';
import { CompareDialog } from '../../ui/CompareDialog.tsx';
import { inkStyle, percent, whenText } from '../../ui/words.tsx';
import type { Session } from './useSession.ts';

export function Summary({ session }: { session: Session }) {
  const { byId, words, now } = useData();
  const { done, startedAt } = session;
  const [finishedAt] = useState(Date.now);
  const [compare, setCompare] = useState<[WordView, WordView] | null>(null);
  // Tính theo lần trả lời đầu tiên của mỗi từ trong lượt, lần lặp lại chỉ là luyện thêm.
  const first = useMemo(() => new Map(done.toReversed().map((d) => [d.id, d])), [done]);
  const list = [...first.values()].toReversed();
  const right = list.filter((d) => d.grade > 1).length;
  const minutes = Math.max(1, Math.round((finishedAt - startedAt) / 60_000));
  const next = words.filter((w) => w.card && !w.known && w.card.due > now).sort((a, b) => a.card!.due - b.card!.due)[0];
  const confused = done.find((d) => d.confusedWith && byId.has(d.confusedWith) && byId.has(d.id));
  return (
    <section className="summary">
      <h1>{right === list.length ? `Đã tô lại ${list.length} từ` : `Tô lại được ${right} trong ${list.length} từ`}</h1>
      <p className="ink-words en" lang="en">
        {list.map((d) => {
          const w = byId.get(d.id);
          return (
            w && (
              <span key={d.id}>
                <Link to={wordPath(d.id)} style={inkStyle(d.grade > 1 ? 1 : 0.4)} title={w.meaning}>
                  {w.term}
                </Link>{' '}
              </span>
            )
          );
        })}
      </p>
      <p className="lede">
        {minutes} phút, nhớ đúng {percent(right / list.length)} ngay lần đầu.{' '}
        {next && `Từ kế tiếp cần ôn là ${next.term}, ${whenText(next.card!.due, now)}.`}
      </p>
      {confused && (
        <p className="notice summary-confused">
          Bạn vừa nhầm <b className="en">{byId.get(confused.id)!.term}</b> với <b className="en">{byId.get(confused.confusedWith)!.term}</b>.{' '}
          <button type="button" className="link" onClick={() => setCompare([byId.get(confused.id)!, byId.get(confused.confusedWith)!])}>
            So sánh hai từ
          </button>
        </p>
      )}
      <div className="row">
        <Link to="/" className="btn btn-ink btn-big">
          Xong
        </Link>
        <Link to="/gia-su/truyen" className="btn btn-big">
          Đọc một truyện có những từ này
        </Link>
      </div>
      {compare && <CompareDialog a={compare[0]} b={compare[1]} onClose={() => setCompare(null)} />}
    </section>
  );
}
