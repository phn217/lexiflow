import { posLabel, Quote, SpeakButton } from './words.tsx';
import { useAi, type WordView } from '../app/data.tsx';
import { ai } from '../app/services.ts';
import { Dialog } from './Dialog.tsx';
import { useAsync } from './useAsync.ts';
import { useState } from 'react';

/** Đặt hai từ dễ nhầm cạnh nhau, mỗi từ kèm câu người học đã gặp thật. */
export function CompareDialog({ a, b, onClose }: { a: WordView; b: WordView; onClose(): void }) {
  const hasAi = useAi();
  const { state, run } = useAsync(() => ai.compare({ a: a.term, b: b.term }));
  return (
    <Dialog title={`${a.term} và ${b.term}`} onClose={onClose}>
      <div className="compare">
        {[a, b].map((w) => (
          <div key={w.id}>
            <h3 className="en" lang="en">
              {w.term} <SpeakButton text={w.term} />
            </h3>
            <p>
              {w.meaning || 'Chưa ghi nghĩa'} <span className="soft">{posLabel(w)}</span>
            </p>
            {w.contexts[0] && (
              <p className="en compare-quote" lang="en">
                <Quote sentence={w.contexts[0].sentence} surface={w.contexts[0].surface} />
              </p>
            )}
          </div>
        ))}
      </div>
      {hasAi && state.step !== 'done' && (
        <p className="compare-ask">
          <button type="button" className="btn" disabled={state.step === 'loading'} onClick={() => void run()}>
            {state.step === 'loading' ? 'AI đang so sánh…' : 'Hỏi AI khác nhau chỗ nào'}
          </button>
        </p>
      )}
      {state.step === 'failed' && <p className="error" role="alert">{state.message}</p>}
      {state.step === 'done' && (
        <div className="stack compare-ai">
          <p>
            <strong>{state.value.summary_vi}</strong>
          </p>
          {([['a', a], ['b', b]] as const).map(([key, w]) => (
            <p key={key}>
              <span className="en" lang="en">{w.term}</span>: {state.value[key].when_vi}{' '}
              <span className="en" lang="en">{state.value[key].example}</span> <span className="soft">{state.value[key].example_vi}</span>
            </p>
          ))}
          <p>{state.value.tip_vi}</p>
          <Check sentence={state.value.check.sentence} answer={state.value.check.answer} terms={{ a: a.term, b: b.term }} />
          <p className="origin">AI viết phần so sánh này.</p>
        </div>
      )}
    </Dialog>
  );
}

function Check({ sentence, answer, terms }: { sentence: string; answer: 'a' | 'b'; terms: Record<'a' | 'b', string> }) {
  const [picked, setPicked] = useState<'a' | 'b' | null>(null);
  return (
    <div className="compare-check">
      <p className="en" lang="en">{sentence}</p>
      <div className="row">
        {(['a', 'b'] as const).map((key) => (
          <button key={key} type="button" className={`btn btn-small ${picked && key === answer ? 'is-right' : ''}`} disabled={picked !== null} onClick={() => setPicked(key)}>
            {terms[key]}
          </button>
        ))}
        {picked && <span role="status">{picked === answer ? 'Đúng rồi.' : `Chưa đúng, phải là ${terms[answer]}.`}</span>}
      </div>
    </div>
  );
}
