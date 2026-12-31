import type { LearningStatus, ReviewMode, Word, WordContext } from '../types.ts';
import { editDistance, looksAlike } from './confusables.ts';

export interface Cloze {
  before: string;
  answer: string;
  after: string;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Khoét đúng dạng chữ đã gặp ra khỏi câu gốc. */
export function makeCloze(context: Pick<WordContext, 'sentence' | 'surface'>): Cloze | null {
  if (!context.surface || !context.sentence) return null;
  const m = new RegExp(`(?<![A-Za-z])${escape(context.surface).replace(/\s+/g, '\\s+')}(?![A-Za-z])`, 'i').exec(context.sentence);
  if (!m || m[0].length >= context.sentence.length - 3) return null;
  return { before: context.sentence.slice(0, m.index), answer: m[0], after: context.sentence.slice(m.index + m[0].length) };
}

export type AnswerCheck = 'exact' | 'typo' | 'wrong';

/** So đáp án gõ tay; chấp nhận dạng gốc và tha một lỗi gõ ở từ đủ dài. */
export function checkAnswer(input: string, accepted: readonly string[]): AnswerCheck {
  const norm = (s: string) => s.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
  const given = norm(input);
  if (!given) return 'wrong';
  const targets = accepted.map(norm).filter(Boolean);
  if (targets.includes(given)) return 'exact';
  return targets.some((t) => t.length >= 5 && editDistance(given, t, 1) <= 1) ? 'typo' : 'wrong';
}

export interface Exercise {
  mode: Extract<ReviewMode, 'flashcard' | 'choice' | 'cloze' | 'type'>;
  word: Word;
  context: WordContext | null;
  cloze: Cloze | null;
  /** Các từ để chọn, đã trộn, có cả đáp án. Rỗng nếu không phải trắc nghiệm. */
  options: { id: string; term: string; meaning: string }[];
}

function shuffle<T>(list: T[], random: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** Đáp án nhiễu: ưu tiên từ dễ lẫn, rồi cùng từ loại, để không chọn mò được. */
export function pickDistractors(word: Word, pool: readonly Word[], count: number, random: () => number): Word[] {
  const meaning = word.meaning.toLowerCase();
  const usable = pool.filter((w) => w.id !== word.id && w.kind !== 'sentence' && w.meaning && w.meaning.toLowerCase() !== meaning);
  const score = (w: Word) => (looksAlike(w.term, word.term) ? 4 : 0) + (w.pos === word.pos ? 2 : 0) + (w.topic && w.topic === word.topic ? 1 : 0) + random();
  return usable.map((w) => ({ w, s: score(w) })).sort((a, b) => b.s - a.s).slice(0, count).map((x) => x.w);
}

/**
 * Chọn dạng bài theo độ chín của từ: mới thì lật thẻ, đang học thì chọn hoặc điền,
 * nhớ chắc thì phải tự gõ ra. `only` là dạng người học tự chọn; từ không làm được dạng đó thì lật thẻ.
 */
export function buildExercise(
  word: Word,
  contexts: readonly WordContext[],
  status: LearningStatus,
  pool: readonly Word[],
  { only, random = Math.random }: { only?: Exercise['mode'] | undefined; random?: () => number } = {},
): Exercise {
  const usable = contexts.map((context) => ({ context, cloze: makeCloze(context) })).filter((c) => c.cloze !== null);
  const picked = usable.length ? usable[Math.floor(random() * usable.length)]! : null;
  const context = picked?.context ?? contexts[0] ?? null;
  const cloze = picked?.cloze ?? null;
  const base: Exercise = { mode: 'flashcard', word, context, cloze, options: [] };
  if (word.kind === 'sentence' || !word.meaning) return base;

  const distractors = pickDistractors(word, pool, 3, random);
  const canType = word.term.length <= 24;
  const possible = new Set<Exercise['mode']>(['flashcard']);
  if (distractors.length === 3) possible.add('choice');
  if (canType) possible.add('type');
  if (canType && cloze) possible.add('cloze');

  const mix: Record<LearningStatus, Exercise['mode'][]> = {
    new: ['flashcard'],
    known: ['flashcard'],
    learning: ['choice', 'choice', 'cloze', 'flashcard'],
    fading: ['type', 'cloze', 'choice', 'flashcard'],
    mastered: ['type', 'cloze', 'flashcard'],
  };
  const modes = (only ? [only] : mix[status]).filter((m) => possible.has(m));
  const mode = modes.length ? modes[Math.floor(random() * modes.length)]! : 'flashcard';
  if (mode !== 'choice') return { ...base, mode };
  const options = shuffle([word, ...distractors], random).map(({ id, term, meaning }) => ({ id, term, meaning }));
  return { ...base, mode, options };
}
