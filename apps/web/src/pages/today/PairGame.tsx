import { type Cloze, confusedPairs, makeCloze } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { db } from '../../app/services.ts';
import { CompareDialog } from '../../ui/CompareDialog.tsx';
import { SquidIcon, squidOf } from '../../ui/Squid.tsx';

type Pair = [WordView, WordView];
interface Round {
  pair: Pair;
  right: WordView;
  cloze: Cloze;
}

/** Trò điền từ với những cặp hay lẫn, lấy đúng câu người học đã gặp. */
export function PairGame() {
  const { words, byId } = useData();
  const reviews = useLiveQuery(() => db.reviews.filter((r) => !r.deleted && r.confusedWith !== '').toArray(), [], []);
  const pairs = useMemo(
    () => confusedPairs(words, reviews).slice(0, 5).map((p) => ({ pair: [byId.get(p.a)!, byId.get(p.b)!] as Pair, mistakes: p.mistakes })),
    [words, byId, reviews],
  );
  const rounds = useMemo(() => pairs.flatMap(({ pair }) => roundsOf(pair)), [pairs]);
  const [turn, setTurn] = useState(0);
  const [comparing, setComparing] = useState<Pair | null>(null);
  const round = rounds[turn % rounds.length];
  const others = pairs.filter(({ pair }) => pair !== round?.pair).slice(0, 3);
  return (
    <section className="panel pair">
      <h2>Hai từ dễ lẫn</h2>
      {round && <Question key={turn} round={round} more={rounds.length > 1} onNext={() => setTurn(turn + 1)} onCompare={() => setComparing(round.pair)} />}
      {!pairs.length && <p className="soft">Chưa có cặp nào. Khi bạn chọn nhầm lúc ôn, hoặc lưu hai từ nhìn giống nhau, chúng sẽ hiện ở đây để bạn phân biệt.</p>}
      {others.length > 0 && (
        <ul className="pair-others">
          {others.map(({ pair, mistakes }) => (
            <li key={pair[0].id + pair[1].id}>
              <button type="button" className="link en" lang="en" onClick={() => setComparing(pair)}>
                {pair[0].term} / {pair[1].term}
              </button>
              <span className="soft">{mistakes ? `đã nhầm ${mistakes} lần` : 'mặt chữ gần giống'}</span>
            </li>
          ))}
        </ul>
      )}
      {comparing && <CompareDialog a={comparing[0]} b={comparing[1]} onClose={() => setComparing(null)} />}
    </section>
  );
}

function roundsOf(pair: Pair): Round[] {
  return pair.flatMap((right) => {
    const cloze = right.contexts.map(makeCloze).find(Boolean);
    return cloze ? [{ pair, right, cloze }] : [];
  });
}

function Question({ round: { pair, right, cloze }, more, onNext, onCompare }: { round: Round; more: boolean; onNext(): void; onCompare(): void }) {
  const [picked, setPicked] = useState<WordView | null>(null);
  return (
    <>
      <p className="pair-blank en" lang="en">
        {cloze.before}
        {picked ? <mark>{cloze.answer}</mark> : <u aria-label="chỗ trống">{'\u2003'.repeat(3)}</u>}
        {cloze.after}
      </p>
      <div className="pair-choices">
        {pair.map((word) => (
          <button key={word.id} type="button" className={picked && (word === right ? 'right' : word === picked ? 'wrong' : '') || undefined} disabled={picked !== null} onClick={() => setPicked(word)}>
            <SquidIcon {...squidOf(word)} size={96} />
            <b className="en" lang="en">{word.term}</b>
          </button>
        ))}
      </div>
      <p className="pair-verdict" role="status">
        {!picked ? 'Chọn từ điền vào chỗ trống.' : (
          <>
            {picked === right ? 'Đúng rồi.' : `Nhầm: ${picked.term} là ${picked.meaning}.`} <b lang="en">{right.term}</b> là {right.meaning}.
          </>
        )}
      </p>
      <p className="row">
        {picked && more && (
          <button type="button" className="link" onClick={onNext}>
            Câu khác
          </button>
        )}
        <button type="button" className="link" onClick={onCompare}>
          So sánh hai từ
        </button>
      </p>
    </>
  );
}
