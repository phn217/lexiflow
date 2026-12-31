import {
  comparativeStems, type DictionaryEntry, type DictionarySense, findPhrase, guessPos, LemmaIndex, lemmaCandidates, lemmatize, normalizeTerm, rankSenses, tokenize,
} from '@lexiflow/core';
import { type PackedEntry, type Shard, shardOf } from './format.ts';

export interface DictionarySource {
  shard(key: string): Promise<Shard>;
  lemmas(): Promise<string>;
}

/** Đọc từ điển từ thư mục /dict nằm cùng chỗ với ứng dụng: trong gói extension hoặc trên trang web. */
export function fetchSource(base: string): DictionarySource {
  const get = async (file: string) => {
    const res = await fetch(new URL(file, base));
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Không đọc được từ điển (${res.status})`);
    return res;
  };
  return {
    // Hai chữ cái không có từ nào thì không có file: đó là "không tìm thấy", không phải lỗi.
    shard: async (key) => {
      const res = await get(`${key}.json`);
      return res && (res.headers.get('content-type') ?? '').includes('json') ? ((await res.json()) as Shard) : {};
    },
    lemmas: async () => (await (await get('lemmas.txt'))?.text()) ?? '',
  };
}

export interface LookupRequest {
  text: string;
  /** Câu chứa đoạn được chọn và vị trí của đoạn đó trong câu. */
  sentence?: string;
  offset?: number;
}

export interface LookupMatch {
  entry: DictionaryEntry;
  /** Dạng chữ thật trong câu, ví dụ "gave up". */
  surface: string;
  /** Nghĩa đã xếp theo ngữ cảnh. */
  senses: DictionarySense[];
}

export interface LookupResult {
  query: string;
  /** Kết quả hợp ngữ cảnh nhất đứng đầu; các cách hiểu khác theo sau. Rỗng nếu từ điển không có. */
  matches: LookupMatch[];
}

const MAX_CACHED_SHARDS = 40;
const NEIGHBOURS = 4;

export class Dictionary {
  readonly #source: DictionarySource;
  readonly #shards = new Map<string, Promise<Shard>>();
  #lemmas: Promise<LemmaIndex> | null = null;

  constructor(source: DictionarySource) {
    this.#source = source;
  }

  lemmas(): Promise<LemmaIndex> {
    this.#lemmas ??= this.#source.lemmas().then(
      (text) => new LemmaIndex(text),
      (error) => {
        this.#lemmas = null;
        throw error;
      },
    );
    return this.#lemmas;
  }

  async entry(term: string): Promise<DictionaryEntry | null> {
    const key = normalizeTerm(term);
    const packed = key ? (await this.#shard(shardOf(key)))[key] : undefined;
    return packed && Object.hasOwn(await this.#shard(shardOf(key)), key) ? unpack(key, packed) : null;
  }

  async lookup(request: LookupRequest): Promise<LookupResult> {
    const query = request.text.replace(/\s+/g, ' ').trim();
    const key = normalizeTerm(query);
    if (!key) return { query, matches: [] };
    return key.includes(' ') ? this.#lookupPhrase(query, key) : this.#lookupWord(query, key, request);
  }

  async #lookupWord(query: string, key: string, { sentence = '', offset = 0 }: LookupRequest): Promise<LookupResult> {
    const candidates = lemmaCandidates(key);
    const found = new Map<string, DictionaryEntry>();
    for (const c of candidates) {
      const entry = await this.entry(c);
      if (entry) found.set(c, entry);
    }
    const best = lemmatize(key, {
      has: (w) => found.has(w),
      isHeadword: (w) => Boolean(found.get(w)?.cefr && !found.get(w)?.cefrEstimated),
    });
    const tokens = tokenize(sentence);
    let index = tokens.findIndex((t) => offset >= t.start && offset < t.end);
    if (index < 0) index = tokens.findIndex((t) => t.text.toLowerCase() === key);
    const compared = await this.#comparedAdjective(key, found);
    if (compared) found.set(compared.term, compared);
    const first = compared && (!found.has(key) || isComparison(tokens, index)) ? compared.term : best;
    const ordered = [first, ...found.keys()].filter((w, i, all) => found.has(w) && all.indexOf(w) === i);

    const pos = index >= 0 ? guessPos(tokens, index) : null;
    const matches: LookupMatch[] = ordered.map((w) => {
      const entry = found.get(w)!;
      return { entry, surface: query, senses: rankSenses(entry.senses, { pos }).map((r) => r.sense) };
    });

    if (index >= 0) {
      const phrase = await this.#phraseAround(tokens, index, sentence);
      if (phrase) matches.unshift(phrase);
    }
    return { query, matches };
  }

  /**
   * "larger" không có mục riêng thì tra "large". "thinner" có mục riêng (chất pha loãng) nhưng thường là "mỏng hơn",
   * nên đưa thêm "thin". Từ có tên trong danh sách CEFR như "number", "corner" thì đúng là từ riêng, để yên.
   */
  async #comparedAdjective(key: string, found: ReadonlyMap<string, DictionaryEntry>): Promise<DictionaryEntry | null> {
    const own = found.get(key);
    if (own?.cefr && !own.cefrEstimated) return null;
    const stems = (await Promise.all(comparativeStems(key).map((stem) => this.entry(stem)))).filter((entry) => entry !== null);
    return stems.find((entry) => entry.senses.some((s) => s.pos === 'adj')) ?? (own ? null : (stems[0] ?? null));
  }

  /** Người dùng bấm "gave" hay "up" trong "gave up" thì cái cần tra là "give up". */
  async #phraseAround(tokens: ReturnType<typeof tokenize>, index: number, sentence: string): Promise<LookupMatch | null> {
    const phrases = new Set<string>();
    for (const token of tokens.slice(Math.max(0, index - NEIGHBOURS), index + NEIGHBOURS + 1)) {
      for (const c of lemmaCandidates(token.text)) for (const p of (await this.entry(c))?.phrases ?? []) phrases.add(p);
    }
    const match = findPhrase(tokens, index, [...phrases], sentence);
    const entry = match && (await this.entry(match.phrase));
    if (!entry) return null;
    return { entry, surface: sentence.slice(tokens[match.startToken]!.start, tokens[match.endToken]!.end), senses: entry.senses };
  }

  async #lookupPhrase(query: string, key: string): Promise<LookupResult> {
    const words = key.split(' ');
    if (words.length > 8) return { query, matches: [] };
    const heads = [words[0]!, ...lemmaCandidates(words[0]!)];
    const tails = [words.slice(1).join(' '), [...words.slice(1, -1), lemmaCandidates(words.at(-1)!)[0]!].join(' ')];
    for (const head of new Set(heads)) {
      for (const tail of new Set(tails)) {
        const entry = await this.entry(`${head} ${tail}`);
        if (entry) return { query, matches: [{ entry, surface: query, senses: entry.senses }] };
      }
    }
    const tokens = tokenize(query);
    const match = tokens.length ? await this.#phraseAround(tokens, 0, query) : null;
    return { query, matches: match && match.entry.term.split(' ').length >= words.length - 1 ? [match] : [] };
  }

  #shard(key: string): Promise<Shard> {
    const cached = this.#shards.get(key);
    if (cached) {
      this.#shards.delete(key);
      this.#shards.set(key, cached);
      return cached;
    }
    const loading = this.#source.shard(key).catch((error) => {
      this.#shards.delete(key);
      throw error;
    });
    this.#shards.set(key, loading);
    if (this.#shards.size > MAX_CACHED_SHARDS) this.#shards.delete(this.#shards.keys().next().value!);
    return loading;
  }
}

const BEFORE_COMPARATIVE = new Set('much far even slightly little bit lot getting growing become becomes becoming became any'.split(' '));

/** "thinner than", "much thinner": chắc chắn là so sánh hơn. */
function isComparison(tokens: ReturnType<typeof tokenize>, index: number): boolean {
  return index >= 0 && (tokens[index + 1]?.text.toLowerCase() === 'than' || BEFORE_COMPARATIVE.has(tokens[index - 1]?.text.toLowerCase() ?? ''));
}

function unpack(term: string, p: PackedEntry): DictionaryEntry {
  return {
    term,
    ipa: p.i ?? '',
    cefr: p.c ?? '',
    cefrEstimated: p.e === 1,
    rank: p.r ?? 0,
    phrases: p.p ?? [],
    senses: p.s.map(([pos, gloss, example, exampleVi]) => ({ pos, gloss, ...(example ? { example, exampleVi: exampleVi ?? '' } : {}) })),
  };
}
