import { STATUS_LABEL } from '@lexiflow/core';
import { type CSSProperties, memo, type ReactNode, useEffect, useRef, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { Link, wordPath } from '../../app/router.tsx';
import { SquidIcon, squidOf } from '../../ui/Squid.tsx';
import { percent, Quote, whenText } from '../../ui/words.tsx';
import { type LibraryFilter, matchedContext, writeFilter } from './filter.ts';

const PAGE = 120;
const DAY = 86_400_000;

interface Props {
  words: readonly WordView[];
  filter: LibraryFilter;
  picked: ReadonlySet<string>;
  /** Đang chọn nhiều từ: ô chọn hiện ra ở mọi hàng, và bấm vào hàng là chọn chứ không mở. */
  picking: boolean;
  onToggle(id: string): void;
  current: string | undefined;
}

export const WordList = memo(function WordList({ words, filter, picked, picking, onToggle, current }: Props) {
  const { now } = useData();
  const [limit, setLimit] = useState(() => Math.max(PAGE, words.findIndex((w) => w.id === current) + 30));
  const [listed, setListed] = useState(filter);
  if (listed !== filter) {
    setListed(filter);
    setLimit(PAGE);
  }
  const list = useRef<HTMLUListElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry!.isIntersecting && setLimit((n) => n + PAGE), { rootMargin: '900px' });
    observer.observe(end.current!);
    // Từ trang khác dẫn thẳng tới một từ thì đưa hàng của nó vào giữa màn hình.
    const arrive = requestAnimationFrame(() => {
      const row = list.current?.querySelector('[aria-current]');
      const box = row?.getBoundingClientRect();
      if (box && (box.top < 0 || box.bottom > innerHeight)) row!.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    return () => (observer.disconnect(), cancelAnimationFrame(arrive));
  }, []);

  const query = writeFilter(filter);
  const items: ReactNode[] = [];
  let label = '';
  for (const word of words.slice(0, limit)) {
    const next = groupOf(word, filter, now);
    if (next !== label) {
      label = next;
      items.push(
        <li key={`nhom-${label}`} className="word-group">
          <h2>{label}</h2>
        </li>,
      );
    }
    const context = matchedContext(word, filter.search);
    items.push(
      <li key={word.id} className={`word-row${picked.has(word.id) ? ' is-picked' : ''}`}>
        <Link to={wordPath(word.id)} query={query} aria-current={current === word.id ? 'true' : undefined} onClick={(e) => picking && (e.preventDefault(), onToggle(word.id))}>
          <SquidIcon {...squidOf(word)} size={46} />
          <span className="word-row-text">
            <b className="en" lang="en">{word.kind === 'sentence' && word.term.length > 90 ? `${word.term.slice(0, 88)}…` : word.term}</b>
            <small>{word.meaning || 'chưa ghi nghĩa'}</small>
            {context && (
              <small className="en" lang="en">
                <Quote brief sentence={context.sentence} surface={context.surface} />
              </small>
            )}
          </span>
          <span className="word-row-due">{dueText(word, now)}</span>
          <span className="word-row-recall">
            {word.card && !word.known && (
              <>
                <b>{percent(word.strength)}</b>
                <i style={{ '--r': word.strength } as CSSProperties} />
              </>
            )}
          </span>
        </Link>
        <input type="checkbox" checked={picked.has(word.id)} aria-label={`Chọn ${word.term}`} onChange={() => onToggle(word.id)} />
      </li>,
    );
  }
  return (
    <>
      <ul ref={list} className={`word-list${picking ? ' is-picking' : ''}`}>
        {items}
      </ul>
      <div ref={end} aria-hidden="true" />
    </>
  );
});

function groupOf(word: WordView, { sort, search }: LibraryFilter, now: number): string {
  if (search) return '';
  if (sort === 'sau') return STATUS_LABEL[word.status];
  return sort === 'moi' ? dayLabel(word.createdAt, now) : '';
}

const weekday = new Intl.DateTimeFormat('vi', { weekday: 'long', day: 'numeric', month: 'numeric' });
const month = new Intl.DateTimeFormat('vi', { month: 'long', year: 'numeric' });

function dayLabel(time: number, now: number): string {
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / DAY);
  if (days <= 0) return 'Hôm nay';
  if (days === 1) return 'Hôm qua';
  return days < 7 ? weekday.format(time) : month.format(time);
}

function dueText({ known, card }: WordView, now: number): string {
  if (known) return 'không cần ôn';
  if (!card) return 'chưa ôn';
  const late = Math.floor((now - card.due) / DAY);
  if (late > 0) return `trễ ${late} ngày`;
  return card.due <= now ? 'tới lượt' : whenText(card.due, now);
}
