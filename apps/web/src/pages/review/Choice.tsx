import { Headword, Result, useKeys } from './parts.tsx';
import type { Session } from './useSession.ts';

/** Bốn nghĩa, chọn một. Nghĩa nhiễu lấy từ những từ dễ lẫn trong chính kho của người học. */
export function Choice({ session }: { session: Session }) {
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
      <Headword word={word} context={context} />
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
