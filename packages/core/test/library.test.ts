import { describe, expect, it } from 'vitest';
import { buildGraph, familyStem } from '../src/library/graph.ts';
import { addDays, buildQueue, dayKey, dueByDay, monthRecap, streak, topicStrengths } from '../src/library/stats.ts';
import { guessTopic } from '../src/library/topics.ts';
import { parseCsv, readWordList, toAnki, toCsv } from '../src/library/transfer.ts';
import { rate, newCard } from '../src/learn/memory.ts';
import { incomingWins } from '../src/sync.ts';
import type { Encounter, Review, Word, WordContext } from '../src/types.ts';

const DAY = 86_400_000;
const T0 = new Date(2026, 11, 10, 9).getTime();
const row = { updatedAt: T0, deleted: 0, dirty: 0 } as const;
const word = (term: string, extra: Partial<Word> = {}): Word => ({
  id: `en:${term}`, term, kind: term.includes(' ') ? 'phrase' : 'word', pos: '', ipa: '', meaning: `nghĩa ${term}`, note: '', cefr: '', cefrEstimated: false,
  topic: 'general', tags: [], collections: [], known: false, synonyms: [], createdAt: T0, ...row, ...extra,
});
const context = (w: string, sentence: string, url = ''): WordContext => ({ id: `${w}|${sentence}`, wordId: w, surface: '', sentence, translation: '', meaning: '', title: '', url, createdAt: T0, ...row });
const review = (id: string, wordId: string, grade: Review['grade'], at: number): Review => ({ id, wordId, grade, at, mode: 'flashcard', confusedWith: '', ...row });

describe('chủ đề', () => {
  it('đoán từ câu và tiêu đề', () => {
    expect(guessTopic({ sentence: 'The algorithm runs on a remote server.' })).toBe('tech');
    expect(guessTopic({ sentence: 'It was resilient.', title: 'Climate change and carbon emissions' })).toBe('environment');
    expect(guessTopic({ sentence: 'It was there.' })).toBe('general');
  });
});

describe('bản đồ từ', () => {
  it('gom họ từ', () => {
    expect(familyStem('analytical')).toBe(familyStem('analytic'));
    expect(familyStem('resilience')).toBe(familyStem('resilient'));
    expect(familyStem('nation')).not.toBe(familyStem('native'));
  });
  it('nối cụm với từ, bài đọc chung, gần nghĩa', () => {
    const words = [word('give up'), word('give'), word('quit', { synonyms: ['give up'] }), word('fragile')];
    const edges = buildGraph(words, [context('en:quit', 'a', 'https://x.test/1'), context('en:fragile', 'b', 'https://x.test/1')], []);
    const kinds = Object.fromEntries(edges.map((e) => [[e.a, e.b].sort().join(), e.kind]));
    expect(kinds['en:give,en:give up']).toBe('contains');
    expect(kinds['en:give up,en:quit']).toBe('synonym');
    expect(kinds['en:fragile,en:quit']).toBe('source');
  });
  it('nhóm lớn không nổ số cạnh', () => {
    const words = Array.from({ length: 200 }, (_, i) => word(`w${String.fromCharCode(97 + (i % 26))}${i}`, { topic: 'tech' }));
    expect(buildGraph(words, [], []).length).toBeLessThanOrEqual(400);
  });
});

describe('hàng đợi ôn và thống kê', () => {
  const learned = (id: string, at: number) => rate(newCard(id, at), 4, at);
  it('từ sắp quên nhất đứng đầu, từ mới bị giới hạn, từ đã biết không vào', () => {
    const words = [word('old'), word('older'), word('n1'), word('n2'), word('k', { known: true })];
    const cards = new Map([['en:old', learned('en:old', T0 - 40 * DAY)], ['en:older', learned('en:older', T0 - 200 * DAY)]]);
    expect(buildQueue(words, cards, T0, 1)).toEqual(['en:older', 'en:old', 'en:n1']);
  });
  it('đếm từ tới lượt theo từng ngày, từ quá hẹn dồn vào hôm nay', () => {
    const due = (id: string, at: number) => ({ ...learned(id, T0 - 9 * DAY), due: at });
    const words = [word('late'), word('today'), word('soon'), word('far'), word('fresh'), word('k', { known: true })];
    const cards = new Map([['en:late', due('en:late', T0 - 3 * DAY)], ['en:today', due('en:today', T0 + 3_600_000)], ['en:soon', due('en:soon', T0 + 2 * DAY)], ['en:far', due('en:far', T0 + 30 * DAY)], ['en:fresh', newCard('en:fresh', T0)], ['en:k', due('en:k', T0)]]);
    expect(dueByDay(words, cards, T0, 4)).toEqual([2, 0, 1, 0]);
  });
  it('chuỗi ngày học không gãy khi hôm nay chưa ôn', () => {
    const today = '2026-03-01';
    const days = new Map([['2026-02-28', 3], ['2026-02-27', 1], ['2026-02-25', 1]]);
    expect(streak(days, today)).toBe(2);
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('điểm mạnh yếu theo chủ đề', () => {
    const words = [word('a', { topic: 'tech' }), word('b', { topic: 'tech' }), word('c', { topic: 'health' })];
    const [tech, health] = topicStrengths(words, new Map([['en:a', learned('en:a', T0)]]), T0);
    expect(tech).toMatchObject({ topic: 'tech', words: 2 });
    expect(tech!.recall).toBeCloseTo(1, 1);
    expect(health!.recall).toBeNull();
  });
  it('tổng kết tháng chỉ tính đúng tháng đó', () => {
    const words = [word('a', { topic: 'tech' }), word('b', { createdAt: T0 - 60 * DAY })];
    const encounters: Encounter[] = [{ id: 'e', wordId: 'en:b', day: dayKey(T0), count: 4, ...row }];
    const r = monthRecap('2026-12', {
      words, encounters, cards: new Map(),
      contexts: [context('en:a', 's', 'https://www.bbc.com/x')],
      reviews: [review('0', 'en:b', 3, T0 - 60 * DAY), review('1', 'en:b', 1, T0), review('2', 'en:b', 3, T0 + DAY), review('3', 'en:a', 3, T0)],
    }, T0);
    expect(r).toMatchObject({ saved: 1, reviews: 3, studyDays: 2, encounters: 4, topTopic: 'tech', topSource: 'bbc.com', accuracy: 0.5, hardest: { id: 'en:b', misses: 1 } });
  });
});

describe('xuất và nhập', () => {
  const w = word('give up', { meaning: 'từ bỏ, "bỏ cuộc"', tags: ['a', 'b'] });
  const contexts = new Map([[w.id, [context(w.id, 'He gave up,\nfinally.', 'https://x.test')]]]);
  it('CSV đi một vòng không mất dữ liệu', () => {
    const [back] = readWordList(toCsv([w], contexts));
    expect(back).toMatchObject({ term: 'give up', meaning: 'từ bỏ, "bỏ cuộc"', tags: ['a', 'b'], sentence: 'He gave up,\nfinally.', url: 'https://x.test' });
  });
  it('chặn công thức Excel', () => expect(toCsv([word('x', { meaning: '=HYPERLINK("http://evil")' })], new Map())).toContain(`"'=HYPERLINK`));
  it('đọc danh sách không tiêu đề và danh sách ngăn bằng tab', () => {
    expect(readWordList('apple,quả táo\nbook,quyển sách').map((x) => x.meaning)).toEqual(['quả táo', 'quyển sách']);
    expect(readWordList('word\tnghĩa\ttừ loại\nrun\tchạy\tv.')).toMatchObject([{ term: 'run', meaning: 'chạy', pos: 'verb' }]);
    expect(parseCsv('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
  });
  it('Anki: thoát HTML, mỗi từ một dòng', () => {
    const lines = toAnki([word('a<b')], new Map()).split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[3]).toContain('a&lt;b');
  });
});

describe('quy tắc gộp khi đồng bộ', () => {
  it('bản mới hơn thắng, hoà thì bản xoá thắng', () => {
    expect(incomingWins(undefined, { updatedAt: 1, deleted: 0 })).toBe(true);
    expect(incomingWins({ updatedAt: 2, deleted: 0 }, { updatedAt: 1, deleted: 1 })).toBe(false);
    expect(incomingWins({ updatedAt: 1, deleted: 0 }, { updatedAt: 1, deleted: 1 })).toBe(true);
    expect(incomingWins({ updatedAt: 1, deleted: 1 }, { updatedAt: 1, deleted: 0 })).toBe(false);
  });
});
