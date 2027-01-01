import type { ReadingDoc } from '@lexiflow/core';
import { getLocal, setLocal } from '@lexiflow/store';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { setPage } from '../../app/popup.ts';
import { Link, navigate } from '../../app/router.tsx';
import { db } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';
import { useShot } from '../../sea/index.ts';
import { Readable } from '../../ui/Readable.tsx';
import { Cover } from '../../ui/Cover.tsx';
import { CoveragePanel, firstGaps } from './CoveragePanel.tsx';
import { Paragraph } from './Paragraph.tsx';
import { QuizSection } from './QuizSection.tsx';
import './reader.css';
import { useCoverage } from './useReading.ts';

const SIZES = [17, 19, 21, 24] as const;

export default function ReaderPage({ id }: { id: string }) {
  const doc = useLiveQuery(async () => (await db.docs.get(id)) ?? null, [id]);
  useShot('reader');
  if (doc === undefined) return null;
  if (!doc) {
    return (
      <div className="page stack">
        <h1>Không thấy bài này</h1>
        <p className="lede">Bài đọc chỉ nằm trên máy đã thêm nó, không đồng bộ sang máy khác.</p>
        <p>
          <Link to="/doc">Mở bài khác</Link>
        </p>
      </div>
    );
  }
  return <Reader key={doc.id} doc={doc} />;
}

function Reader({ doc }: { doc: ReadingDoc }) {
  const paragraphs = useMemo(() => doc.text.split(/\n\s*\n|\n(?=\S)/).map((p) => p.trim()).filter(Boolean), [doc.text]);
  const coverage = useCoverage(doc.text);
  const web = /^https?:/.test(doc.source) ? doc.source : '';
  const [size, setSize] = useState<number>(19);
  const [helps, setHelps] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  const gaps = useMemo(() => (coverage ? firstGaps(coverage).filter((g) => !g.studying).map((g) => g.lemma) : []), [coverage]);

  useEffect(() => void getLocal(db, 'readerSize', 19).then(setSize), []);
  useEffect(() => {
    setPage({ title: doc.title, url: web });
    void db.docs.update(doc.id, { openedAt: Date.now() });
    return () => setPage({ title: '', url: '' });
  }, [doc.id, doc.title, web]);
  useProgress(doc, body);

  const resize = (next: number) => {
    setSize(next);
    void setLocal(db, 'readerSize', next);
  };
  const remove = async () => {
    await db.docs.delete(doc.id);
    navigate('/doc');
    toast(`Đã xoá “${doc.title.slice(0, 40)}”.`, { label: 'Hoàn tác', run: () => void db.docs.put(doc) });
  };
  const step = SIZES.indexOf(size as (typeof SIZES)[number]);

  return (
    <div className="page reader">
      <article className="panel paper">
        <Cover title={doc.title} />
        <div className="paper-text">
          <header className="reader-head">
            <h1 className="en" lang="en">{doc.title}</h1>
            <p className="soft">
              {[coverage && `${coverage.running.toLocaleString('vi')} chữ`, coverage?.level && `cỡ ${coverage.level}`].filter(Boolean).join(', ')}{' '}
              {web && (
                <a href={web} target="_blank" rel="noreferrer">
                  Mở trang gốc
                </a>
              )}
            </p>
            <div className="reader-tools" role="group" aria-label="Cỡ chữ">
              <button type="button" className="icon-btn" disabled={step <= 0} aria-label="Chữ nhỏ hơn" onClick={() => resize(SIZES[step - 1]!)}>
                <span style={{ fontSize: 16 }}>A</span>
              </button>
              <button type="button" className="icon-btn" disabled={step >= SIZES.length - 1} aria-label="Chữ to hơn" onClick={() => resize(SIZES[step + 1]!)}>
                <span style={{ fontSize: 23 }}>A</span>
              </button>
            </div>
          </header>
          <Readable ref={body} className="reader-text" gaps={gaps} version={`${doc.id}-${helps}`}>
            <div style={{ fontSize: size }}>
              {paragraphs.map((p, i) => (
                <Paragraph key={i} text={p} onChange={() => setHelps((n) => n + 1)} />
              ))}
            </div>
          </Readable>
          <QuizSection doc={doc} coverage={coverage} />
          <footer className="reader-foot row">
            <Link to="/doc" className="btn btn-small">
              Bài khác
            </Link>
            <button type="button" className="btn btn-small" onClick={() => void remove()}>
              Xoá bài này
            </button>
          </footer>
        </div>
      </article>
      <aside className="panel water" aria-label="Gỡ bài trước khi đọc">
        {coverage && <CoveragePanel coverage={coverage} title={doc.title} source={web} />}
      </aside>
    </div>
  );
}

/** Nhớ chỗ đang đọc dở và quay lại đúng chỗ đó ở lần mở sau. */
function useProgress(doc: ReadingDoc, body: React.RefObject<HTMLDivElement | null>) {
  const start = useRef(doc.progress);
  useEffect(() => {
    const el = body.current!;
    const top = () => el.getBoundingClientRect().top + scrollY;
    const place = top() + el.offsetHeight * start.current - innerHeight * 0.75;
    if (start.current > 0.06 && start.current < 0.97 && place > 60) {
      scrollTo(0, place);
      toast('Mở lại chỗ đang đọc dở.', { label: 'Về đầu bài', run: () => scrollTo({ top: 0, behavior: 'smooth' }) });
    }
    let timer = 0;
    const measure = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        const read = Math.max(0, Math.min(1, (scrollY + innerHeight - top()) / el.offsetHeight));
        void db.docs.update(doc.id, { progress: Math.round(read * 1000) / 1000 });
      }, 400);
    };
    addEventListener('scroll', measure, { passive: true });
    return () => (clearTimeout(timer), removeEventListener('scroll', measure));
  }, [doc.id, body]);
}
