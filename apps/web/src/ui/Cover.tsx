import { seedOf } from '@lexiflow/design/squid.ts';
import { useEffect, useRef } from 'react';
import { sea } from '../sea/index.ts';
import { paintReef } from '../sea/reef.ts';

/** Bìa của bài đọc: mỗi bài là một góc rạn san hô riêng, mọc ra từ tên bài. Cuộn gần tới mới vẽ. */
export function Cover({ title }: { title: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    let near = false;
    const paint = () => near && paintReef(el, { seed: seedOf(title), water: true });
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return;
        near = true;
        paint();
        watch.disconnect();
      },
      { rootMargin: '400px' },
    );
    watch.observe(el);
    const stop = sea.onResize(paint);
    return () => (watch.disconnect(), stop());
  }, [title]);
  return <canvas ref={canvas} className="cover" aria-hidden="true" />;
}
