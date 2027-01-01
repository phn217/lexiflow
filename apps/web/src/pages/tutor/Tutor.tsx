import type { Skin } from '@lexiflow/design/squid.ts';
import type { ReactNode } from 'react';
import { useSeaSize } from '../../sea/index.ts';
import { LiveSquid } from '../../ui/Squid.tsx';

/** Mực thật đổi màu theo tâm trạng, con mực gia sư cũng vậy. */
const SKIN = { ready: 'learning', busy: 'new', glad: 'mastered', sorry: 'sink3' } as const satisfies Record<string, Skin>;
export type Mood = keyof typeof SKIN;

/** Con mực đội nón lá đứng cạnh bài luyện, nói lời dặn trong bong bóng. */
export function Tutor({ mood = 'ready', children }: { mood?: Mood; children: ReactNode }) {
  const { w } = useSeaSize();
  return (
    <div className="tutor-says">
      <p>{children}</p>
      <LiveSquid hat skin={SKIN[mood]} seed={5} size={w < 1000 ? 132 : 268} />
    </div>
  );
}
