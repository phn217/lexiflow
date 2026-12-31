import { checkAnswer, formatInterval, type Grade, newCard, POS_LABEL, previewIntervals, type Word } from '@lexiflow/core';
import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { inkStyle, Quote, SpeakButton } from '../../ui/words.tsx';
import type { Session } from './useSession.ts';

type Props = { session: Session };

/** Nghe phím tắt; không bắt phím khi đang gõ chữ. */
function useKeys(handler: (key: string) => boolean) {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if ((e.target as HTMLElement).closest('input,textarea,select')) return;
      if ((e.key === ' ' || e.key === 'Enter') && (e.target as HTMLElement).closest('button,a')) return;
      if (latest.current(e.key)) e.preventDefault();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, []);
}

/** Mặt chữ của từ. Nhớ được thì mực chạy lại từ trái sang phải. */
function Ink({ word, strength, inked }: { word: Pick<Word, 'term'>; strength: number; inked: boolean }) {
  return (
    <p className={`ink-term en${word.term.length > 22 ? ' is-long' : ''}${inked ? ' is-inked' : ''}`} lang="en" style={inkStyle(strength)} data-term={word.term}>
      {word.term}
    </p>
  );
}

const GRADES: readonly { grade: Grade; label: string }[] = [
  { grade: 1, label: 'Quên' }, { grade: 2, label: 'Khó' }, { grade: 3, label: 'Nhớ' }, { grade: 4, label: 'Dễ' },
];

export function Flashcard({ session }: Props) {
  const { step, answer, submit } = session;
  const { word, context } = step!.exercise;
  const { cards } = useData();
  const [open, setOpen] = useState(false);
  const intervals = useMemo(() => previewIntervals(cards.get(word.id) ?? newCard(word.id, word.createdAt), Date.now()), [cards, word]);
  const grade = (g: Grade) => void submit({ grade: g, given: '' }, { next: true });
  useKeys((key) => {
    if (!open) return (key === ' ' || key === 'Enter') && (setOpen(true), true);
    if (key === ' ' || key === 'Enter') return grade(3), true;
    return ['1', '2', '3', '4'].includes(key) && (grade(Number(key) as Grade), true);
  });
  return (
    <div className="card-face">
      <Ink word={word} strength={step!.strength} inked={answer !== null && answer.grade > 1} />
      <Sound word={word} />
      {context && (
        <p className="face-sentence en" lang="en">
          <Quote sentence={context.sentence} surface={context.surface} />
        </p>
      )}
      {open ? (
        <>
          <Meaning word={word} translation={context?.translation} />
          <div className="grades" role="group" aria-label="Bạn nhớ tới đâu?">
            {GRADES.map(({ grade: g, label }) => (
              <button key={g} type="button" className={`grade grade-${g}`} disabled={answer !== null} onClick={() => grade(g)}>
                <b>{label}</b>
                <small>{formatInterval(intervals[g])}</small>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="face-action">
          <button type="button" className="btn btn-ink btn-big" autoFocus onClick={() => setOpen(true)}>
            Xem nghĩa
          </button>
          <p className="soft">Thử nhớ nghĩa trước rồi hãy mở.</p>
        </div>
      )}
    </div>
  );
}

export function Choice({ session }: Props) {
  const { step, answer, submit } = session;
  const { word, context, options } = step!.exercise;
  const pick = (id: string) => void submit({ grade: id === word.id ? 3 : 1, given: id }, id === word.id ? {} : { confusedWith: id });
  useKeys((key) => {
    const option = options[Number(key) - 1];
    return !answer && !!option && (pick(option.id), true);
  });
  const wrong = answer && answer.given !== word.id ? options.find((o) => o.id === answer.given) : null;
  return (
    <div className="card-face">
      <Ink word={word} strength={step!.strength} inked={answer !== null && answer.grade > 1} />
      <Sound word={word} />
      {context && (
        <p className="face-sentence en" lang="en">
          <Quote sentence={context.sentence} surface={context.surface} />
        </p>
      )}
      <ol className="options" aria-label="Chọn nghĩa đúng">
        {options.map((o, i) => (
          <li key={o.id}>
            <button type="button" disabled={answer !== null} className={answer ? (o.id === word.id ? 'is-right' : o.id === answer.given ? 'is-wrong' : '') : ''} onClick={() => pick(o.id)}>
              <kbd aria-hidden="true">{i + 1}</kbd> <span>{o.meaning}</span>
            </button>
          </li>
        ))}
      </ol>
      {answer && (
        <Result session={session} right={!wrong}>
          {wrong && (
            <>
              “{wrong.meaning}” là nghĩa của <b className="en" lang="en">{wrong.term}</b>.
            </>
          )}
        </Result>
      )}
    </div>
  );
}

export function Cloze({ session }: Props) {
  const { step } = session;
  const { word, cloze, context } = step!.exercise;
  return (
    <Typed session={session} accepted={[cloze!.answer, word.term]} answerShown={cloze!.answer}>
      {(field) => (
        <>
          <p className="cloze-sentence en" lang="en">
            {cloze!.before}
            {field}
            {cloze!.after}
          </p>
          <p className="cloze-hint">
            {word.meaning} <span className="soft">{word.pos && POS_LABEL[word.pos]}</span>
          </p>
          {context?.translation && session.answer && <p className="soft">{context.translation}</p>}
        </>
      )}
    </Typed>
  );
}

export function TypeIt({ session }: Props) {
  const { word, context } = session.step!.exercise;
  return (
    <Typed session={session} accepted={[word.term]} answerShown={word.term}>
      {(field) => (
        <>
          <p className="type-meaning">{word.meaning}</p>
          <p className="soft">{word.pos && POS_LABEL[word.pos]}</p>
          <p className="type-field en">{field}</p>
          {context?.translation && <p className="soft">{context.translation}</p>}
        </>
      )}
    </Typed>
  );
}

function Typed({ session, accepted, answerShown, children }: Props & { accepted: readonly string[]; answerShown: string; children(field: ReactNode): ReactNode }) {
  const { step, answer, submit, regrade } = session;
  const { word } = step!.exercise;
  const [text, setText] = useState('');
  const [hint, setHint] = useState(0);
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (answer || !text.trim()) return;
    const check = checkAnswer(text, accepted);
    const grade: Grade = check === 'wrong' ? 1 : hint ? 2 : 3;
    void submit({ grade, given: text.trim(), ...(check === 'typo' ? { note: `Gần đúng, viết chuẩn là “${answerShown}”.` } : {}) });
  };
  const field = (
    <input
      className={`blank${answer ? (answer.grade > 1 ? ' is-right' : ' is-wrong') : ''}`}
      style={{ width: `${Math.max(6, answerShown.length + 2)}ch` }}
      value={answer ? answerShown : text}
      readOnly={answer !== null}
      autoFocus
      aria-label="Gõ từ còn thiếu"
      placeholder={hint ? `${answerShown.slice(0, hint)}…` : ''}
      autoCapitalize="none"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      onChange={(e) => setText(e.target.value)}
    />
  );
  return (
    <form className="card-face" onSubmit={send}>
      {children(field)}
      {answer ? (
        <>
          <Ink word={word} strength={step!.strength} inked={answer.grade > 1} />
          <Sound word={word} />
          <Result session={session} right={answer.grade > 1}>
            {answer.grade === 1 && (
              <>
                Bạn gõ “{answer.given}”.{' '}
                {answer.given !== '…' && (
                  <button type="button" className="link" onClick={() => void regrade(3)}>
                    Từ này cũng hợp mà
                  </button>
                )}
              </>
            )}
            {answer.note}
          </Result>
        </>
      ) : (
        <div className="row face-action">
          <button type="submit" className="btn btn-ink btn-big" disabled={!text.trim()}>
            Kiểm tra
          </button>
          <button type="button" className="btn btn-big" disabled={hint >= Math.min(3, answerShown.length - 1)} onClick={() => setHint(hint + 1)}>
            {hint ? 'Thêm chữ nữa' : 'Gợi ý chữ đầu'}
          </button>
          <button type="button" className="link" onClick={() => void submit({ grade: 1, given: '…' })}>
            Chịu, xem đáp án
          </button>
        </div>
      )}
    </form>
  );
}

function Sound({ word }: { word: Word }) {
  return (
    <p className="face-sound soft">
      {word.ipa && <span className="ipa">{word.ipa}</span>}
      <SpeakButton text={word.term} />
    </p>
  );
}

function Meaning({ word, translation }: { word: Word; translation: string | undefined }) {
  return (
    <div className="face-meaning">
      <p>
        {word.meaning || 'Bạn chưa ghi nghĩa cho từ này.'} <span className="soft">{word.pos && POS_LABEL[word.pos]}</span>
      </p>
      {translation && <p className="soft">{translation}</p>}
      {word.note && <p className="notice">{word.note}</p>}
    </div>
  );
}

function Result({ session, right, children }: Props & { right: boolean; children: ReactNode }) {
  const { step, proceed } = session;
  const { cards } = useData();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  const card = cards.get(step!.id);
  return (
    <div className={`result${right ? '' : ' is-miss'}`} role="status">
      <p>
        <b>{right ? 'Đúng.' : 'Chưa nhớ.'}</b> {children}
        {card && <span className="soft"> {right ? `Ôn lại sau ${formatInterval(card.due - Date.now())}.` : 'Từ này sẽ quay lại trong lượt này.'}</span>}
      </p>
      <button ref={button} type="button" className="btn btn-ink btn-big" onClick={() => void proceed()}>
        Tiếp
      </button>
    </div>
  );
}
