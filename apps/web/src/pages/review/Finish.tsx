import type { ReactNode } from 'react';
import { useSeaSize } from '../../sea/index.ts';
import { SHOTS } from '../../sea/shots.ts';

/** Lời kết nằm trọn trên trời, thuyền chở mẻ mực về ở dưới; `children` là phần dưới mặt nước. */
export function Finish({ title, lede, actions, children }: { title: string; lede: ReactNode; actions: ReactNode; children?: ReactNode }) {
  const { sea: line, scale } = SHOTS.done(useSeaSize());
  const mast = 200 * scale;
  return (
    <section className="summary">
      <div className="summary-sky" style={{ height: line - mast }}>
        <h1>{title}</h1>
        <p>{lede}</p>
        <div>{actions}</div>
      </div>
      {children && (
        <div className="summary-sea" style={{ paddingTop: mast + 96 * scale }}>
          {children}
        </div>
      )}
    </section>
  );
}
