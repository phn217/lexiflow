import { describe, expect, it } from 'vitest';
import { facets, type Filterable, filterWords, type LibraryFilter, matchedContext, readFilter, writeFilter } from '../src/pages/library/filter.ts';

const T0 = new Date(2026, 11, 10, 9).getTime();
const DAY = 86_400_000;
const word = (term: string, extra: Partial<Filterable> = {}): Filterable => ({
  id: `en:${term}`, term, meaning: '', note: '', tags: [], collections: [], topic: 'general', cefr: '', pos: '', createdAt: T0, status: 'new', strength: 0, contexts: [], ...extra,
});
const seen = (sentence: string, url = '', title = '') => ({ sentence, translation: '', title, url });
const words = [
  word('give up', { meaning: 'từ bỏ', pos: 'phrase', cefr: 'B1', status: 'fading', strength: 0.4, contexts: [seen('She gave up smoking.', 'https://www.bbc.com/a')] }),
  word('resilient', { meaning: 'kiên cường', pos: 'adj', cefr: 'C1', topic: 'health', tags: ['ielts'], status: 'learning', strength: 0.9, createdAt: T0 - 3 * DAY, contexts: [seen('Give me a resilient bridge.'), seen('b')] }),
  word('đường', { meaning: 'sugar', collections: ['Nấu ăn'], createdAt: T0 - DAY }),
];
const all = readFilter(new URLSearchParams());
const terms = (f: Partial<LibraryFilter>) => filterWords(words, { ...all, ...f }).map((w) => w.term);

describe('bộ lọc kho từ', () => {
  it('gõ không dấu vẫn tìm ra, và từ khớp mặt chữ đứng trước từ chỉ khớp trong câu', () => {
    expect(terms({ search: 'tu bo' })).toEqual(['give up']);
    expect(terms({ search: 'DUONG' })).toEqual(['đường']);
    expect(terms({ search: 'give' })).toEqual(['give up', 'resilient']);
    expect(terms({ search: 'không có' })).toEqual([]);
  });
  it('từ chỉ khớp trong câu thì chỉ ra đúng câu ấy', () => {
    const [giveUp, resilient] = words as [Filterable, Filterable];
    expect(matchedContext(resilient, 'give bridge')?.sentence).toBe('Give me a resilient bridge.');
    expect(matchedContext(giveUp, 'give')).toBeUndefined();
    expect(matchedContext(giveUp, 'từ bỏ')).toBeUndefined();
    expect(matchedContext(giveUp, '')).toBeUndefined();
  });
  it('lọc theo từng tiêu chí và theo nhiều tiêu chí cùng lúc', () => {
    expect(terms({ status: 'fading' })).toEqual(['give up']);
    expect(terms({ topic: 'health' })).toEqual(['resilient']);
    expect(terms({ level: 'C1', tag: 'ielts' })).toEqual(['resilient']);
    expect(terms({ pos: 'phrase', topic: 'health' })).toEqual([]);
    expect(terms({ source: 'bbc.com' })).toEqual(['give up']);
    expect(terms({ collection: 'Nấu ăn' })).toEqual(['đường']);
    expect(terms({ from: '2026-12-09', to: '2026-12-09' })).toEqual(['đường']);
  });
  it('sắp xếp', () => {
    expect(terms({})).toEqual(['resilient', 'give up', 'đường']);
    expect(terms({ sort: 'moi' })).toEqual(['give up', 'đường', 'resilient']);
    expect(terms({ sort: 'az' })).toEqual(['đường', 'give up', 'resilient']);
    expect(terms({ sort: 'chim' })[0]).toBe('đường');
    expect(terms({ sort: 'kho' })[0]).toBe('resilient');
    expect(terms({ sort: 'gap' })[0]).toBe('resilient');
  });
  it('bộ lọc ghi vào địa chỉ rồi đọc lại không đổi', () => {
    const f: LibraryFilter = { ...all, search: 'từ & bỏ', status: 'fading', source: 'bbc.com', sort: 'chim' };
    expect(readFilter(new URLSearchParams(writeFilter(f)))).toEqual(f);
    expect(writeFilter(all)).toEqual({});
    expect(readFilter(new URLSearchParams('xep=bậy')).sort).toBe('sau');
  });
  it('ô lọc chỉ liệt kê giá trị có thật kèm số từ', () => {
    const f = facets(words);
    expect(f.source).toEqual([['bbc.com', 1]]);
    expect(f.level).toEqual([['B1', 1], ['C1', 1]]);
    expect(f.topic[0]).toEqual(['general', 2]);
  });
});
