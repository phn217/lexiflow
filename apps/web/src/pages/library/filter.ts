import { CEFR_LEVELS, type CefrLevel, dayKey, hostOf, type LearningStatus, type PartOfSpeech, type Word, type WordContext } from '@lexiflow/core';

/** Phần của một từ mà bộ lọc cần tới; tách riêng để kiểm thử không cần dựng cả ứng dụng. */
export type Filterable = Pick<Word, 'id' | 'term' | 'meaning' | 'note' | 'tags' | 'collections' | 'topic' | 'cefr' | 'pos' | 'createdAt'> & {
  status: LearningStatus;
  strength: number;
  contexts: readonly Pick<WordContext, 'sentence' | 'translation' | 'title' | 'url'>[];
};

export type Sort = 'sau' | 'chim' | 'moi' | 'az' | 'kho' | 'gap';
export const SORT_LABEL: Record<Sort, string> = { sau: 'Theo độ sâu', chim: 'Chìm sâu trước', moi: 'Mới lưu trước', az: 'Từ A đến Z', kho: 'Khó trước', gap: 'Gặp nhiều câu trước' };
export const DEFAULT_SORT: Sort = 'sau';
/** Từ mặt nước xuống đáy. Từ chưa ôn thì chưa có độ sâu, từ biết sẵn thì không ôn nữa, nên hai nhóm ấy nằm cuối. */
export const LAYERS: readonly LearningStatus[] = ['mastered', 'learning', 'fading', 'new', 'known'];

export interface LibraryFilter {
  search: string;
  status: LearningStatus | '';
  topic: string;
  level: CefrLevel | '';
  pos: PartOfSpeech | '';
  source: string;
  collection: string;
  tag: string;
  from: string;
  to: string;
  sort: Sort;
}

/** Bộ lọc nằm trong địa chỉ trang nên bấm quay lại, đánh dấu trang hay gửi cho máy khác đều giữ nguyên. */
export const QUERY_KEY: Record<keyof LibraryFilter, string> = {
  search: 'tim', status: 'trang-thai', topic: 'chu-de', level: 'cap-do', pos: 'loai', source: 'nguon', collection: 'bo', tag: 'the', from: 'tu-ngay', to: 'den-ngay', sort: 'xep',
};

export function readFilter(query: URLSearchParams): LibraryFilter {
  const get = (key: keyof LibraryFilter) => query.get(QUERY_KEY[key]) ?? '';
  const sort = get('sort');
  return {
    search: get('search'), status: get('status') as LibraryFilter['status'], topic: get('topic'), level: get('level') as LibraryFilter['level'], pos: get('pos') as LibraryFilter['pos'],
    source: get('source'), collection: get('collection'), tag: get('tag'), from: get('from'), to: get('to'), sort: sort in SORT_LABEL ? (sort as Sort) : DEFAULT_SORT,
  };
}

export function writeFilter(filter: LibraryFilter): Record<string, string> {
  return Object.fromEntries(
    (Object.keys(QUERY_KEY) as (keyof LibraryFilter)[]).filter((k) => filter[k] && !(k === 'sort' && filter.sort === DEFAULT_SORT)).map((k) => [QUERY_KEY[k], filter[k]]),
  );
}

/** Bỏ dấu để gõ "tu bo" vẫn tìm ra "từ bỏ". */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}+/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

export const sourceOf = (context: Pick<WordContext, 'url' | 'title'>): string => hostOf(context.url) || context.title;

const needlesOf = (search: string) => fold(search).split(/\s+/).filter(Boolean);

/** Câu làm cho từ này lọt vào kết quả tìm, khi mặt chữ và nghĩa của nó không khớp. */
export function matchedContext<C extends Filterable['contexts'][number]>(word: Pick<Filterable, 'term' | 'meaning'> & { contexts: readonly C[] }, search: string): C | undefined {
  const needles = needlesOf(search);
  const has = (...texts: string[]) => needles.every((n) => fold(texts.join('\n')).includes(n));
  return needles.length && !has(word.term, word.meaning) ? word.contexts.find((c) => has(word.term, word.meaning, c.sentence, c.translation)) : undefined;
}

export function filterWords<T extends Filterable>(words: readonly T[], f: LibraryFilter): T[] {
  const needles = needlesOf(f.search);
  const kept = words.filter((w) => {
    if (f.status && w.status !== f.status) return false;
    if (f.topic && (w.topic || 'general') !== f.topic) return false;
    if (f.level && w.cefr !== f.level) return false;
    if (f.pos && w.pos !== f.pos) return false;
    if (f.collection && !w.collections.includes(f.collection)) return false;
    if (f.tag && !w.tags.includes(f.tag)) return false;
    if (f.source && !w.contexts.some((c) => sourceOf(c) === f.source)) return false;
    if (f.from && dayKey(w.createdAt) < f.from) return false;
    if (f.to && dayKey(w.createdAt) > f.to) return false;
    if (!needles.length) return true;
    const haystack = fold([w.term, w.meaning, w.note, ...w.tags, ...w.contexts.flatMap((c) => [c.sentence, c.translation])].join('\n'));
    return needles.every((n) => haystack.includes(n));
  });
  const level = (w: T) => CEFR_LEVELS.indexOf(w.cefr as CefrLevel);
  const order: Record<Sort, (a: T, b: T) => number> = {
    sau: (a, b) => LAYERS.indexOf(a.status) - LAYERS.indexOf(b.status) || b.strength - a.strength || b.createdAt - a.createdAt,
    chim: (a, b) => a.strength - b.strength || b.createdAt - a.createdAt,
    moi: (a, b) => b.createdAt - a.createdAt,
    az: (a, b) => a.term.localeCompare(b.term, 'en'),
    kho: (a, b) => level(b) - level(a) || a.term.localeCompare(b.term, 'en'),
    gap: (a, b) => b.contexts.length - a.contexts.length || b.createdAt - a.createdAt,
  };
  // Đang tìm thì từ khớp ngay ở mặt chữ lên trước từ chỉ khớp trong câu.
  const direct = (w: T) => (needles.length && fold(w.term).startsWith(needles[0]!) ? 0 : 1);
  return kept.sort((a, b) => direct(a) - direct(b) || order[f.sort](a, b));
}

/** Các giá trị thật sự có trong kho, kèm số từ, để ô lọc không bao giờ dẫn tới danh sách trống. */
export function facets(words: readonly Filterable[]) {
  const count = (pick: (w: Filterable) => readonly string[]) => {
    const out = new Map<string, number>();
    for (const w of words) for (const v of new Set(pick(w))) if (v) out.set(v, (out.get(v) ?? 0) + 1);
    return [...out].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  return {
    topic: count((w) => [w.topic || 'general']),
    level: count((w) => [w.cefr]).sort((a, b) => a[0].localeCompare(b[0])),
    pos: count((w) => [w.pos]),
    source: count((w) => w.contexts.map(sourceOf)),
    collection: count((w) => w.collections),
    tag: count((w) => w.tags),
  };
}
