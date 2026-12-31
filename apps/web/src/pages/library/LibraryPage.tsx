import { dayKey, type LearningStatus, POS_LABEL, STATUS_LABEL, topicLabel } from '@lexiflow/core';
import { type ReactNode, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { Link, navigate, useRoute, wordPath } from '../../app/router.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { inkStyle, Quote, StatusMark, whenText } from '../../ui/words.tsx';
import { AddWordDialog } from './AddWordDialog.tsx';
import { BulkBar } from './BulkBar.tsx';
import { facets, filterWords, type LibraryFilter, readFilter, type Sort, SORT_LABEL, writeFilter } from './filter.ts';
import './library.css';
import { TransferDialog } from './TransferDialog.tsx';
import { WordPanel } from './WordPanel.tsx';

const PAGE = 120;
const STATUSES: readonly LearningStatus[] = ['fading', 'learning', 'new', 'mastered', 'known'];

export function LibraryPage({ selected }: { selected: string | undefined }) {
  const { words, byId, now } = useData();
  const { query } = useRoute();
  const filter = useMemo(() => readFilter(query), [query]);
  const deferred = useDeferredValue(filter);
  const shown = useMemo(() => filterWords(words, deferred), [words, deferred]);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [dialog, setDialog] = useState<'add' | 'transfer' | null>(null);
  const [openFilters, setOpenFilters] = useState(false);

  // Chỗ khác dẫn tới đây để nhập từ. Mở hộp rồi bỏ dấu đó khỏi địa chỉ, để tải lại trang không mở lần nữa.
  useEffect(() => {
    if (!query.has('nhap')) return;
    setDialog('transfer');
    navigate('/kho', {}, { replace: true });
  }, [query]);

  const change = (patch: Partial<LibraryFilter>) => navigate(selected ? wordPath(selected) : '/kho', writeFilter({ ...filter, ...patch }), { replace: true });
  const toggle = (id: string) => setPicked((old) => (old.has(id) ? new Set([...old].filter((x) => x !== id)) : new Set(old).add(id)));
  const chosen = useMemo(() => shown.filter((w) => picked.has(w.id)), [shown, picked]);
  const open = selected ? byId.get(selected) : undefined;
  const active = Object.keys(writeFilter({ ...filter, sort: 'moi' })).length > 0;

  return (
    <div className={`page library${selected ? ' has-panel' : ''}`}>
      <div className="library-list">
        <header className="page-head">
          <h1>Kho từ</h1>
          <div className="row">
            <button type="button" className="btn" onClick={() => setDialog('transfer')}>
              Nhập, xuất
            </button>
            <button type="button" className="btn btn-ink" onClick={() => setDialog('add')}>
              <Icon name="plus" /> Thêm từ
            </button>
          </div>
        </header>

        {words.length === 0 ? (
          <Empty onAdd={() => setDialog('add')} onImport={() => setDialog('transfer')} />
        ) : (
          <>
            <FilterBar words={words} filter={filter} onChange={change} open={openFilters} onToggle={() => setOpenFilters((v) => !v)} />
            <p className="library-count soft" role="status">
              {shown.length === words.length ? `${words.length} từ` : `${shown.length} trong ${words.length} từ`}
              {active && (
                <button type="button" className="link" onClick={() => navigate('/kho', {}, { replace: true })}>
                  Bỏ lọc
                </button>
              )}
              {shown.length > 0 && (
                <button type="button" className="link" onClick={() => setPicked(chosen.length === shown.length ? new Set() : new Set(shown.map((w) => w.id)))}>
                  {chosen.length === shown.length ? 'Bỏ chọn' : 'Chọn cả'}
                </button>
              )}
            </p>
            {shown.length ? (
              <WordList words={shown} groupByDay={filter.sort === 'moi' && !filter.search} picked={picked} onToggle={toggle} selected={selected} filter={filter} now={now} />
            ) : (
              <p className="library-none">
                Không có từ nào khớp. {filter.search ? 'Thử tìm bằng nghĩa tiếng Việt, gõ không dấu cũng được.' : 'Bỏ bớt một điều kiện lọc xem sao.'}
              </p>
            )}
          </>
        )}
      </div>

      {selected && (
        <aside className="library-panel" aria-label="Chi tiết từ">
          {open ? <WordPanel key={open.id} word={open} closeQuery={writeFilter(filter)} /> : <Missing />}
        </aside>
      )}
      {chosen.length > 0 && <BulkBar words={chosen} onDone={() => setPicked(new Set())} />}
      {dialog === 'add' && <AddWordDialog onClose={() => setDialog(null)} />}
      {dialog === 'transfer' && <TransferDialog words={words} filtered={shown} onClose={() => setDialog(null)} />}
    </div>
  );
}

function Missing() {
  return (
    <div className="stack">
      <p>Từ này không còn trong kho.</p>
      <Link to="/kho">Đóng</Link>
    </div>
  );
}

function Empty({ onAdd, onImport }: { onAdd(): void; onImport(): void }) {
  return (
    <div className="library-empty">
      <p className="lede">Kho còn trống. Từ bạn lưu khi đọc sẽ nằm ở đây, kèm câu gốc và đường dẫn về bài đó.</p>
      <div className="row">
        <Link to="/doc" className="btn">
          Đọc thử một bài
        </Link>
        <button type="button" className="btn" onClick={onImport}>
          Nhập danh sách có sẵn
        </button>
        <button type="button" className="btn" onClick={onAdd}>
          Tự thêm một từ
        </button>
      </div>
    </div>
  );
}

function FilterBar({ words, filter, onChange, open, onToggle }: { words: readonly WordView[]; filter: LibraryFilter; onChange(patch: Partial<LibraryFilter>): void; open: boolean; onToggle(): void }) {
  const options = useMemo(() => facets(words), [words]);
  const counts = useMemo(() => Map.groupBy(words, (w) => w.status), [words]);
  const select = (key: 'topic' | 'level' | 'pos' | 'source' | 'collection' | 'tag', label: string, name: (v: string) => string = (v) => v) =>
    options[key].length > 0 && (
      <label className="field">
        <span>{label}</span>
        <select className="input" value={filter[key]} onChange={(e) => onChange({ [key]: e.target.value })}>
          <option value="">Tất cả</option>
          {options[key].map(([value, n]) => (
            <option key={value} value={value}>
              {name(value)} ({n})
            </option>
          ))}
        </select>
      </label>
    );
  const hidden = [filter.topic, filter.level, filter.pos, filter.source, filter.collection, filter.tag, filter.from, filter.to].filter(Boolean).length;
  return (
    <div className="filters">
      <div className="filters-main">
        <SearchBox value={filter.search} onChange={(search) => onChange({ search })} />
        <label className="filters-sort">
          <span className="sr-only">Sắp xếp</span>
          <select className="input" value={filter.sort} onChange={(e) => onChange({ sort: e.target.value as Sort })}>
            {Object.entries(SORT_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn" aria-expanded={open} onClick={onToggle}>
          <Icon name="filter" /> Lọc{hidden > 0 && ` (${hidden})`}
        </button>
      </div>
      <div className="filters-status" role="group" aria-label="Lọc theo trạng thái nhớ">
        {STATUSES.filter((s) => counts.has(s)).map((s) => (
          <button key={s} type="button" aria-pressed={filter.status === s} onClick={() => onChange({ status: filter.status === s ? '' : s })}>
            <StatusMark status={s} /> <span className="num">{counts.get(s)!.length}</span>
          </button>
        ))}
      </div>
      {open && (
        <div className="filters-more">
          {select('topic', 'Chủ đề', topicLabel)}
          {select('level', 'Cấp độ')}
          {select('pos', 'Từ loại', (v) => POS_LABEL[v as keyof typeof POS_LABEL] ?? v)}
          {select('source', 'Nguồn')}
          {select('collection', 'Bộ từ')}
          {select('tag', 'Thẻ')}
          <label className="field">
            <span>Lưu từ ngày</span>
            <input type="date" className="input" value={filter.from} max={filter.to || dayKey(Date.now())} onChange={(e) => onChange({ from: e.target.value })} />
          </label>
          <label className="field">
            <span>Tới ngày</span>
            <input type="date" className="input" value={filter.to} min={filter.from} max={dayKey(Date.now())} onChange={(e) => onChange({ to: e.target.value })} />
          </label>
        </div>
      )}
    </div>
  );
}

/** Gõ tới đâu lọc tới đó, nhưng chỉ ghi vào địa chỉ trang khi ngừng gõ. */
function SearchBox({ value, onChange }: { value: string; onChange(value: string): void }) {
  const [draft, setDraft] = useState(value);
  const sent = useRef(value);
  useEffect(() => {
    if (value !== sent.current) setDraft((sent.current = value));
  }, [value]);
  useEffect(() => {
    if (draft === sent.current) return;
    const timer = setTimeout(() => onChange((sent.current = draft)), 140);
    return () => clearTimeout(timer);
  }, [draft, onChange]);
  return (
    <label className="search">
      <Icon name="search" />
      <input type="search" className="input" value={draft} placeholder="Tìm theo từ, nghĩa hoặc câu" aria-label="Tìm trong kho từ" onChange={(e) => setDraft(e.target.value)} />
    </label>
  );
}

const dayLabel = new Intl.DateTimeFormat('vi', { weekday: 'long', day: 'numeric', month: 'numeric' });
const monthLabel = new Intl.DateTimeFormat('vi', { month: 'long', year: 'numeric' });

function groupLabel(time: number, now: number): string {
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) return 'Hôm nay';
  if (days === 1) return 'Hôm qua';
  return days < 7 ? dayLabel.format(time) : monthLabel.format(time);
}

function WordList({ words, groupByDay, picked, onToggle, selected, filter, now }: { words: readonly WordView[]; groupByDay: boolean; picked: ReadonlySet<string>; onToggle(id: string): void; selected: string | undefined; filter: LibraryFilter; now: number }) {
  const [limit, setLimit] = useState(PAGE);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => setLimit(PAGE), [filter]);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry!.isIntersecting && setLimit((n) => n + PAGE), { rootMargin: '900px' });
    observer.observe(end.current!);
    return () => observer.disconnect();
  }, []);

  const query = writeFilter(filter);
  const items: ReactNode[] = [];
  let label = '';
  for (const w of words.slice(0, limit)) {
    const next = groupByDay ? groupLabel(w.createdAt, now) : '';
    if (next !== label) {
      label = next;
      items.push(
        <li key={`nhom-${label}`} className="word-group">
          <h2>{label.charAt(0).toUpperCase() + label.slice(1)}</h2>
        </li>,
      );
    }
    items.push(
      <li key={w.id} className={`word-row${picked.has(w.id) ? ' is-picked' : ''}`} aria-current={selected === w.id ? 'true' : undefined}>
        <input type="checkbox" checked={picked.has(w.id)} aria-label={`Chọn ${w.term}`} onChange={() => onToggle(w.id)} />
        <Link to={wordPath(w.id)} query={query}>
          <span className="word-term en" lang="en">
            <StatusMark status={w.status}>
              <span style={w.card ? inkStyle(w.strength) : undefined}>{w.kind === 'sentence' && w.term.length > 90 ? `${w.term.slice(0, 88)}…` : w.term}</span>
            </StatusMark>
          </span>
          <span className="word-text">
            <span>{w.meaning || <em className="soft">chưa ghi nghĩa</em>}</span>
            {w.contexts[0] && (
              <span className="word-sentence en soft" lang="en">
                <Quote brief sentence={w.contexts[0].sentence} surface={w.contexts[0].surface} />
              </span>
            )}
          </span>
          <span className="word-facts soft num">
            <span title={w.cefrEstimated ? 'Cấp độ ước lượng' : 'Cấp độ CEFR'}>{w.cefr && (w.cefrEstimated ? `~${w.cefr}` : w.cefr)}</span>
            <span>{dueText(w, now)}</span>
          </span>
        </Link>
      </li>,
    );
  }
  return (
    <>
      <ul className="word-list">{items}</ul>
      <div ref={end} aria-hidden="true" />
    </>
  );
}

function dueText(w: WordView, now: number): string {
  if (w.known) return STATUS_LABEL.known;
  if (!w.card) return 'chưa ôn';
  return w.card.due <= now ? 'cần ôn' : `ôn ${whenText(w.card.due, now)}`;
}
