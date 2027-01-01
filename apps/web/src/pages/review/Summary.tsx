import type { Skin } from '@lexiflow/design/squid.ts';
import { useEffect, useMemo, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { Link, wordPath } from '../../app/router.tsx';
import { sea } from '../../sea/index.ts';
import { CompareDialog } from '../../ui/CompareDialog.tsx';
import { SquidIcon, squidOf } from '../../ui/Squid.tsx';
import { percent, whenText } from '../../ui/words.tsx';
import { Finish } from './Finish.tsx';
import type { Session } from './useSession.ts';

/** Bao nhiêu con nhảy lên ăn mừng trước khi biển lặng lại. */
const LEAPS = 40;

export function Summary({ session }: { session: Session }) {
  const { byId, words, now } = useData();
  const { done, startedAt } = session;
  const [finishedAt] = useState(Date.now);
  const [compare, setCompare] = useState<[WordView, WordView] | null>(null);
  // Tính theo lần trả lời đầu tiên của mỗi từ trong lượt, lần lặp lại chỉ là luyện thêm.
  const first = useMemo(() => [...new Map(done.toReversed().map((d) => [d.id, d])).values()].toReversed().filter((d) => byId.has(d.id)), [done, byId]);
  const caught = first.filter((d) => d.grade > 1);
  const missed = first.filter((d) => d.grade === 1);
  const minutes = Math.max(1, Math.round((finishedAt - startedAt) / 60_000));
  const next = words.filter((w) => w.card && !w.known && w.card.due > now).sort((a, b) => a.card!.due - b.card!.due)[0];
  const confused = done.find((d) => d.confusedWith && byId.has(d.confusedWith) && byId.has(d.id));

  const cheering = caught.length > 0;
  useEffect(() => {
    if (!cheering || !sea.moving) return;
    let left = LEAPS;
    const timer = setInterval(() => (left-- > 0 ? sea.catch.leap(sea, sea.surface) : clearInterval(timer)), 460);
    return () => clearInterval(timer);
  }, [cheering]);

  const list = (title: string, items: typeof first, skin: (grade: number) => Skin) =>
    items.length > 0 && (
      <section>
        <h2>{title}</h2>
        <ul className="summary-words">
          {items.map((d) => {
            const word = byId.get(d.id)!;
            return (
              <li key={d.id}>
                <SquidIcon skin={skin(d.grade)} seed={squidOf(word).seed} size={46} />
                <Link to={wordPath(d.id)} className="en" lang="en">
                  {word.term}
                </Link>
                <span>{word.meaning}</span>
              </li>
            );
          })}
        </ul>
      </section>
    );

  return (
    <Finish
      title={missed.length ? `Kéo được ${caught.length} trong ${first.length} từ` : `Kéo xong ${first.length} từ`}
      lede={
        <>
          {minutes} phút, nhớ đúng {percent(caught.length / Math.max(1, first.length))} ngay lần đầu.{' '}
          {next && `Từ kế tiếp cần ôn là ${next.term}, ${whenText(next.card!.due, now)}.`}
        </>
      }
      actions={
        <>
          <Link to="/" className="btn btn-main">
            Xong
          </Link>
          <Link to="/gia-su/truyen" className="btn btn-sky">
            Đọc một truyện có những từ này
          </Link>
        </>
      }
    >
      {confused && (
        <p className="panel summary-confused">
          Bạn vừa nhầm <b className="en">{byId.get(confused.id)!.term}</b> với <b className="en">{byId.get(confused.confusedWith)!.term}</b>.{' '}
          <button type="button" className="link" onClick={() => setCompare([byId.get(confused.id)!, byId.get(confused.confusedWith)!])}>
            So sánh hai từ
          </button>
        </p>
      )}
      {list('Đã lên thuyền', caught, (grade) => (grade === 2 ? 'learning' : 'mastered'))}
      {list('Còn phải kéo thêm', missed, () => 'fading')}
      {compare && <CompareDialog a={compare[0]} b={compare[1]} onClose={() => setCompare(null)} />}
    </Finish>
  );
}
