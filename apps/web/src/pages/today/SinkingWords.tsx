import { memo, useRef } from 'react';
import type { WordView } from '../../app/data.tsx';
import { type Role, sea, useActors, useFrame } from '../../sea/index.ts';
import type { Actor } from '../../sea/scene.ts';
import { percent } from '../../ui/words.tsx';

export interface Swimmer extends Role {
  word: WordView;
  /** Từ mới quanh que sáng: nhãn chữ chỉ hiện khi được rọi tới. */
  quiet: boolean;
}

/** Rọi gần tới mức này thì con mực mới mở miệng nói nghĩa. */
const LIT = 0.42;

/** Từ nằm sát mép phải thì nhãn nghĩa lùi sang trái cho khỏi bị cắt. */
function keepInside(label: HTMLElement): void {
  const meaning = label.lastElementChild as HTMLElement;
  const right = label.getBoundingClientRect().left + meaning.offsetLeft + meaning.offsetWidth;
  label.style.setProperty('--shift', `${Math.min(0, sea.w - 10 - right)}px`);
}

/**
 * Nhãn chữ bơi theo đàn mực. Con mực vẽ trên canvas của cảnh biển, còn chữ là nút bấm thật để bàn phím và trình đọc màn hình dùng được.
 * `reading` là từ đang mở bong bóng: nó giữ đèn, mấy con khác im lặng.
 */
export const SinkingWords = memo(function SinkingWords({ swimmers, reading, onLit, onOpen }: {
  swimmers: readonly Swimmer[];
  reading: string | null;
  onLit(word: WordView | null): void;
  onOpen(word: WordView, anchor: HTMLElement): void;
}) {
  const actors = useActors(swimmers);
  const labels = useRef<(HTMLButtonElement | null)[]>([]);
  const lit = useRef<Actor | null>(null);
  useFrame(() => {
    let nearest: Actor | null = null;
    actors.forEach((a, i) => {
      const { style } = labels.current[i]!;
      const visible = a.alpha > 0.02 && a.labelY > -60 && a.labelY < sea.h + 60;
      style.visibility = visible ? '' : 'hidden';
      if (!visible) return;
      style.transform = `translate(${(a.x + a.size * 0.42).toFixed(1)}px, ${(a.y - 15).toFixed(1)}px)`;
      style.opacity = a.alpha.toFixed(2);
      if (a.near > LIT && (!nearest || a.reach < nearest.reach)) nearest = a;
    });
    if (reading) nearest = null;
    if (nearest === lit.current) return;
    lit.current = nearest;
    labels.current.forEach((el, i) => {
      el?.classList.toggle('lit', actors[i] === nearest);
      if (el && actors[i] === nearest) keepInside(el);
    });
    onLit(nearest ? swimmers[actors.indexOf(nearest)]!.word : null);
  });
  return (
    <div className="sinking">
      {swimmers.map(({ word, quiet }, i) => (
        <button
          key={word.id} type="button" ref={(el) => void (labels.current[i] = el)} className={quiet ? 'sinking-word quiet' : 'sinking-word'}
          aria-label={`${word.term}: ${word.meaning || 'chưa ghi nghĩa'}. ${word.card ? `Còn nhớ ${percent(word.strength)}` : 'Từ mới, chưa học'}`}
          onFocus={(e) => (actors[i]!.focus = e.currentTarget.matches(':focus-visible'))} onBlur={() => (actors[i]!.focus = false)}
          onClick={(e) => onOpen(word, e.currentTarget)}
        >
          <b className="en" lang="en">{word.term}</b>
          <span>{word.meaning || 'chưa ghi nghĩa'}</span>
        </button>
      ))}
    </div>
  );
});
