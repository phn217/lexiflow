import { type ReactNode, useEffect, useRef } from 'react';
import { Icon } from './Icon.tsx';

/** Hộp thoại dùng <dialog> của trình duyệt: có sẵn bẫy tiêu điểm, phím Esc và lớp phủ. */
export function Dialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => (e.preventDefault(), onClose())} onPointerDown={(e) => e.target === ref.current && isBackdrop(e, ref.current) && onClose()}>
      <div className="dialog-head slice">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" aria-label="Đóng" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function isBackdrop(e: { clientX: number; clientY: number }, dialog: HTMLElement): boolean {
  const box = dialog.getBoundingClientRect();
  return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
}
