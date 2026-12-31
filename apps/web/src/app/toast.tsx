import { useSyncExternalStore } from 'react';
import { Icon } from '../ui/Icon.tsx';

interface Toast {
  id: number;
  message: string;
  action?: { label: string; run(): void };
}

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const show = (next: Toast | null) => {
  current = next;
  for (const notify of listeners) notify();
};

/** Báo ngắn ở cạnh dưới. Việc nào lùi lại được thì luôn kèm nút hoàn tác. */
export function toast(message: string, action?: Toast['action']): void {
  clearTimeout(timer);
  show({ id: Date.now(), message, ...(action ? { action } : {}) });
  timer = setTimeout(() => show(null), action ? 9000 : 4500);
}

export function Toaster() {
  const item = useSyncExternalStore(
    (notify) => (listeners.add(notify), () => listeners.delete(notify)),
    () => current,
  );
  return (
    <div className="toaster" role="status" aria-live="polite">
      {item && (
        <div className="toast" key={item.id}>
          <span>{item.message}</span>
          {item.action && (
            <button type="button" className="toast-action" onClick={() => (item.action!.run(), show(null))}>
              {item.action.label}
            </button>
          )}
          <button type="button" className="toast-close" aria-label="Đóng thông báo" onClick={() => show(null)}>
            <Icon name="close" />
          </button>
        </div>
      )}
    </div>
  );
}
