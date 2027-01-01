import { useEffect, useLayoutEffect, useRef } from 'react';
import type { WordView } from '../app/data.tsx';
import { Link, wordPath } from '../app/router.tsx';
import { sea } from '../sea/index.ts';
import { Icon } from './Icon.tsx';
import { LiveSquid, squidOf } from './Squid.tsx';
import { percent, posLabel, Quote, SpeakButton } from './words.tsx';

const GAP = 14;

/** Bong bóng của một từ đã lưu, bật ra cạnh con mực mang từ ấy. Trên điện thoại thì nằm sát cạnh dưới. */
export function WordBubble({ word, anchor, onClose }: { word: WordView; anchor: HTMLElement; onClose(): void }) {
  const box = useRef<HTMLDivElement>(null);
  const context = word.contexts[0];
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    const el = box.current!;
    el.showPopover();
    el.focus({ preventScroll: true });
    if (sea.w >= 760) {
      const a = anchor.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = el;
      const under = a.bottom + GAP + h < innerHeight - 8 || a.top < h + 40;
      const left = Math.min(sea.w - w - GAP, Math.max(GAP, a.left + Math.min(a.width, 80) / 2 - 64));
      el.style.left = `${left}px`;
      el.style.top = `${under ? Math.min(a.bottom + GAP, innerHeight - h - 10) : a.top - h - GAP}px`;
      el.style.setProperty('--tail', `${Math.min(w - 40, Math.max(24, a.left + a.width / 2 - left))}px`);
      el.dataset.side = under ? 'under' : 'above';
    }
    return () => {
      if (el.contains(document.activeElement)) anchor.focus({ preventScroll: true });
    };
  }, [anchor]);

  useEffect(() => {
    const outside = (e: Event) => box.current!.contains(e.target as Node) || anchor.contains(e.target as Node) || close.current();
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    const scrolled = () => sea.w >= 760 && close.current();
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('scroll', scrolled);
    };
  }, [anchor]);

  return (
    <div ref={box} popover="manual" className="panel word-bubble" role="dialog" aria-label={word.term} tabIndex={-1}>
      <div className="slice">
        <b className="en" lang="en">{word.term}</b>
        <div className="word-bubble-say">
          <span className="ipa">{word.ipa}</span>
          <SpeakButton text={word.term} />
        </div>
        <LiveSquid {...squidOf(word)} size={92} look={[-0.8, 0.75]} />
        <button type="button" className="icon-btn word-bubble-close" aria-label="Đóng" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className="word-bubble-body">
        <p className="word-bubble-meaning">
          <span>{posLabel(word)}</span> {word.meaning || 'Chưa ghi nghĩa'}
        </p>
        {context && (
          <p className="en" lang="en">
            <Quote sentence={context.sentence} surface={context.surface} />
          </p>
        )}
        <p className="soft">{word.card ? `Còn nhớ ${percent(word.strength)}, đã ôn ${word.card.reps} lần.` : 'Mới lưu, chưa học lần nào.'}</p>
        <div className="word-bubble-actions">
          <Link to="/on" query={{ tu: word.id }} className="btn btn-main">
            {word.card ? 'Kéo từ này lên' : 'Học từ này'}
          </Link>
          <Link to={wordPath(word.id)} className="btn">
            Xem trong kho
          </Link>
        </div>
      </div>
    </div>
  );
}
