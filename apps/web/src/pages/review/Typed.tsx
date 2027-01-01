import { checkAnswer, type Grade, POS_LABEL } from '@lexiflow/core';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Headword, Result } from './parts.tsx';
import type { Session } from './useSession.ts';

/** Điền vào đúng câu người học đã gặp. */
export function Cloze({ session }: { session: Session }) {
  const { word, cloze, context } = session.step!.exercise;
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

/** Nhìn nghĩa, gõ ra từ. */
export function TypeIt({ session }: { session: Session }) {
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

function Typed({ session, accepted, answerShown, children }: { session: Session; accepted: readonly string[]; answerShown: string; children(field: ReactNode): ReactNode }) {
  const { step, answer, submit, regrade } = session;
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
      <div className="typed">{children(field)}</div>
      {answer ? (
        <>
          <Headword word={step!.exercise.word} />
          <Result session={session} right={answer.grade > 1}>
            {answer.grade === 1 && answer.given !== '…' && (
              <>
                Bạn gõ “{answer.given}”.{' '}
                <button type="button" className="link" onClick={() => void regrade(3)}>
                  Từ này cũng hợp mà
                </button>
              </>
            )}
            {answer.note}
          </Result>
        </>
      ) : (
        <div className="row typed-actions">
          <button type="submit" className="btn btn-main btn-big" disabled={!text.trim()}>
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
