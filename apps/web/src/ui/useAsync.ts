import { useCallback, useEffect, useRef, useState } from 'react';

export type AsyncState<T> = { step: 'idle' } | { step: 'loading' } | { step: 'done'; value: T } | { step: 'failed'; message: string };

/** Chạy một việc bất đồng bộ theo nút bấm; kết quả về sau khi rời trang hoặc bấm lại thì bị bỏ. */
export function useAsync<T, A extends unknown[]>(work: (...args: A) => Promise<T>) {
  const [state, setState] = useState<AsyncState<T>>({ step: 'idle' });
  const turn = useRef(0);
  const latest = useRef(work);
  latest.current = work;
  useEffect(() => () => void turn.current++, []);
  const run = useCallback(async (...args: A) => {
    const mine = ++turn.current;
    setState({ step: 'loading' });
    try {
      const value = await latest.current(...args);
      if (mine === turn.current) setState({ step: 'done', value });
    } catch (error) {
      if (mine === turn.current) setState({ step: 'failed', message: (error as Error).message || 'Có lỗi, thử lại sau.' });
    }
  }, []);
  const reset = useCallback(() => (turn.current++, setState({ step: 'idle' })), []);
  return { state, run, reset };
}
