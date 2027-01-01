import { dayKey, POS_LABEL, STATUS_LABEL, topicLabel } from '@lexiflow/core';
import { skinOf } from '@lexiflow/design/squid.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { WordView } from '../../app/data.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { SquidIcon } from '../../ui/Squid.tsx';
import { facets, LAYERS, type LibraryFilter, type Sort, SORT_LABEL } from './filter.ts';

type Facet = 'topic' | 'level' | 'pos' | 'source' | 'collection' | 'tag';

export function FilterBar({ words, filter, onChange }: { words: readonly WordView[]; filter: LibraryFilter; onChange(patch: Partial<LibraryFilter>): void }) {
  const [open, setOpen] = useState(false);
  const options = useMemo(() => facets(words), [words]);
  const counts = useMemo(() => Map.groupBy(words, (w) => w.status), [words]);
  const select = (key: Facet, label: string, name: (v: string) => string = (v) => v) =>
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
        <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="filter" /> Lọc{hidden > 0 && ` (${hidden})`}
        </button>
      </div>
      <div className="filters-status" role="group" aria-label="Lọc theo trạng thái nhớ">
        {LAYERS.filter((s) => counts.has(s)).map((status) => (
          <button key={status} type="button" aria-pressed={filter.status === status} onClick={() => onChange({ status: filter.status === status ? '' : status })}>
            <SquidIcon skin={skinOf({ status, strength: 0.62 })} seed={3} size={30} />
            {STATUS_LABEL[status]} <b className="num">{counts.get(status)!.length}</b>
          </button>
        ))}
      </div>
      {open && (
        <div className="panel filters-more">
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
