import { formatInterval, POS_LABEL, type Word, type WordContext } from '@lexiflow/core';
import { type ReactNode, useEffect, useRef } from 'react';
import { Quote, SpeakButton } from '../../ui/words.tsx';
import type { Session } from './useSession.ts';

/** Nghe phím tắt; không bắt phím khi đang gõ chữ. */
export function useKeys(handler: (key: string) => boolean) {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if ((e.target as HTMLElement).closest('input,textarea,select')) return;
      if ((e.key === ' ' || e.key === 'Enter') && (e.target as HTMLElement).closest('button,a')) return;
      if (latest.current(e.key)) e.preventDefault();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, []);
}

/** Từ đang ôn, cách đọc và câu gốc. */
export function Headword({ word, context }: { word: Word; context?: WordContext | null }) {
  return (
    <div>
      <h1 className={`face-term en${word.term.length > 22 ? ' is-long' : word.term.length > 13 ? ' is-wide' : ''}`} lang="en">
        {word.term}
      </h1>
      <p className="face-sound">
        {word.ipa && <span className="ipa">{word.ipa}</span>}
        <SpeakButton text={word.term} />
        <span>{word.pos && POS_LABEL[word.pos]}</span>
      </p>
      {context && (
        <p className="face-sentence en" lang="en">
          <Quote sentence={context.sentence} surface={context.surface} />
        </p>
      )}
    </div>
  );
}

/** Đúng hay chưa, hẹn gặp lại lúc nào, và nút sang từ kế tiếp. */
export function Result({ session, right, children }: { session: Session; right: boolean; children: ReactNode }) {
  const { done, proceed } = session;
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <div className={`panel result${right ? '' : ' is-miss'}`} role="status">
      <p>
        <b>{right ? 'Đúng.' : 'Chưa nhớ.'}</b> {children}{' '}
        <span className="soft">{right ? `Hẹn ${formatInterval(done.at(-1)!.due - Date.now())} nữa.` : 'Từ này sẽ quay lại trong lượt này.'}</span>
      </p>
      <button ref={button} type="button" className="btn btn-main btn-big" onClick={() => void proceed()}>
        Tiếp
      </button>
    </div>
  );
}
