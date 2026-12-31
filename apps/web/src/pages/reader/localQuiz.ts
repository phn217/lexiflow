import { analyzeText, type Coverage, type GapWord, type LemmaIndex, makeCloze } from '@lexiflow/core';
import type { Quiz } from '@lexiflow/core/ai.ts';
import { dictionary, lemmaIndex } from '../../app/services.ts';

const QUESTIONS = 5;
/** Từ quá phổ biến thì điền kiểu gì cũng đúng, không đáng hỏi. */
const COMMON = 1200;

/** Bài điền từ tạo ngay trên máy từ chính câu trong bài, dùng khi không có AI. */
export async function localQuiz(text: string, coverage: Coverage, random: () => number = Math.random): Promise<Quiz> {
  const lemmas: LemmaIndex = await lemmaIndex();
  const easier = analyzeText(text, lemmas, { vocabularySize: COMMON, known: new Set(), studying: new Set() });
  const seen = new Set<string>();
  const pool = [...coverage.gaps, ...easier.gaps].filter((g) => !seen.has(g.lemma) && !!seen.add(g.lemma) && g.surface === g.surface.toLowerCase());
  const usable = pool.filter((g) => makeCloze(g) && g.sentence.length > 30);
  const picked = spread(usable, QUESTIONS);
  const questions = await Promise.all(
    picked.map(async (g) => {
      const cloze = makeCloze(g)!;
      const wrong = pool.filter((o) => o.lemma !== g.lemma).map((o) => ({ o, s: likeness(o, g) + random() })).sort((a, b) => b.s - a.s).slice(0, 3).map((x) => x.o.surface);
      const answer = Math.floor(random() * (wrong.length + 1));
      const { matches } = await dictionary.lookup({ text: g.surface, sentence: g.sentence, offset: cloze.before.length });
      return { question: `${cloze.before}____${cloze.after}`, options: wrong.toSpliced(answer, 0, g.surface), answer, why_vi: `${g.lemma}: ${matches[0]?.senses[0]?.gloss ?? ''}`, evidence: g.sentence };
    }),
  );
  return { questions: questions.filter((q) => q.options.length === 4) };
}

/** Rải câu hỏi đều khắp danh sách thay vì lấy năm từ đầu. */
function spread<T>(list: readonly T[], count: number): T[] {
  if (list.length <= count) return [...list];
  return Array.from({ length: count }, (_, i) => list[Math.floor((i * list.length) / count)]!);
}

/** Cùng đuôi (ed, ing, ly, s…) thì khó loại trừ bằng ngữ pháp hơn. */
function likeness(a: GapWord, b: GapWord): number {
  const ending = (w: string) => /(ed|ing|ly|tion|ment|ness|ous|ive|al|s)$/.exec(w)?.[0] ?? '';
  return (ending(a.surface) === ending(b.surface) ? 3 : 0) + (Math.abs(a.surface.length - b.surface.length) < 3 ? 1 : 0);
}
