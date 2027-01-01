import type { Grade } from '@lexiflow/core';
import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { sea } from '../../sea/index.ts';
import type { Session } from './useSession.ts';

const FORCE = 1150;

/** Nối lượt ôn với con mực đang mắc câu: tới từ nào thì con ấy bơi lên `perch`, chấm xong thì nó rời đi. */
export function useHero({ step, turn, answer }: Session, perch: RefObject<HTMLElement | null>): void {
  const measure = () => {
    const box = perch.current?.getBoundingClientRect();
    sea.catch.spot = box ? { x: box.left + box.width / 2, y: box.top + scrollY + box.height / 2, size: Math.min(box.height * 0.94, box.width * 1.1, 350) } : null;
  };
  useLayoutEffect(measure);
  useEffect(() => sea.onResize(measure), []);

  const grade = useRef<Grade>(1);
  useEffect(() => {
    if (!step) return;
    grade.current = 1;
    sea.catch.bring(step.skin, step.seed, sea);
    return () => sea.catch.release(grade.current);
  }, [turn]);
  // Đứng sau đoạn trên thì lúc rời trang, con mực cuối cùng mới kịp rời đi rồi chỗ đậu mới bị dẹp.
  useEffect(() => () => sea.catch.drop(), []);

  useEffect(() => {
    if (!answer || !step) return;
    grade.current = answer.grade;
    if (step.exercise.mode === 'flashcard') return sea.catch.release(answer.grade);
    // Bài có đáp án thì nó nán lại xem kết quả: đúng thì bừng màu, sai thì giật mình xịt mực.
    sea.catch.mood = answer.grade > 1 ? 1 : 0.5;
    if (answer.grade === 1) return squirt();
  }, [answer, step]);
  // Biển đứng yên thì mỗi lần gọi chỉ vẽ một khung, nên gọi sau cùng, khi mấy việc ở trên đã xong.
  useEffect(() => sea.wake());
}

/** Xịt một cụm mực xuống dưới cho tan dần, không che phần chữ. Máy đứng yên hoặc màn hẹp thì thôi. */
function squirt(): (() => void) | undefined {
  const { ink } = sea;
  if (!ink || sea.w < 760) return;
  let i = 0;
  const timer = setInterval(() => {
    const from = sea.catch.mouth;
    if (!from || i++ > 6) return clearInterval(timer);
    ink.jet(from[0], from[1], -260 + i * 40, FORCE * 0.55, { ink: 0.3, radius: 16 + i * 2 });
  }, 34);
  return () => clearInterval(timer);
}

/** Con mực phun mực trùm kín `box` khi `hidden`; mở ra thì mực tan. Rê chuột ngang qua thì mực bị khuấy theo tay. */
export function useInkCover(box: RefObject<HTMLElement | null>, hidden: boolean): void {
  useEffect(() => {
    const { ink } = sea;
    if (!ink || !hidden) return;
    const area = () => {
      const { left, top, width, height } = box.current!.getBoundingClientRect();
      return { x: left - 30, y: top - 4, width: width + 60, height: height + 8 };
    };
    const force = FORCE * Math.min(1, 0.45 + sea.w / 1900);
    let i = 0;
    const spit = () => {
      const from = sea.catch.mouth;
      if (!from) return;
      if (i > 10) {
        sea.catch.mood = 0.1;
        return clearInterval(timer);
      }
      const { x, y, width, height } = area();
      const [dx, dy] = [x + width * (0.24 + i * 0.05) - from[0], y + height * (0.35 + (i % 3) * 0.15) - from[1]];
      const far = Math.hypot(dx, dy) || 1;
      ink.jet(from[0] + (dx * i) / 14, from[1] + (dy * i) / 14, (dx / far) * force, (dy / far) * force + Math.sin(i * 2) * force * 0.17, { ink: 0.4, radius: ((17 + i * 2.6) * force) / FORCE });
      sea.catch.mood = 1;
      if (i++ === 3) ink.cover = area();
    };
    let timer: ReturnType<typeof setInterval> | undefined;
    // Đợi nó bơi tới nơi đã.
    const start = setTimeout(() => (timer = setInterval(spit, 34)), 330);
    const follow = sea.onFrame(() => {
      if (ink.cover && box.current) ink.cover = area();
    });
    const stir = (e: PointerEvent) => ink.cover && ink.jet(e.clientX, e.clientY, e.movementX * 34, e.movementY * 34, { ink: 0, radius: 30 });
    window.addEventListener('pointermove', stir);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      follow();
      window.removeEventListener('pointermove', stir);
      ink.clear();
      // Lộ đáp án rồi thì nó hồi hộp nhìn sang.
      Object.assign(sea.catch, { mood: 0.9, gaze: sea.w < 760 ? [0.1, 0.9] : [0.9, 0.15] });
    };
  }, [box, hidden]);
}
