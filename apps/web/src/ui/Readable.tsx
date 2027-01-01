import { type AnyMarked, Highlighter, readPoint, readSelection } from '@lexiflow/popup';
import { type MouseEvent, type ReactNode, type Ref, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { useData } from '../app/data.tsx';
import { popup } from '../app/popup.ts';

/**
 * Vùng chữ tiếng Anh tra được: bấm một từ hoặc bôi đen một đoạn là mở popup.
 * `tap` tắt cho chỗ lẫn tiếng Việt: khi đó chỉ bôi đen mới tra.
 * Từ đã lưu được gạch chân theo trạng thái nhớ, cùng kiểu với trên trang web ngoài. `gaps` là từ nên học trước, chấm chân màu đỏ.
 */
export function Readable({ children, className = '', ref, highlight = true, tap = true, gaps, version }: { children: ReactNode; className?: string; ref?: Ref<HTMLDivElement>; highlight?: boolean; tap?: boolean; gaps?: readonly string[]; version?: unknown }) {
  const root = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => root.current!, []);
  const { words } = useData();
  const marked = useMemo<AnyMarked[]>(
    () => [...(gaps ?? []).map((term) => ({ id: `gap:${term}`, term, status: 'gap' as const })), ...words.map((w) => ({ id: w.id, term: w.term, status: w.status, adjective: w.pos === 'adj' }))],
    [words, gaps],
  );

  useEffect(() => {
    if (!highlight || !Highlighter.supported) return;
    const highlighter = new Highlighter();
    highlighter.setWords(marked);
    highlighter.scan(root.current!);
    return () => highlighter.clear();
  }, [marked, highlight, version]);

  const open = (e: MouseEvent) => {
    const pressed = e.target as Element;
    // Khung dịch nằm lẫn trong bài là tiếng Việt, bấm vào đó không tra.
    if (pressed.closest('a,button,input,textarea') || pressed.closest('[lang]')?.getAttribute('lang') !== 'en') return;
    const target = readSelection(getSelection()) ?? (tap ? readPoint(e.clientX, e.clientY, root.current!) : null);
    if (target) popup.open(target);
  };
  return (
    <div ref={root} className={`readable en ${className}`} lang="en" onClick={open}>
      {children}
    </div>
  );
}
