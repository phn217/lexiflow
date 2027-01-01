import { type Grade, lemmaCandidates, tokenize } from '@lexiflow/core';
import { type CSSProperties, useMemo, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { Link } from '../../app/router.tsx';
import { ai, library } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';
import { LiveSquid, squidOf } from '../../ui/Squid.tsx';
import { useAsync } from '../../ui/useAsync.ts';
import { posLabel, Quote, SpeakButton } from '../../ui/words.tsx';
import { type Mood, Tutor } from './Tutor.tsx';

const VERDICT = { natural: 'Tự nhiên', understandable: 'Hiểu được, còn chỗ sửa', wrong: 'Dùng sai từ này' } as const;
const GRADE: Record<keyof typeof VERDICT, Grade> = { natural: 3, understandable: 2, wrong: 1 };
const MOOD: Record<keyof typeof VERDICT, Mood> = { natural: 'glad', understandable: 'ready', wrong: 'sorry' };

/** Dạng chữ của từ đang luyện xuất hiện trong câu, hoặc null nếu câu chưa dùng từ đó. */
function usedForm(sentence: string, term: string): string | null {
  const tokens = tokenize(sentence);
  const parts = term.toLowerCase().split(' ');
  for (let i = 0; i + parts.length <= tokens.length; i++) {
    const slice = tokens.slice(i, i + parts.length);
    if (slice.every((t, n) => t.text.toLowerCase() === parts[n] || lemmaCandidates(t.text).includes(parts[n]!))) return sentence.slice(slice[0]!.start, slice.at(-1)!.end);
  }
  return null;
}

export function SentenceTab({ ai: hasAi }: { ai: boolean }) {
  const { words } = useData();
  const pool = useMemo(() => words.filter((w) => w.kind !== 'sentence' && !w.known && w.meaning).sort((a, b) => a.strength - b.strength || b.createdAt - a.createdAt).map((w) => w.id), []);
  const [at, setAt] = useState(0);
  const word = words.find((w) => w.id === pool[at % Math.max(1, pool.length)]);
  if (!word) {
    return (
      <>
        <Tutor>Lưu vài từ kèm nghĩa trước đã, rồi quay lại đây tập dùng chúng.</Tutor>
        <p>
          <Link to="/doc" className="btn btn-main btn-big">
            Mở một bài để nhặt từ
          </Link>
        </p>
      </>
    );
  }
  return <Practice key={`${word.id}-${at}`} word={word} hasAi={hasAi} onNext={() => setAt(at + 1)} />;
}

function Practice({ word, hasAi, onNext }: { word: WordView; hasAi: boolean; onNext(): void }) {
  const [text, setText] = useState('');
  const [hint, setHint] = useState('');
  const [checking, setChecking] = useState(false);
  const [saved, setSaved] = useState(false);
  const { state, run } = useAsync(async () => {
    const result = await ai.grade({ term: word.term, meaning: word.meaning, sentence: text.trim() });
    await library.review(word.id, GRADE[result.verdict], 'produce');
    return result;
  });
  const source = word.contexts.find((c) => c.sentence);
  const form = usedForm(text, word.term);
  const submit = () => {
    if (!form) return setHint(`Câu chưa có từ “${word.term}”. Chia động từ hay thêm s, ed, ing đều được.`);
    if (tokenize(text).length < 4) return setHint('Viết dài hơn một chút, ít nhất 4 từ, để thấy rõ cách dùng.');
    setHint('');
    if (hasAi) void run();
    else setChecking(true);
  };
  const selfGrade = async (grade: Grade) => {
    await library.review(word.id, grade, 'produce');
    toast(grade === 1 ? 'Mực sẽ hỏi lại từ này sớm.' : 'Đã ghi vào lịch ôn.');
    onNext();
  };
  const keep = async (sentence: string) => {
    await library.save({ term: word.term, meaning: word.meaning, surface: usedForm(sentence, word.term) ?? word.term, sentence, title: 'Câu bạn tự viết', url: '' });
    setSaved(true);
    toast('Đã thêm câu này vào từ trong kho.');
  };
  const done = checking || state.step === 'done';
  const longest = Math.max(...word.term.split(/\s/).map((part) => part.length));
  const mood = state.step === 'loading' ? 'busy' : state.step === 'done' ? MOOD[state.value.verdict] : 'ready';
  return (
    <>
      <Tutor mood={mood}>{state.step === 'done' ? `${VERDICT[state.value.verdict]}.` : 'Kể chuyện của chính bạn thì nhớ lâu hơn chép một câu mẫu.'}</Tutor>
      <div className="panel practice">
        <header className="practice-head">
          <LiveSquid {...squidOf(word)} size={104} />
          <h2 className="practice-word en" lang="en" style={{ '--letters': longest } as CSSProperties}>
            {word.term}
          </h2>
          <div className="practice-say">
            <span className="ipa">{word.ipa}</span>
            <SpeakButton text={word.term} />
          </div>
          <p>
            {word.meaning} <span className="soft">{posLabel(word)}</span>
          </p>
        </header>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label className="field">
            <span>Viết một câu có từ này, về chuyện của chính bạn</span>
            <textarea className="input en" lang="en" rows={2} maxLength={600} value={text} readOnly={done} onChange={(e) => (setText(e.target.value), setHint(''))} />
          </label>
          {hint && <p className="error" role="alert">{hint}</p>}
          {!done && (
            <div className="row">
              <button type="submit" className="btn btn-main" disabled={!text.trim() || state.step === 'loading'}>
                {state.step === 'loading' ? 'AI đang đọc câu…' : hasAi ? 'Nhờ AI chấm' : 'So với câu gốc'}
              </button>
              <button type="button" className="btn" onClick={onNext}>
                Từ khác
              </button>
            </div>
          )}
        </form>
        {state.step === 'failed' && <p className="error" role="alert">{state.message}</p>}
        {state.step === 'done' && (
          <div className="stack practice-result" role="status">
            <h3>{VERDICT[state.value.verdict]}</h3>
            <p>{state.value.feedback_vi}</p>
            {state.value.corrected && state.value.corrected.trim() !== text.trim() && (
              <p>
                Sửa lại: <span className="en" lang="en">{state.value.corrected}</span>
              </p>
            )}
            {state.value.better && (
              <p>
                Hay hơn nữa: <span className="en" lang="en">{state.value.better}</span>
              </p>
            )}
            <p className="origin">AI chấm. Kết quả đã tính vào lịch ôn của từ này.</p>
            <div className="row">
              <button type="button" className="btn btn-main" onClick={onNext}>
                Từ tiếp theo
              </button>
              <button type="button" className="btn" disabled={saved} onClick={() => void keep((state.value.verdict === 'natural' ? text : state.value.corrected || text).trim())}>
                {saved ? 'Đã giữ câu này' : 'Giữ câu này trong kho'}
              </button>
            </div>
          </div>
        )}
        {checking && (
          <div className="stack practice-result">
            <h3>So với cách từ này được dùng thật</h3>
            {source ? (
              <p className="en" lang="en">
                <Quote sentence={source.sentence} surface={source.surface} />
              </p>
            ) : (
              <p className="soft">Từ này chưa có câu gốc nào trong kho.</p>
            )}
            <p>Từ đứng ở vị trí giống nhau không, đi với giới từ nào, và nghĩa trong câu của bạn có đúng là “{word.meaning}” không?</p>
            <p className="origin">Bạn tự chấm vì chưa nối AI. Kết quả tính vào lịch ôn.</p>
            <div className="row">
              <button type="button" className="btn" onClick={() => void selfGrade(1)}>
                Dùng sai
              </button>
              <button type="button" className="btn" onClick={() => void selfGrade(2)}>
                Chưa chắc
              </button>
              <button type="button" className="btn btn-main" onClick={() => void selfGrade(3)}>
                Dùng đúng
              </button>
              <button type="button" className="link" disabled={saved} onClick={() => void keep(text.trim())}>
                {saved ? 'Đã giữ câu này' : 'Giữ câu này trong kho'}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
