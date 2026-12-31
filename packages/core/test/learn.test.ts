import { describe, expect, it } from 'vitest';
import { analyzeText, coverageCurve, LemmaIndex, wordsToReach } from '../src/learn/coverage.ts';
import { confusedPairs, editDistance, looksAlike } from '../src/learn/confusables.ts';
import { buildExercise, checkAnswer, makeCloze } from '../src/learn/exercises.ts';
import { formatInterval, newCard, rate, recall, replay, statusOf } from '../src/learn/memory.ts';
import { BANDS, buildPlacement, scorePlacement } from '../src/learn/placement.ts';
import type { Review, Word, WordContext } from '../src/types.ts';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1);
const row = { updatedAt: T0, deleted: 0, dirty: 0 } as const;
export const word = (term: string, extra: Partial<Word> = {}): Word => ({
  id: `en:${term}`, term, kind: term.includes(' ') ? 'phrase' : 'word', pos: 'noun', ipa: '', meaning: `nghĩa của ${term}`, note: '', cefr: '', cefrEstimated: false,
  topic: 'general', tags: [], collections: [], known: false, synonyms: [], createdAt: T0, ...row, ...extra,
});
const context = (wordId: string, surface: string, sentence: string): WordContext => ({
  id: `${wordId}|${sentence}`, wordId, surface, sentence, translation: '', meaning: '', title: '', url: '', createdAt: T0, ...row,
});
const review = (id: string, wordId: string, grade: 1 | 2 | 3 | 4, at: number, confusedWith = ''): Review => ({ id, wordId, grade, at, mode: 'flashcard', confusedWith, ...row });

describe('trí nhớ (FSRS)', () => {
  it('nhớ tốt thì khoảng cách dài dần', () => {
    let card = newCard('a', T0);
    let now = T0;
    const gaps: number[] = [];
    for (let i = 0; i < 6; i++) {
      card = rate(card, 3, now);
      gaps.push(card.due - now);
      now = card.due;
    }
    expect(gaps.at(-1)!).toBeGreaterThan(gaps[2]! * 3);
    expect(statusOf(card, false, now - DAY)).toBe('mastered');
  });
  it('mực phai dần theo thời gian', () => {
    let card = rate(newCard('a', T0), 4, T0);
    card = rate(card, 3, card.due);
    const fresh = recall(card, card.lastReview);
    const later = recall(card, card.lastReview + 60 * DAY);
    expect(fresh).toBeCloseTo(1, 2);
    expect(later).toBeLessThan(fresh);
    expect(statusOf(card, false, card.due + DAY)).toBe('fading');
  });
  it('gộp lịch sử hai máy theo thứ tự nào cũng ra một kết quả', () => {
    const phone = [review('p1', 'a', 3, T0), review('p2', 'a', 3, T0 + DAY)];
    const laptop = [review('l1', 'a', 1, T0 + 3 * DAY)];
    expect(replay('a', T0, [...phone, ...laptop])).toEqual(replay('a', T0, [...laptop, ...phone.reverse()]));
  });
  it('trạng thái cơ bản', () => {
    expect(statusOf(undefined, false, T0)).toBe('new');
    expect(statusOf(newCard('a', T0), false, T0)).toBe('new');
    expect(statusOf(newCard('a', T0), true, T0)).toBe('known');
    expect(statusOf(rate(newCard('a', T0), 3, T0), false, T0 + 1000)).toBe('learning');
  });
  it('từ đang học mà để quá hạn thì chuyển sang phai, và độ nhớ tính theo phần lẻ của ngày', () => {
    const card = rate(newCard('a', T0), 3, T0);
    expect(statusOf(card, false, card.due + 60_000)).toBe('learning');
    expect(statusOf(card, false, card.due + DAY)).toBe('fading');
    expect(recall(card, T0 + DAY / 2)).toBeLessThan(recall(card, T0 + DAY / 24));
  });
  it('ghi khoảng cách cho người đọc', () => {
    expect([10 * 60_000, 5 * 3_600_000, 3 * DAY, 65 * DAY, 400 * DAY].map(formatInterval)).toEqual(['10 phút', '5 giờ', '3 ngày', '2 tháng', '1,1 năm']);
  });
});

describe('độ phủ từ vựng của bài đọc', () => {
  const lemmas = new LemmaIndex('the 1\nbe 1\ncat 1\nsit 1\non 1\nmat 2\na 1\nephemeral f\nresilient 5\ndog 1\nand 1');
  const model = { vocabularySize: 7, known: new Set<string>(), studying: new Set<string>() };
  const text = 'The cat sat on the mat. The dog was resilient and the resilient cat was ephemeral. Zyxxon!';

  it('tính đúng tỉ lệ biết và bỏ qua tên riêng', () => {
    const c = analyzeText(text, lemmas, model);
    expect(c.running).toBe(16);
    expect(c.gaps.map((g) => [g.lemma, g.count])).toEqual([['resilient', 2], ['ephemeral', 1], ['dog', 1], ['and', 1]]);
    expect(c.known).toBe(11);
  });
  it('từ đang học vẫn tính là chưa biết, từ đã nhớ thì tính là biết', () => {
    const c = analyzeText(text, lemmas, { ...model, known: new Set(['resilient']), studying: new Set(['cat']) });
    expect(c.gaps.find((g) => g.lemma === 'cat')?.studying).toBe(true);
    expect(c.gaps.some((g) => g.lemma === 'resilient')).toBe(false);
  });
  it('chỉ ra số từ ít nhất cần học', () => {
    const c = analyzeText(text, lemmas, model);
    expect(wordsToReach(c, 0.8)).toBe(1);
    expect(wordsToReach(c, 1)).toBe(4);
    expect(coverageCurve(c).at(-1)).toBeCloseTo(1);
  });
  it('từ CEFR cấp thấp nhưng hiếm trong bảng tần suất vẫn tính là đã biết khi vốn từ đủ lớn', () => {
    const rare = new LemmaIndex(['the 1', ...Array.from({ length: 30 }, (_, i) => `w${String.fromCharCode(97 + (i % 26))}${i > 25 ? 'x' : ''} f`), 'behaviour 2', 'notion 4', 'gizmo b'].join('\n'));
    const gaps = (vocabularySize: number) => analyzeText('the behaviour the notion the gizmo', rare, { ...model, vocabularySize }).gaps.map((g) => g.lemma);
    expect(gaps(20)).toEqual(['behaviour', 'notion', 'gizmo']);
    // Hạng 32–34 vẫn lớn hơn 25; chỉ từ được xếp cấp thật ("2") mới được tính theo cấp, cấp ước lượng ("b") thì không.
    const big = new LemmaIndex([...Array.from({ length: 3200 }, (_, i) => `z${i.toString(26).replace(/\d/g, (d) => 'qrstuvwxyz'[+d]!)}z f`), 'behaviour 2', 'notion 4', 'gizmo b'].join('\n'));
    expect(analyzeText('behaviour notion gizmo', big, { ...model, vocabularySize: 3000 }).gaps.map((g) => g.lemma)).toEqual(['notion', 'gizmo']);
  });
  it('kèm câu có chứa từ', () => expect(analyzeText(text, lemmas, model).gaps[0]!.sentence).toBe('The dog was resilient and the resilient cat was ephemeral.'));
});

describe('bài đo vốn từ', () => {
  const letters = (i: number): string => (i < 26 ? '' : letters(Math.floor(i / 26))) + 'abcdefghijklmnopqrstuvwxyz'[i % 26]!;
  const lemmas = new LemmaIndex(Array.from({ length: 20_000 }, (_, i) => `word${letters(i)} 3`).join('\n'));
  const items = buildPlacement(lemmas, () => 0.42);
  it('mỗi dải 5 từ, có thêm từ bịa', () => {
    expect(items.filter((i) => i.band === 0)).toHaveLength(5);
    expect(items.filter((i) => i.band === -1)).toHaveLength(10);
  });
  it('biết hết từ thật, không nhận từ bịa thì đạt tối đa', () => {
    expect(scorePlacement(items, new Set(items.filter((i) => i.band >= 0).map((i) => i.word))).vocabularySize).toBe(BANDS.at(-1)![1]);
  });
  it('bấm biết hết cả từ bịa thì không được tính', () => {
    const r = scorePlacement(items, new Set(items.map((i) => i.word)));
    expect(r.reliable).toBe(false);
    expect(r.vocabularySize).toBe(300);
  });
  it('biết các dải thấp thì ra khoảng giữa', () => {
    const size = scorePlacement(items, new Set(items.filter((i) => i.band >= 0 && i.band <= 2).map((i) => i.word))).vocabularySize;
    expect(size).toBe(3000);
  });
});

describe('cặp dễ nhầm', () => {
  it('đo khoảng cách chữ, tính cả đảo chữ', () => {
    expect(editDistance('quiet', 'quite')).toBe(1);
    expect(editDistance('form', 'from')).toBe(1);
    expect(editDistance('abcdef', 'uvwxyz', 2)).toBe(3);
  });
  it('nhận ra cặp giống mặt chữ, bỏ qua cùng họ từ', () => {
    expect(looksAlike('affect', 'effect')).toBe(true);
    expect(looksAlike('conscious', 'conscience')).toBe(false);
    expect(looksAlike('contest', 'context')).toBe(true);
    expect(looksAlike('develop', 'developer')).toBe(false);
  });
  it('cặp từng chọn nhầm thật đứng trước', () => {
    const words = ['adapt', 'adopt', 'river', 'stream'].map((t) => ({ id: `en:${t}`, term: t }));
    const pairs = confusedPairs(words, [review('1', 'en:river', 1, T0, 'en:stream'), review('2', 'en:stream', 1, T0, 'en:river')]);
    expect(pairs[0]).toMatchObject({ mistakes: 2 });
    expect(pairs.some((p) => p.a === 'en:adapt' && p.b === 'en:adopt')).toBe(true);
  });
  it('chọn nhầm một lần giữa hai từ không giống nhau thì coi là đoán bừa', () => {
    const words = ['harvest', 'trade-off'].map((t) => ({ id: `en:${t}`, term: t }));
    expect(confusedPairs(words, [review('1', 'en:trade-off', 1, T0, 'en:harvest')])).toEqual([]);
  });
});

describe('bài tập', () => {
  it('khoét đúng dạng chữ trong câu gốc', () => {
    expect(makeCloze({ sentence: 'She gave up; giving up is hard.', surface: 'gave up' })).toEqual({ before: 'She ', answer: 'gave up', after: '; giving up is hard.' });
    expect(makeCloze({ sentence: 'The cart is here.', surface: 'art' })).toBeNull();
    expect(makeCloze({ sentence: 'Ephemeral.', surface: 'Ephemeral' })).toBeNull();
  });
  it('tha một lỗi gõ, không tha từ khác', () => {
    expect(checkAnswer(' Resilient ', ['resilient'])).toBe('exact');
    expect(checkAnswer('resilliant', ['resilient'])).toBe('wrong');
    expect(checkAnswer('resilent', ['resilient'])).toBe('typo');
    expect(checkAnswer('cat', ['car'])).toBe('wrong');
    expect(checkAnswer('', ['car'])).toBe('wrong');
  });
  it('từ mới lật thẻ, từ đang học có trắc nghiệm với đủ 4 lựa chọn khác nhau', () => {
    const pool = ['adopt', 'river', 'mountain', 'castle', 'garden'].map((t) => word(t));
    const target = word('adapt');
    const contexts = [context(target.id, 'adapted', 'They adapted to it quickly.')];
    expect(buildExercise(target, contexts, 'new', pool).mode).toBe('flashcard');
    const choice = buildExercise(target, contexts, 'learning', pool, { random: () => 0 });
    expect(choice.mode).toBe('choice');
    expect(new Set(choice.options.map((o) => o.id)).size).toBe(4);
    expect(choice.options.map((o) => o.term)).toContain('adopt');
    expect(choice.options.map((o) => o.term)).toContain('adapt');
  });
  it('kho quá ít từ thì không ra trắc nghiệm', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) expect(buildExercise(word('adapt'), [], 'learning', [word('river')], { random: () => r }).mode).toBe('flashcard');
  });
});
