/** Cách các trang nói chuyện với vùng biển: chọn chỗ máy quay đứng, chạy theo từng khung hình, vẽ lại khi đổi cỡ. */
import type { Skin } from '@lexiflow/design/squid.ts';
import { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { type Actor, newActor, Scene } from './scene.ts';
import type { ShotName } from './shots.ts';

/** Cả app dùng chung đúng một vùng biển. */
export const sea = new Scene(document.body);

export function useShot(shot: ShotName): void {
  useLayoutEffect(() => sea.go(shot), [shot]);
}

/** Gọi `run` sau mỗi lần cảnh được vẽ. `dt` bằng 0 khi cảnh đang đứng yên. */
export function useFrame(run: (dt: number) => void): void {
  const latest = useRef(run);
  useLayoutEffect(() => {
    latest.current = run;
    sea.wake();
  });
  // Dùng useLayoutEffect để thôi gọi ngay lúc phần tử bị gỡ khỏi trang, không lọt thêm khung hình nào.
  useLayoutEffect(() => sea.onFrame((dt) => latest.current(dt)), []);
}

/** Bề ngang và chiều cao của cảnh; đổi cỡ cửa sổ thì vẽ lại. */
export function useSeaSize(): { w: number; h: number; phone: boolean } {
  const size = useSyncExternalStore((notify) => sea.onResize(notify), () => `${sea.w}x${sea.h}`);
  const [w, h] = size.split('x').map(Number) as [number, number];
  return { w, h, phone: w < 760 };
}

export interface Role {
  key: string;
  skin: Skin;
  seed: number;
  size: number;
  /** Mấy giây sau khi mở trang mới bơi lên. */
  delay: number;
  home: { x: number; y: number };
  show: boolean;
}

/** Thả một đàn mực mang từ vào cảnh. Rời trang thì cả đàn tự lặn mất. */
export function useActors(roles: readonly Role[]): Actor[] {
  const kept = useRef(new Map<string, Actor>());
  const actors = useMemo(
    () =>
      roles.map(({ key, home, show, skin, ...rest }) => {
        // Từ nào đang bơi thì vẫn là con ấy, chỉ đổi màu và chỗ đậu.
        const actor = kept.current.get(key) ?? newActor({ skin, ...rest });
        kept.current.set(key, actor);
        return Object.assign(actor, { home, show, skin });
      }),
    [roles],
  );
  useLayoutEffect(() => {
    sea.actors = actors;
    sea.wake();
  }, [actors]);
  useEffect(
    () => () => {
      const last = sea.actors;
      for (const actor of last) actor.show = false;
      sea.wake();
      setTimeout(() => {
        if (sea.actors !== last) return;
        sea.actors = [];
        sea.wake();
      }, 500);
    },
    [],
  );
  return actors;
}
