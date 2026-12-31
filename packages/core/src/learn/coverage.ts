import type { CefrLevel } from '../types.ts';
import { CEFR_LEVELS } from '../types.ts';
import { lemmatize } from '../text/lemma.ts';
import { sentenceAt, tokenize } from '../text/tokenize.ts';

/** 20.000 từ gốc phổ biến nhất kèm cấp độ, nạp từ dictionary/data/lemmas.txt. */
export class LemmaIndex {
  readonly words: readonly string[];
  readonly #rank = new Map<string, number>();
  readonly #level: Uint8Array;
  readonly #listed: Uint8Array;

  constructor(source: string) {
    const lines = source.trim().split('\n');
    this.words = lines.map((l) => l.slice(0, l.indexOf(' ')));
    this.#level = new Uint8Array(lines.length);
    this.#listed = new Uint8Array(lines.length);
    lines.forEach((line, i) => {
      const code = line.at(-1)!;
      const listed = code >= '1' && code <= '6';
      this.#rank.set(this.words[i]!, i + 1);
      this.#listed[i] = listed ? 1 : 0;
      this.#level[i] = listed ? Number(code) - 1 : 'abcdef'.indexOf(code);
    });
  }

  has(word: string): boolean {
    return this.#rank.has(word);
  }
  isHeadword(word: string): boolean {
    const r = this.#rank.get(word);
    return r !== undefined && this.#listed[r - 1] === 1;
  }
  rank(lemma: string): number {
    return this.#rank.get(lemma) ?? 0;
  }
  level(lemma: string): CefrLevel | '' {
    const r = this.#rank.get(lemma);
    return r ? CEFR_LEVELS[this.#level[r - 1]!]! : '';
  }
}

export interface KnownModel {
  /** Ước lượng số từ gốc phổ biến người học đã biết (từ bài đo nhanh). */
  vocabularySize: number;
  /** Từ đã nhớ chắc hoặc tự đánh dấu biết. */
  known: ReadonlySet<string>;
  /** Từ đã lưu nhưng chưa chắc: vẫn tính là chưa biết. */
  studying: ReadonlySet<string>;
}

/**
 * Từ được CEFR xếp A1–B2 nhưng hiếm gặp trong phụ đề phim ("behaviour", "crowded") vẫn là từ người học đã qua:
 * có chừng này từ gốc thì coi như đã biết hết từ được xếp ở cấp đó.
 */
const SIZE_FOR_LEVEL: Partial<Record<CefrLevel, number>> = { A1: 1200, A2: 2500, B1: 5000, B2: 9000 };

export function knows(model: KnownModel, lemma: string, rank: number, listedLevel: CefrLevel | '' = ''): boolean {
  if (model.known.has(lemma)) return true;
  if (model.studying.has(lemma)) return false;
  if (rank > 0 && rank <= model.vocabularySize) return true;
  return listedLevel !== '' && model.vocabularySize >= (SIZE_FOR_LEVEL[listedLevel] ?? Infinity);
}

export interface GapWord {
  lemma: string;
  count: number;
  rank: number;
  level: CefrLevel | '';
  studying: boolean;
  /** Câu đầu tiên có từ này trong bài. */
  sentence: string;
  surface: string;
}

export interface Coverage {
  /** Tổng số chữ tiếng Anh tính được (bỏ tên riêng và chữ lạ). */
  running: number;
  known: number;
  /** 0..1 */
  ratio: number;
  /** Từ chưa biết, từ nào gỡ được nhiều chữ nhất đứng trước. */
  gaps: GapWord[];
  level: CefrLevel | '';
}

/** Dưới mức này đọc rất vất vả; từ mức sau thì đọc thoải mái (Nation 2006; Laufer 2010). */
export const COVERAGE_HARD = 0.95;
export const COVERAGE_EASY = 0.98;

export function analyzeText(text: string, lemmas: LemmaIndex, model: KnownModel): Coverage {
  const gaps = new Map<string, GapWord & { at: number }>();
  const levels = [0, 0, 0, 0, 0, 0];
  let running = 0;
  let known = 0;
  for (const token of tokenize(text)) {
    for (const [part, at] of splitHyphen(token.text, token.start)) {
      const lemma = lemmatize(part, lemmas);
      const rank = lemmas.rank(lemma);
      // Chữ không có trong danh sách phần lớn là tên riêng, ký hiệu, lỗi tách chữ: không tính.
      if (!rank && !model.studying.has(lemma) && !model.known.has(lemma)) continue;
      running++;
      const level = lemmas.level(lemma);
      if (level) levels[CEFR_LEVELS.indexOf(level)]!++;
      if (knows(model, lemma, rank, lemmas.isHeadword(lemma) ? level : '')) {
        known++;
        continue;
      }
      const gap = gaps.get(lemma);
      if (gap) gap.count++;
      else gaps.set(lemma, { lemma, count: 1, rank, level, studying: model.studying.has(lemma), sentence: '', surface: part, at });
    }
  }
  const ordered = [...gaps.values()].sort((a, b) => b.count - a.count || (a.rank || 1e9) - (b.rank || 1e9));
  return {
    running,
    known,
    ratio: running ? known / running : 1,
    gaps: ordered.map(({ at, ...gap }) => ({ ...gap, sentence: sentenceAt(text, at).sentence })),
    level: textLevel(levels, running),
  };
}

function* splitHyphen(text: string, start: number): Generator<[string, number]> {
  const bare = text.replace(/['’](s|ll|re|ve|d|m|t)$/i, (m) => (/t$/i.test(m) ? m : ''));
  if (/n['’]t$/i.test(bare) || /^i$/i.test(bare)) return;
  let at = start;
  for (const part of bare.split('-')) {
    if (part.length > 1 || /^a$/i.test(part)) yield [part, at];
    at += part.length + 1;
  }
}

/** Cấp độ của bài: cấp thấp nhất mà người ở cấp đó đã biết ít nhất 95% số chữ. */
function textLevel(levels: readonly number[], running: number): CefrLevel | '' {
  if (running < 30) return '';
  let sum = 0;
  for (let i = 0; i < 6; i++) {
    sum += levels[i]!;
    if (sum / running >= COVERAGE_HARD) return CEFR_LEVELS[i]!;
  }
  return 'C2';
}

/** Tỉ lệ hiểu bài sau khi học k từ đầu danh sách; phần tử 0 là hiện tại. */
export function coverageCurve(c: Coverage, max = 40): number[] {
  const curve = [c.ratio];
  let known = c.known;
  for (const gap of c.gaps.slice(0, max)) curve.push((known += gap.count) / c.running);
  return curve;
}

/** Số từ ít nhất cần học để đạt tỉ lệ mong muốn; null nếu học hết danh sách cũng chưa tới. */
export function wordsToReach(c: Coverage, target: number): number | null {
  if (c.ratio >= target) return 0;
  let known = c.known;
  for (let i = 0; i < c.gaps.length; i++) {
    known += c.gaps[i]!.count;
    if (known / c.running >= target) return i + 1;
  }
  return null;
}
