/** Mỗi từ là một con mực, gặp ở đâu cũng đúng con ấy: màu theo độ nhớ, dáng theo mặt chữ. */
import { paintSquid, seedOf, type Skin, skinOf } from '@lexiflow/design/squid.ts';
import { useEffect, useRef } from 'react';
import type { WordView } from '../app/data.tsx';
import { sea, useFrame } from '../sea/index.ts';

export const squidOf = (word: Pick<WordView, 'term' | 'status' | 'strength'>) => ({ skin: skinOf(word), seed: seedOf(word.term) });

/** Mười dáng là đủ thấy mỗi con mỗi khác; kho nghìn từ cũng chỉ phải vẽ chừng ấy ảnh. */
const POSES = 10;
const sprites = new Map<string, HTMLCanvasElement>();
/** Ảnh một con mực đứng yên, để dán lên canvas khác. */
export function squidSprite(skin: Skin, seed: number, size: number): HTMLCanvasElement {
  const pose = seed % POSES;
  const key = `${skin} ${pose} ${size}`;
  let canvas = sprites.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    paintSquid(canvas, size, { skin, seed: pose + 1, time: 2.4, look: [0.25, 0.1] });
    sprites.set(key, canvas);
  }
  return canvas;
}
const pictures = new WeakMap<HTMLCanvasElement, string>();
function picture(sprite: HTMLCanvasElement): string {
  const url = pictures.get(sprite) ?? sprite.toDataURL();
  pictures.set(sprite, url);
  return url;
}

/** Con mực đứng yên, dùng cho danh sách dài. */
export function SquidIcon({ skin, seed, size }: { skin: Skin; seed: number; size: number }) {
  return <img className="squid" src={picture(squidSprite(skin, seed, size))} width={Math.round(size * 0.96)} height={size} alt="" />;
}

type Look = readonly [number, number];

/** Con mực bơi tại chỗ, mắt nhìn theo con trỏ. Đổi từ hay đổi màu thì đốm sắc tố nở bừng lên một lúc. */
export function LiveSquid({ skin, seed, size, look, hat = false, className }: { skin: Skin; seed: number; size: number; look?: Look; hat?: boolean; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const flash = useRef(0);
  useEffect(() => void (flash.current = 1.4), [skin, seed]);
  useFrame((dt) => {
    const el = canvas.current!;
    const box = el.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) return;
    flash.current = dt ? Math.max(0, flash.current - dt * 1.4) : 0;
    paintSquid(el, size, { skin, seed, hat, time: sea.time, flash: flash.current, look: look ?? gaze(box) });
  });
  return <canvas ref={canvas} className={className} style={{ width: size * 0.96, height: size }} aria-hidden="true" />;
}

function gaze(box: DOMRect): Look {
  const { on, x, y } = sea.pointer;
  if (!on) return [-0.5, 0.4];
  const [dx, dy] = [x - (box.left + box.width / 2), y - (box.top + box.height / 2)];
  const far = Math.max(140, Math.hypot(dx, dy));
  return [dx / far, dy / far];
}
