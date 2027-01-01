import { analyzeText, COVERAGE_EASY, COVERAGE_HARD, type ReadingDoc } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { type CSSProperties, type DragEvent, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { addDoc } from '../../app/docs.ts';
import { Link, navigate, useRoute } from '../../app/router.tsx';
import { db } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';
import { useShot } from '../../sea/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useAsync } from '../../ui/useAsync.ts';
import { knownPercent, percent, sinceText } from '../../ui/words.tsx';
import { Cover } from '../../ui/Cover.tsx';
import { ACCEPTED, openFile } from './files.ts';
import './reader.css';
import { SAMPLE_TEXTS } from './samples.ts';
import { useCoverage, useKnownModel, useLemmas } from './useReading.ts';

export default function ReaderHome() {
  const { query } = useRoute();
  const link = query.get('link') ?? '';
  useShot('desk');
  const [text, setText] = useState('');
  const [progress, setProgress] = useState('');
  const coverage = useCoverage(useDeferredValue(text));
  const file = useAsync(async (f: File) => {
    const opened = await openFile(f, setProgress);
    navigate(`/doc/${await addDoc(opened)}`);
  });
  const drop = (e: DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) void file.run(f);
  };
  const open = async () => navigate(`/doc/${await addDoc({ title: '', text, kind: 'text', source: link })}`);

  return (
    <div className="page reader-home" onDragOver={(e) => e.preventDefault()} onDrop={drop}>
      <header className="page-head">
        <div>
          <h1>Đọc</h1>
          <p className="lede">Đưa bài vào đây, Mực chỉ ra vài từ nên học trước để đọc một mạch không phải dừng.</p>
        </div>
      </header>
      {link && (
        <p className="notice">
          Trang <a href={link} target="_blank" rel="noreferrer">{hostName(link)}</a> không cho ứng dụng khác lấy chữ. Mở trang đó, chọn đoạn cần đọc rồi chia sẻ hoặc dán vào ô dưới.
        </p>
      )}
      <form
        className="panel paste"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) void open();
        }}
      >
        <textarea className="input en" lang="en" value={text} rows={7} placeholder="Dán bài tiếng Anh vào đây" aria-label="Bài tiếng Anh" onChange={(e) => setText(e.target.value)} />
        <div className="row">
          <button type="submit" className="btn btn-main" disabled={!text.trim()}>
            Mở bài này
          </button>
          <label className="btn">
            <Icon name="upload" /> Chọn tệp PDF, TXT, phụ đề
            <input type="file" className="sr-only" accept={ACCEPTED} onChange={(e) => e.target.files?.[0] && void file.run(e.target.files[0])} />
          </label>
          <span className="soft" role="status">
            {file.state.step === 'loading'
              ? progress || 'Đang mở tệp…'
              : coverage && coverage.running > 0
                ? `${coverage.running.toLocaleString('vi')} chữ${coverage.level && `, cỡ ${coverage.level}`}, bạn biết khoảng ${knownPercent(coverage.ratio)}`
                : text.trim() && coverage
                  ? 'Đoạn này không có từ tiếng Anh nào nhận ra được.'
                  : ''}
          </span>
        </div>
        {file.state.step === 'failed' && <p className="error" role="alert">{file.state.message}</p>}
      </form>
      <DocList />
      <Samples />
    </div>
  );
}

function hostName(url: string): string {
  return URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : url;
}

const KIND: Record<ReadingDoc['kind'], string> = { text: '', pdf: 'PDF', story: 'truyện từ từ của bạn', share: 'chia sẻ từ điện thoại', page: '' };

function DocList() {
  const { now } = useData();
  const docs = useLiveQuery(() => db.docs.orderBy('openedAt').reverse().toArray());
  if (!docs?.length) return null;
  const remove = async (doc: ReadingDoc) => {
    await db.docs.delete(doc.id);
    toast(`Đã xoá “${doc.title.slice(0, 40)}”.`, { label: 'Hoàn tác', run: () => void db.docs.put(doc) });
  };
  return (
    <section className="section">
      <h2>Bài của bạn</h2>
      <ul className="docs">
        {docs.map((doc) => (
          <li key={doc.id} className="panel doc-card">
            <Cover title={doc.title} />
            <Link to={`/doc/${doc.id}`} className="doc-title en">
              {doc.title}
            </Link>
            <i className="doc-progress" style={{ '--r': doc.progress } as CSSProperties} />
            <span className="soft">{[doc.kind === 'page' ? hostName(doc.source) : KIND[doc.kind], doc.progress >= 0.97 ? 'đọc xong' : doc.progress > 0.02 ? `đọc tới ${percent(doc.progress)}` : 'chưa đọc', sinceText(doc.openedAt, now)].filter(Boolean).join(', ')}</span>
            <button type="button" className="icon-btn" aria-label={`Xoá bài ${doc.title}`} title="Xoá bài" onClick={() => void remove(doc)}>
              <Icon name="trash" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Samples() {
  const { lemmas } = useLemmas();
  const model = useKnownModel();
  const { preferences } = useData();
  const list = useMemo(() => SAMPLE_TEXTS.map((s) => ({ ...s, coverage: lemmas && analyzeText(s.text, lemmas, model) })), [lemmas, model]);
  const [opening, setOpening] = useState(false);
  useEffect(() => setOpening(false), []);
  const open = async (sample: (typeof list)[number]) => {
    setOpening(true);
    const old = await db.docs.filter((d) => d.source === `muc:${sample.id}`).first();
    navigate(`/doc/${old?.id ?? (await addDoc({ title: sample.title, text: sample.text, kind: 'text', source: `muc:${sample.id}` }))}`);
  };
  return (
    <section className="section">
      <h2>Bài có sẵn</h2>
      <ul className="docs">
        {list.map((s) => (
          <li key={s.id} className="panel doc-card">
            <Cover title={s.title} />
            <button type="button" className="doc-title en" lang="en" disabled={opening} onClick={() => void open(s)}>
              {s.title}
            </button>
            <span className="soft">{s.coverage && `cỡ ${s.coverage.level}, bạn biết ${knownPercent(s.coverage.ratio)}, ${s.coverage.ratio >= COVERAGE_EASY ? 'vừa sức' : s.coverage.ratio >= COVERAGE_HARD ? 'hơi khó một chút' : 'nên học trước vài từ'}`}</span>
          </li>
        ))}
      </ul>
      {!preferences.placementAt && (
        <p className="docs-note">
          Con số này đoán theo vốn từ mặc định 3.000. <Link to="/do-von-tu">Đo vốn từ trong 1 phút</Link> để sát với bạn hơn.
        </p>
      )}
    </section>
  );
}
