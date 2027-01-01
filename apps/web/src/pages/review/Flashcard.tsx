import { formatInterval, type Grade, GRADE_LABEL, newCard, previewIntervals } from '@lexiflow/core';
import { useMemo, useRef, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { sea } from '../../sea/index.ts';
import { Headword, useKeys } from './parts.tsx';
import { useInkCover } from './useHero.ts';
import type { Session } from './useSession.ts';

const GRADES: readonly Grade[] = [1, 2, 3, 4];

/** Nghĩa bị con mực phun mực che kín. Thử nhớ rồi hãy xua mực đi. */
export function Flashcard({ session }: { session: Session }) {
  const { step, answer, submit } = session;
  const { word, context } = step!.exercise;
  const { cards } = useData();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useInkCover(box, !open);
  const intervals = useMemo(() => previewIntervals(cards.get(word.id) ?? newCard(word.id, word.createdAt), Date.now()), [cards, word]);
  const grade = (g: Grade) => void submit({ grade: g, given: '' }, { next: true });
  useKeys((key) => {
    if (!open) return (key === ' ' || key === 'Enter') && (setOpen(true), true);
    if (key === ' ' || key === 'Enter') return grade(3), true;
    return ['1', '2', '3', '4'].includes(key) && (grade(Number(key) as Grade), true);
  });
  return (
    <div className={`card-face${answer ? ' is-leaving' : ''}`}>
      <Headword word={word} context={context} />
      {/* Máy không chạy được mô phỏng mực thì che bằng một vệt mực vẽ sẵn. */}
      <div ref={box} className={`face-answer${open ? '' : sea.ink ? ' is-hidden' : ' is-hidden is-plain'}`} aria-live="polite" onClick={() => setOpen(true)}>
        {open && (
          <>
            <p className="face-meaning">{word.meaning || 'Bạn chưa ghi nghĩa cho từ này.'}</p>
            {context?.translation && <p className="soft">{context.translation}</p>}
            {word.note && <p className="soft">{word.note}</p>}
          </>
        )}
      </div>
      {open ? (
        <div className="grades" role="group" aria-label="Bạn nhớ tới đâu?">
          {GRADES.map((g) => (
            <button key={g} type="button" className={`grade grade-${g}`} disabled={answer !== null} autoFocus={g === 3} onClick={() => grade(g)}>
              <b>{GRADE_LABEL[g]}</b>
              <span>{formatInterval(intervals[g])}</span>
              <kbd aria-hidden="true">{g}</kbd>
            </button>
          ))}
        </div>
      ) : (
        <div className="grades">
          <button type="button" className="reveal" autoFocus onClick={() => setOpen(true)}>
            Xua mực đi <kbd aria-hidden="true">cách</kbd>
          </button>
        </div>
      )}
    </div>
  );
}
