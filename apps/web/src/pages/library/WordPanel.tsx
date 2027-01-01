import { CEFR_LEVELS, type CefrLevel, hostOf, type PartOfSpeech, POS_LABEL, TOPICS, topicLabel, type WordContext } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { useAi, useData, type WordView } from '../../app/data.tsx';
import { lookupFrom } from '../../app/popup.ts';
import { Link, navigate } from '../../app/router.tsx';
import { ai, db, dictionary, library } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';
import { useSeaSize } from '../../sea/index.ts';
import { ExplanationView } from '../../ui/Explanation.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { LiveSquid, squidOf } from '../../ui/Squid.tsx';
import { useAsync } from '../../ui/useAsync.ts';
import { percent, Quote, SpeakButton, StatusMark, whenText } from '../../ui/words.tsx';
import { DiveCurve } from './DiveCurve.tsx';

const splitList = (text: string) => [...new Set(text.split(/[,;]/).map((t) => t.trim()).filter(Boolean))];

/** Mọi thứ về một từ. Đầu khung là lát nước, con mực mang từ ấy thò lên khỏi mép. */
export function WordPanel({ word, closeQuery }: { word: WordView; closeQuery: Record<string, string> }) {
  const { phone } = useSeaSize();
  const save = (patch: Parameters<typeof library.update>[1]) => void library.update(word.id, patch);
  const remove = async () => {
    await library.remove([word.id]);
    navigate('/kho', closeQuery);
    toast(`Đã xoá “${word.term.slice(0, 40)}”.`, { label: 'Hoàn tác', run: () => void library.restore([word.id]) });
  };
  const longest = Math.max(...word.term.split(/\s/).map((part) => part.length));
  return (
    <>
      <header className="slice word-head">
        <h2 className={`en${word.term.length > 30 ? ' is-long' : ''}`} lang="en" style={{ '--letters': longest } as CSSProperties}>
          {word.term}
        </h2>
        <Facts word={word} onSave={save} />
        <LiveSquid {...squidOf(word)} size={phone ? 118 : 176} />
        <Link to="/kho" query={closeQuery} className="icon-btn word-close" aria-label="Đóng">
          <Icon name="close" />
        </Link>
      </header>
      <div className="word-body">
        <Editable label="Nghĩa" value={word.meaning} placeholder="Ghi nghĩa của từ này" onSave={(meaning) => save({ meaning })} big />
        <Memory word={word} />
        <Contexts word={word} />
        <Explain word={word} />
        <Editable label="Ghi chú" value={word.note} placeholder="Mẹo nhớ, cách dùng, điều dễ sai" onSave={(note) => save({ note })} />
        <label className="field">
          <span>Chủ đề</span>
          <select className="input" value={word.topic || 'general'} onChange={(e) => save({ topic: e.target.value })}>
            {['general', ...TOPICS.map((t) => t.id)].map((id) => (
              <option key={id} value={id}>
                {topicLabel(id)}
              </option>
            ))}
          </select>
        </label>
        <Editable label="Bộ từ" value={word.collections.join(', ')} placeholder="IELTS, Khoá luận" onSave={(v) => save({ collections: splitList(v) })} line />
        <Editable label="Thẻ" value={word.tags.join(', ')} placeholder="cách nhau bằng dấu phẩy" onSave={(v) => save({ tags: splitList(v) })} line />
        <DictionaryExtras word={word} onUse={(meaning, pos) => save({ meaning, pos })} />
        <footer className="row">
          <button type="button" className="btn btn-small" onClick={() => save({ known: !word.known })}>
            {word.known ? 'Đưa lại vào lịch ôn' : 'Tôi đã biết từ này'}
          </button>
          <button type="button" className="btn btn-small btn-danger" onClick={() => void remove()}>
            Xoá từ
          </button>
        </footer>
      </div>
    </>
  );
}

function Facts({ word, onSave }: { word: WordView; onSave(patch: Parameters<typeof library.update>[1]): void }) {
  return (
    <div className="word-facts">
      {word.ipa && <span className="ipa">{word.ipa}</span>}
      <SpeakButton text={word.term} />
      {word.kind !== 'sentence' && (
        <>
          <label>
            <span className="sr-only">Từ loại</span>
            <select value={word.pos} onChange={(e) => onSave({ pos: e.target.value as PartOfSpeech | '' })}>
              <option value="">chưa rõ từ loại</option>
              {Object.entries(POS_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label title={word.cefrEstimated ? 'Ước lượng từ độ phổ biến của từ. Chọn lại nếu bạn biết chính xác hơn.' : 'Cấp độ CEFR'}>
            <span className="sr-only">Cấp độ</span>
            {word.cefr && word.cefrEstimated && 'khoảng '}
            <select value={word.cefr} onChange={(e) => onSave({ cefr: e.target.value as CefrLevel | '', cefrEstimated: false })}>
              <option value="">chưa rõ cấp độ</option>
              {CEFR_LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        </>
      )}
    </div>
  );
}

/** Ô sửa trực tiếp: rời ô là lưu, bấm Esc là bỏ. */
function Editable({ label, value, placeholder, onSave, big = false, line = false }: { label: string; value: string; placeholder?: string; onSave(value: string): void; big?: boolean; line?: boolean }) {
  const [draft, setDraft] = useState(value);
  const [saved, setSaved] = useState(false);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setDraft(value);
  }, [value]);
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 1600);
    return () => clearTimeout(timer);
  }, [saved]);
  const commit = () => {
    focused.current = false;
    if (draft.trim() === value) return setDraft(value);
    onSave(draft.trim());
    setSaved(true);
  };
  const props = {
    className: `input${big ? ' word-meaning' : ''}`,
    value: draft,
    placeholder,
    onFocus: () => void (focused.current = true),
    onBlur: commit,
    onChange: (e: { target: { value: string } }) => setDraft(e.target.value),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Escape') setDraft(value);
      if (e.key === 'Enter' && (line || big) && !e.shiftKey) (e.preventDefault(), e.currentTarget.blur());
    },
  };
  return (
    <label className="field">
      <span>
        <span className={big ? 'sr-only' : undefined}>{label}</span> {saved && <small role="status">đã lưu</small>}
      </span>
      {line ? <input {...props} /> : <textarea rows={1} {...props} />}
    </label>
  );
}

function Memory({ word }: { word: WordView }) {
  const { now } = useData();
  if (word.known) return <p>Bạn đánh dấu đã biết từ này, nên nó không nằm trong lịch ôn.</p>;
  return (
    <section aria-label="Mức nhớ">
      {word.card ? (
        <p>
          <StatusMark status={word.status} />. Nhớ khoảng <b>{percent(word.strength)}</b>, {word.card.due <= now ? 'đã tới lượt ôn' : `ôn lại ${whenText(word.card.due, now)}`}.
        </p>
      ) : (
        <p>Chưa ôn lần nào. Từ này sẽ có mặt trong lượt ôn sắp tới.</p>
      )}
      <DiveCurve word={word} />
      <Link to="/on" query={{ tu: word.id }} className="btn btn-main word-pull">
        {word.card ? 'Kéo từ này lên' : 'Học từ này'}
      </Link>
    </section>
  );
}

function Contexts({ word }: { word: WordView }) {
  const [adding, setAdding] = useState(false);
  const met = useLiveQuery(() => db.encounters.where('wordId').equals(word.id).toArray().then((all) => all.reduce((sum, e) => sum + (e.deleted ? 0 : e.count), 0)), [word.id]);
  if (word.kind === 'sentence') return null;
  return (
    <section>
      <h3>{word.contexts.length > 1 ? `${word.contexts.length} câu đã gặp` : 'Câu đã gặp'}</h3>
      {word.contexts.length > 0 ? (
        <ul className="contexts">
          {word.contexts.map((c) => (
            <ContextItem key={c.id} context={c} word={word} />
          ))}
        </ul>
      ) : (
        <p className="soft">Chưa có câu nào. Có câu thật đi kèm thì nhớ lâu hơn hẳn.</p>
      )}
      {!!met && <p className="soft">Gặp lại thêm {met} lần khi đọc trên web.</p>}
      {adding ? (
        <AddSentence word={word} onClose={() => setAdding(false)} />
      ) : (
        <button type="button" className="link" onClick={() => setAdding(true)}>
          Thêm một câu
        </button>
      )}
    </section>
  );
}

function ContextItem({ context, word }: { context: WordContext; word: WordView }) {
  const remove = async () => {
    await library.removeContext(context.id);
    toast('Đã xoá câu.', { label: 'Hoàn tác', run: () => void library.restoreContext(context.id) });
  };
  const host = hostOf(context.url);
  const when = new Date(context.createdAt).toLocaleDateString('vi');
  return (
    <li>
      <p className="en" lang="en">
        <Quote sentence={context.sentence} surface={context.surface} />
      </p>
      {context.meaning && context.meaning !== word.meaning && <p>Ở câu này: {context.meaning}</p>}
      {context.translation && <p className="soft">{context.translation}</p>}
      <div className="origin">
        <p>
          {context.url ? (
            <a href={context.url} target="_blank" rel="noreferrer" title={context.title}>
              {context.title || host}
            </a>
          ) : (
            context.title
          )}
          <small>{host && context.title ? `${host}, ${when}` : when}</small>
        </p>
        <button type="button" className="icon-btn" aria-label="Xoá câu này" title="Xoá câu này" onClick={() => void remove()}>
          <Icon name="trash" />
        </button>
      </div>
    </li>
  );
}

function AddSentence({ word, onClose }: { word: WordView; onClose(): void }) {
  const [sentence, setSentence] = useState('');
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (sentence.trim()) void library.save({ term: word.term, meaning: word.meaning, sentence, surface: word.term, title: 'Tự thêm' }).then(onClose);
      }}
    >
      <textarea className="input en" lang="en" autoFocus value={sentence} aria-label="Câu tiếng Anh có từ này" placeholder={`Câu tiếng Anh có “${word.term}”`} onChange={(e) => setSentence(e.target.value)} />
      <div className="row">
        <button type="submit" className="btn btn-small btn-main" disabled={!sentence.trim()}>
          Thêm câu
        </button>
        <button type="button" className="btn btn-small" onClick={onClose}>
          Thôi
        </button>
      </div>
    </form>
  );
}

function Explain({ word }: { word: WordView }) {
  const hasAi = useAi();
  const context = word.contexts[0];
  const { state, run } = useAsync(() => ai.explain({ term: context?.surface ?? word.term, sentence: context?.sentence ?? '' }));
  if (!hasAi || word.kind === 'sentence') return null;
  return (
    <section>
      {state.step !== 'done' && (
        <button type="button" className="btn btn-small" disabled={state.step === 'loading'} onClick={() => void run()}>
          {state.step === 'loading' ? 'AI đang đọc câu…' : 'Nhờ AI giải thích trong câu này'}
        </button>
      )}
      {state.step === 'failed' && <p className="error" role="alert">{state.message}</p>}
      {state.step === 'done' && <ExplanationView value={state.value} />}
    </section>
  );
}

function DictionaryExtras({ word, onUse }: { word: WordView; onUse(meaning: string, pos: PartOfSpeech): void }) {
  const { state, run } = useAsync(() => dictionary.entry(word.term));
  useEffect(() => void run(), [run, word.id]);
  if (state.step !== 'done' || !state.value) return null;
  const { senses, phrases } = state.value;
  const others = senses.filter((s) => s.gloss !== word.meaning).slice(0, 8);
  if (!others.length && !phrases.length) return null;
  return (
    <details className="word-dictionary">
      <summary>Trong từ điển</summary>
      <ul>
        {others.map((s) => (
          <li key={s.pos + s.gloss}>
            <button type="button" title="Dùng nghĩa này" onClick={() => onUse(s.gloss, s.pos)}>
              {s.gloss} <span className="soft">{POS_LABEL[s.pos]}</span>
            </button>
          </li>
        ))}
      </ul>
      {phrases.length > 0 && (
        <p>
          Cụm có từ này:{' '}
          {phrases.slice(0, 12).map((p, i) => (
            <span key={p}>
              {i > 0 && ', '}
              <button type="button" className="link en" lang="en" onClick={(e) => lookupFrom(e.currentTarget, p)}>
                {p}
              </button>
            </span>
          ))}
        </p>
      )}
      <p className="origin">Bấm vào một nghĩa để dùng nghĩa đó.</p>
    </details>
  );
}
