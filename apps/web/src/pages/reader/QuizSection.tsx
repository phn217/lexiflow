import type { Coverage, ReadingDoc } from '@lexiflow/core';
import type { Quiz } from '@lexiflow/core/ai.ts';
import { useState } from 'react';
import { useAi, useData } from '../../app/data.tsx';
import { ai } from '../../app/services.ts';
import { useAsync } from '../../ui/useAsync.ts';
import { localQuiz } from './localQuiz.ts';

const MAX_PASSAGE = 7600;

/** Bài quá dài thì hỏi phần đầu, cắt ở cuối câu. */
function passageOf(text: string): string {
  if (text.length <= MAX_PASSAGE) return text;
  const cut = text.slice(0, MAX_PASSAGE);
  return cut.slice(0, Math.max(cut.lastIndexOf('. ') + 1, MAX_PASSAGE - 400));
}

export function QuizSection({ doc, coverage }: { doc: ReadingDoc; coverage: Coverage | null }) {
  const hasAi = useAi();
  const { preferences } = useData();
  const { state, run } = useAsync(async (kind: 'ai' | 'local') => ({
    kind,
    quiz: kind === 'ai' ? await ai.quiz({ title: doc.title, passage: passageOf(doc.text), level: preferences.level }) : await localQuiz(doc.text, coverage!),
  }));
  if (!coverage || coverage.running < 60 || hasAi === null) return null;
  return (
    <section className="quiz">
      <h2>Hiểu tới đâu?</h2>
      {state.step !== 'done' && (
        <div className="row">
          <button type="button" className="btn btn-main" disabled={state.step === 'loading'} onClick={() => void run(hasAi ? 'ai' : 'local')}>
            {state.step === 'loading' ? 'Đang soạn câu hỏi…' : hasAi ? 'Nhờ AI hỏi về bài này' : 'Làm 5 câu điền từ'}
          </button>
          {hasAi && (
            <button type="button" className="btn" disabled={state.step === 'loading'} onClick={() => void run('local')}>
              Điền từ, không cần AI
            </button>
          )}
        </div>
      )}
      {state.step === 'failed' && <p className="error" role="alert">{state.message}</p>}
      {state.step === 'done' &&
        (state.value.quiz.questions.length ? (
          <Questions quiz={state.value.quiz} ai={state.value.kind === 'ai'} onAgain={() => void run(state.value.kind)} />
        ) : (
          <p className="soft">Bài này toàn từ quen, không có gì đáng hỏi.</p>
        ))}
    </section>
  );
}

function Questions({ quiz, ai: byAi, onAgain }: { quiz: Quiz; ai: boolean; onAgain(): void }) {
  const [given, setGiven] = useState<Record<number, number>>({});
  const answered = Object.keys(given).length;
  const right = quiz.questions.filter((q, i) => given[i] === q.answer).length;
  return (
    <>
      <p className="origin">{byAi ? 'AI soạn câu hỏi từ bài này. Mỗi đáp án kèm câu làm chứng trong bài.' : 'Câu hỏi tạo ngay trên máy từ các câu trong bài.'}</p>
      <ol className="questions">
        {quiz.questions.map((q, i) => (
          <li key={i}>
            <p className="en" lang="en">{q.question}</p>
            <div className="question-options" role="group" aria-label="Chọn một đáp án">
              {q.options.map((option, n) => (
                <button key={n} type="button" lang="en" disabled={given[i] !== undefined} className={given[i] === undefined ? '' : n === q.answer ? 'is-right' : n === given[i] ? 'is-wrong' : ''} onClick={() => setGiven({ ...given, [i]: n })}>
                  {option}
                </button>
              ))}
            </div>
            {given[i] !== undefined && (
              <div className="question-why" role="status">
                <p>
                  <b>{given[i] === q.answer ? 'Đúng.' : 'Chưa đúng.'}</b> {q.why_vi}
                </p>
                {q.evidence && <p className="en" lang="en">“{q.evidence}”</p>}
              </div>
            )}
          </li>
        ))}
      </ol>
      {answered === quiz.questions.length && (
        <p role="status">
          Đúng {right}/{quiz.questions.length} câu.{' '}
          {!byAi && (
            <button type="button" className="link" onClick={() => (setGiven({}), onAgain())}>
              Làm bộ khác
            </button>
          )}
        </p>
      )}
    </>
  );
}
