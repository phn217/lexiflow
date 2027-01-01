import { useEffect, useRef } from 'react';
import { sea, useFrame } from '../../sea/index.ts';
import { Tide } from './tide.ts';

/** Thước mực nước, xem `tide.ts`. Con số nằm trong tiêu đề ngay trên mặt nước nên hình này chỉ để nhìn. */
export function TideGauge({ level, ahead }: { level: number; ahead: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tide = useRef<Tide | null>(null);
  useEffect(() => {
    tide.current ??= new Tide(canvas.current!);
    tide.current.set(level, ahead);
    sea.wake();
  }, [level, ahead]);
  useFrame((dt) => tide.current?.draw(dt, sea.time, sea.day, document.documentElement.dataset.sky === 'dark' ? '#fff6df' : '#07303a'));
  return <canvas ref={canvas} aria-hidden="true" />;
}
