import { buildExercise, buildQueue, type Exercise, type Grade, recall, statusOf } from '@lexiflow/core';
import { seedOf, type Skin, skinOf } from '@lexiflow/design/squid.ts';
import { getLocal, setLocal } from '@lexiflow/store';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { db, library } from '../../app/services.ts';

export type ModeChoice = Exercise['mode'] | 'mix';

export interface Answer {
  grade: Grade;
  /** Chữ người học đã gõ hoặc id lựa chọn đã bấm. */
  given: string;
  /** Lời nhắn thêm: sai chính tả, đã xem gợi ý… */
  note?: string;
}

interface Step {
  id: string;
  exercise: Exercise;
  /** Con mực mang từ này, với màu lúc chưa trả lời. */
  skin: Skin;
  seed: number;
}

interface Done {
  id: string;
  grade: Grade;
  /** Hẹn gặp lại lúc nào. */
  due: number;
  reviewId: string;
  confusedWith: string;
  /** Hàng đợi trước khi chấm, để hoàn tác quay lại đúng chỗ. */
  before: string[];
}

/** Từ quên quay lại sau vài từ khác, nhưng không quá ba lần trong một lượt. */
const RETURN_AFTER = 4;
const MAX_REPEATS = 3;
const SOON = 20 * 60_000;

export function useSession(ids: readonly string[] | null) {
  const { words, byId, cards, preferences } = useData();
  const [queue, setQueue] = useState<string[] | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [done, setDone] = useState<Done[]>([]);
  const [mode, setMode] = useState<ModeChoice>('mix');
  const [startedAt] = useState(Date.now);
  const data = useRef({ words, byId });
  data.current = { words, byId };
  const busy = useRef(false);

  const show = useCallback(async (list: string[], choice: ModeChoice) => {
    // Từ có thể vừa bị xoá ở thẻ khác: bỏ qua cho tới khi gặp từ còn tồn tại.
    while (list.length && !data.current.byId.has(list[0]!)) list = list.slice(1);
    setQueue(list);
    setAnswer(null);
    const word = list.length ? data.current.byId.get(list[0]!)! : null;
    if (!word) return setStep(null);
    const card = await db.cards.get(word.id);
    const now = Date.now();
    const status = statusOf(card, word.known, now);
    const exercise = buildExercise(word, word.contexts, status, data.current.words, { only: choice === 'mix' ? undefined : choice });
    setStep({ id: word.id, exercise, skin: skinOf({ status, strength: card ? recall(card, now) : 1 }), seed: seedOf(word.term) });
  }, []);

  useEffect(() => {
    let current = true;
    void (async () => {
      const [saved, learned] = await Promise.all([getLocal<ModeChoice>(db, 'reviewMode', 'mix'), library.learnedToday()]);
      if (!current) return;
      setMode(saved);
      await show(ids ? [...ids] : buildQueue(words, cards, Date.now(), preferences.dailyNew - learned), saved);
    })();
    return () => {
      current = false;
    };
    // Hàng đợi chốt một lần lúc mở; dữ liệu đổi trong lúc ôn không được xáo lại lượt đang làm.
  }, []);

  const advance = async (rest: string[], id: string, comeBack: boolean, entry: Done) => {
    const repeats = [...done, entry].filter((d) => d.id === id).length;
    const next = comeBack && repeats < MAX_REPEATS ? rest.toSpliced(Math.min(RETURN_AFTER, rest.length), 0, id) : rest;
    await show(next, mode);
  };

  /** Ghi kết quả ngay khi trả lời, để đóng trang giữa chừng cũng không mất. */
  const submit = async (given: Answer, { next = false, confusedWith = '' } = {}) => {
    if (!step || !queue || answer || busy.current) return;
    busy.current = true;
    const { review, card } = await library.review(step.id, given.grade, step.exercise.mode, confusedWith);
    const entry: Done = { id: step.id, grade: given.grade, due: card.due, reviewId: review.id, confusedWith, before: queue };
    setDone((old) => [...old, entry]);
    setAnswer(given);
    pending.current = { entry, comeBack: card.due - Date.now() < SOON };
    busy.current = false;
    if (next) setTimeout(() => void proceed(), 430);
  };
  const pending = useRef<{ entry: Done; comeBack: boolean } | null>(null);

  const proceed = async () => {
    const last = pending.current;
    if (!last) return;
    pending.current = null;
    const rest = last.entry.before.slice(1);
    await advance(rest, last.entry.id, last.comeBack, last.entry);
  };

  /** Người học thấy máy chấm chưa đúng, ví dụ gõ một từ đồng nghĩa cũng hợp câu. */
  const regrade = async (grade: Grade) => {
    const last = done.at(-1);
    if (!last || !answer) return;
    await library.undoReview(last.reviewId);
    const { review, card } = await library.review(last.id, grade, step!.exercise.mode);
    const entry = { ...last, grade, due: card.due, reviewId: review.id, confusedWith: '' };
    setDone((old) => [...old.slice(0, -1), entry]);
    setAnswer({ ...answer, grade });
    pending.current = { entry, comeBack: card.due - Date.now() < SOON };
  };

  const undo = async () => {
    const last = done.at(-1);
    if (!last) return;
    pending.current = null;
    await library.undoReview(last.reviewId);
    setDone((old) => old.slice(0, -1));
    await show(last.before, mode);
  };

  const changeMode = async (choice: ModeChoice) => {
    setMode(choice);
    await setLocal(db, 'reviewMode', choice);
    if (queue && !answer) await show(queue, choice);
  };

  /** Đổi mỗi khi sang từ khác, kể cả khi vẫn là từ ấy quay lại lần nữa. */
  const turn = step ? `${step.id} ${done.length - (answer ? 1 : 0)}` : null;
  return { ready: queue !== null, queue: queue ?? [], step, turn, answer, done, mode, startedAt, submit, proceed, regrade, undo, changeMode };
}

export type Session = ReturnType<typeof useSession>;
