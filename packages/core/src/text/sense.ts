import type { DictionarySense, PartOfSpeech } from '../types.ts';
import type { Token } from './tokenize.ts';

const DETERMINER = new Set('a an the this that these those my your his her its our their some any no each every another'.split(' '));
const MODAL = new Set('to will would can could shall should may might must do does did not never please let'.split(' '));
const SUBJECT = new Set('i you he she it we they who'.split(' '));
const BE = new Set('am is are was were be been being very so too quite more most less really extremely'.split(' '));
const PREPOSITION = new Set('of in on at for with from by into about as between without during'.split(' '));

const FUNCTION_WORD = /^(and|or|but|that|which|who|when|where|if|than|to|has|have|had|can|will|would|could|should|may|might|must|do|does|did|not)$/;
const NOUN_ENDING = /(tion|sion|ment|ness|ity|ism|ist|ship|hood|ance|ence|dom)$/;

/** Đoán từ loại từ hàng xóm hai bên. Chỉ là gợi ý để xếp nghĩa, không phải phân tích cú pháp. */
export function guessPos(tokens: readonly Token[], index: number): PartOfSpeech | null {
  const word = tokens[index]!.text.toLowerCase();
  const prev = tokens[index - 1]?.text.toLowerCase() ?? '';
  const next = tokens[index + 1]?.text.toLowerCase() ?? '';
  if (word.endsWith('ly') && word.length > 4) return 'adv';
  if (MODAL.has(prev) || SUBJECT.has(prev)) return 'verb';
  if (DETERMINER.has(prev) || PREPOSITION.has(prev)) {
    // "a profound effect": có danh từ theo sau thì từ này thường là tính từ. "The drought forced…" thì không.
    const nounFollows = /^[a-z]/.test(next) && !FUNCTION_WORD.test(next) && !PREPOSITION.has(next) && !BE.has(next) && !DETERMINER.has(next) && !next.endsWith('ed') && !next.endsWith('ly');
    return nounFollows && !NOUN_ENDING.test(word) ? 'adj' : 'noun';
  }
  if (BE.has(prev)) return /ing$/.test(word) ? 'verb' : 'adj';
  if (DETERMINER.has(next)) return 'verb';
  return null;
}

const FILLER = new Set('sự việc cái con người một các những và hoặc của cho với là được có không ở trong ra vào đi lại làm'.split(' '));

/** Mức nghĩa tiếng Việt xuất hiện trong bản dịch cả câu (0..1). */
export function glossOverlap(gloss: string, translation: string): number {
  const haystack = ` ${translation.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  let best = 0;
  for (const part of gloss.toLowerCase().replace(/\([^)]*\)/g, ' ').split(/[,;.]/)) {
    const words = part.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
    const core = words[0] === 'sự' || words[0] === 'việc' || words[0] === 'tính' ? words.slice(1) : words;
    if (!core.length) continue;
    if (haystack.includes(` ${core.join(' ')} `) && !(core.length === 1 && FILLER.has(core[0]!))) {
      best = Math.max(best, Math.min(1, 0.55 + core.length * 0.2));
      continue;
    }
    for (let i = 0; i + 1 < core.length; i++) if (haystack.includes(` ${core[i]} ${core[i + 1]} `)) best = Math.max(best, 0.5);
  }
  return best;
}

export interface RankedSense {
  sense: DictionarySense;
  index: number;
  score: number;
}

/**
 * Xếp nghĩa theo ngữ cảnh mà không cần AI: nghĩa nào có mặt trong bản dịch cả câu
 * và đúng từ loại thì lên đầu; còn lại giữ thứ tự của từ điển.
 */
export function rankSenses(senses: readonly DictionarySense[], hint: { pos?: PartOfSpeech | null; translation?: string }): RankedSense[] {
  return senses
    .map((sense, index) => ({
      sense,
      index,
      score: (hint.pos && sense.pos === hint.pos ? 1 : 0) + (hint.translation ? glossOverlap(sense.gloss, hint.translation) * 3 : 0) - index * 0.01,
    }))
    .sort((a, b) => b.score - a.score);
}
