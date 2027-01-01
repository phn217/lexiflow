import { hostOf } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { addDoc } from '../../app/docs.ts';
import { Link, navigate } from '../../app/router.tsx';
import { ai, db } from '../../app/services.ts';
import { Cover } from '../../ui/Cover.tsx';
import { SquidIcon, squidOf } from '../../ui/Squid.tsx';
import { useAsync } from '../../ui/useAsync.ts';
import { sinceText } from '../../ui/words.tsx';
import { Tutor } from './Tutor.tsx';

const PICKED = 8;
const MIN = 3;
const MAX = 15;
const THEMES = ['Một đêm ở thư viện', 'Chuyến tàu trễ giờ', 'Phỏng vấn xin việc đầu tiên', 'Con mèo của người hàng xóm'];

/** Từ sắp quên lên trước, rồi tới từ đang học và từ mới. */
function candidates(words: readonly WordView[]): WordView[] {
  const order = { fading: 0, learning: 1, new: 2, mastered: 3, known: 4 };
  return words.filter((w) => w.kind !== 'sentence' && !w.known).sort((a, b) => order[a.status] - order[b.status] || a.strength - b.strength || b.createdAt - a.createdAt);
}

export function StoryTab({ ai: hasAi }: { ai: boolean }) {
  const { words, preferences, now } = useData();
  const pool = useMemo(() => candidates(words).slice(0, 24), [words]);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(pool.slice(0, PICKED).map((w) => w.id)));
  const [theme, setTheme] = useState('');
  const stories = useLiveQuery(() => db.docs.orderBy('openedAt').reverse().filter((d) => d.kind === 'story').toArray());
  const picked = pool.filter((w) => chosen.has(w.id));

  const { state, run } = useAsync(async () => {
    const story = await ai.story({ words: picked.map((w) => ({ term: w.term, meaning: w.meaning })), level: preferences.level, theme });
    navigate(`/doc/${await addDoc({ title: story.title, text: story.paragraphs.join('\n\n'), kind: 'story', targetWords: picked.map((w) => w.id) })}`);
  });
  const sheet = async () => {
    const lines = picked.flatMap((w) => {
      const c = w.contexts.find((x) => x.sentence);
      return c ? [c.sentence + (hostOf(c.url) ? ` (${hostOf(c.url)})` : '')] : [];
    });
    navigate(`/doc/${await addDoc({ title: `Câu cũ của bạn, ${new Date(now).toLocaleDateString('vi')}`, text: lines.join('\n\n'), kind: 'story', targetWords: picked.map((w) => w.id) })}`);
  };
  const toggle = (id: string) => setChosen((old) => (old.has(id) ? new Set([...old].filter((x) => x !== id)) : old.size < MAX ? new Set(old).add(id) : old));

  if (pool.length < MIN) {
    return (
      <>
        <Tutor>Cần ít nhất {MIN} từ đã lưu để viết thành truyện.</Tutor>
        <p>
          <Link to="/doc" className="btn btn-main btn-big">
            Mở một bài để nhặt từ
          </Link>
        </p>
      </>
    );
  }
  const ready = picked.length >= MIN;
  const quoted = picked.filter((w) => w.contexts.some((c) => c.sentence)).length;
  return (
    <>
      <Tutor mood={state.step === 'loading' ? 'busy' : 'ready'}>
        {hasAi ? 'Gặp lại từ sắp quên trong một câu chuyện mới dễ nhớ hơn là lật thẻ thêm lần nữa.' : 'Chưa nối AI nên chưa viết được truyện mới. Mực ghép lại chính những câu bạn từng gặp thành một phiếu đọc.'}
      </Tutor>
      <div className="panel story">
        <fieldset className="story-words">
          <legend>
            Dùng những từ này <span className="soft num">{picked.length}/{MAX}</span>
          </legend>
          {pool.map((w) => (
            <label key={w.id} className="en" lang="en" title={w.meaning}>
              <input type="checkbox" className="sr-only" checked={chosen.has(w.id)} disabled={!chosen.has(w.id) && chosen.size >= MAX} onChange={() => toggle(w.id)} />
              <SquidIcon {...squidOf(w)} size={30} /> {w.term}
            </label>
          ))}
        </fieldset>
        {hasAi ? (
          <>
            <label className="field">
              <span>Chuyện về gì</span>
              <input className="input" value={theme} maxLength={200} placeholder="Để trống thì AI tự chọn" list="story-themes" onChange={(e) => setTheme(e.target.value)} />
              <datalist id="story-themes">
                {THEMES.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </label>
            <div className="row">
              <button type="button" className="btn btn-main btn-big" disabled={!ready || state.step === 'loading'} onClick={() => void run()}>
                {state.step === 'loading' ? 'AI đang viết…' : 'Viết truyện'}
              </button>
              <span className="soft">
                Viết ở mức {preferences.level}. <Link to="/cai-dat" query={{ muc: 'hoc' }}>Đổi mức</Link>
              </span>
            </div>
            {state.step === 'failed' && <p className="error" role="alert">{state.message}</p>}
          </>
        ) : (
          <div className="row">
            <button type="button" className="btn btn-main btn-big" disabled={!quoted} onClick={() => void sheet()}>
              Ghép phiếu đọc từ {quoted} câu cũ
            </button>
            <Link to="/cai-dat" query={{ muc: 'ai' }}>
              Nối AI để có truyện mới
            </Link>
          </div>
        )}
      </div>
      {stories && stories.length > 0 && (
        <section className="section">
          <h2>Đã đọc</h2>
          <ul className="docs">
            {stories.slice(0, 12).map((d) => (
              <li key={d.id} className="panel doc-card">
                <Cover title={d.title} />
                <Link to={`/doc/${d.id}`} className="doc-title en">
                  {d.title}
                </Link>
                <span className="soft">{sinceText(d.openedAt, now)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
