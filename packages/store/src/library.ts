import {
  type CefrLevel, contextId, dayKey, type Encounter, type Grade, guessTopic, kindOf, type MemoryCard, newCard, type PartOfSpeech, rate, replay,
  type Review, type ReviewMode, type SyncedRow, type Word, type WordContext, wordId,
} from '@lexiflow/core';
import type { MucDatabase } from './db.ts';
import { deviceId } from './preferences.ts';

export interface SaveInput {
  term: string;
  meaning: string;
  pos?: PartOfSpeech | '';
  ipa?: string;
  cefr?: CefrLevel | '';
  cefrEstimated?: boolean;
  topic?: string;
  note?: string;
  tags?: string[];
  synonyms?: string[];
  surface?: string;
  sentence?: string;
  translation?: string;
  title?: string;
  url?: string;
}

export interface SaveResult {
  word: Word;
  /** true nếu từ này chưa từng có trong kho. */
  created: boolean;
  /** true nếu lần lưu này thêm được một câu mới cho từ. */
  addedContext: boolean;
}

type Editable = Pick<Word, 'meaning' | 'note' | 'pos' | 'ipa' | 'cefr' | 'cefrEstimated' | 'topic' | 'tags' | 'collections' | 'known' | 'synonyms'>;

/** Bỏ phần nhạy cảm của địa chỉ trang trước khi lưu: mã phiên, tham số theo dõi, tài khoản. */
export function cleanUrl(raw: string): string {
  try {
    const url = new URL(raw);
    if (!/^https?:$/.test(url.protocol)) return '';
    url.username = '';
    url.password = '';
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (!/^(id|v|p|q|page|article|story|title|curid|t)$/i.test(key)) url.searchParams.delete(key);
    }
    return url.href;
  } catch {
    return '';
  }
}

export class Library {
  readonly db: MucDatabase;
  readonly #now: () => number;

  constructor(db: MucDatabase, now: () => number = Date.now) {
    this.db = db;
    this.#now = now;
  }

  #stamp(old?: SyncedRow): Pick<SyncedRow, 'updatedAt' | 'deleted' | 'dirty'> {
    return { updatedAt: Math.max(this.#now(), (old?.updatedAt ?? 0) + 1), deleted: 0, dirty: 1 };
  }

  async getWord(id: string): Promise<Word | null> {
    const word = await this.db.words.get(id);
    return word && !word.deleted ? word : null;
  }

  async contextsOf(id: string): Promise<WordContext[]> {
    return (await this.db.contexts.where('wordId').equals(id).toArray()).filter((c) => !c.deleted).sort((a, b) => b.createdAt - a.createdAt);
  }

  /** Lưu từ. Từ đã có thì giữ nguyên nghĩa đang dùng và chỉ thêm câu mới. */
  async save(input: SaveInput): Promise<SaveResult> {
    const { db } = this;
    const id = wordId(input.term);
    const sentence = (input.sentence ?? '').replace(/\s+/g, ' ').trim();
    return db.transaction('rw', db.words, db.contexts, async () => {
      const old = await db.words.get(id);
      const created = !old || old.deleted === 1;
      const now = this.#now();
      let word: Word;
      if (created) {
        word = {
          id,
          term: input.term.replace(/\s+/g, ' ').trim(),
          kind: kindOf(input.term),
          pos: input.pos ?? '',
          ipa: input.ipa ?? '',
          meaning: input.meaning.trim(),
          note: input.note ?? '',
          cefr: input.cefr ?? '',
          cefrEstimated: input.cefrEstimated ?? false,
          topic: input.topic || guessTopic({ sentence, title: input.title ?? '' }),
          tags: input.tags ?? [],
          collections: [],
          known: false,
          synonyms: input.synonyms ?? [],
          createdAt: now,
          ...this.#stamp(old),
        };
        await db.words.put(word);
      } else {
        word = old;
        const synonyms = [...new Set([...old.synonyms, ...(input.synonyms ?? [])])];
        if ((!old.meaning && input.meaning) || synonyms.length > old.synonyms.length) {
          word = { ...old, meaning: old.meaning || input.meaning.trim(), synonyms, ...this.#stamp(old) };
          await db.words.put(word);
        }
      }
      let addedContext = false;
      if (sentence && word.kind !== 'sentence') {
        const cid = contextId(id, sentence);
        const known = await db.contexts.get(cid);
        addedContext = !known || known.deleted === 1;
        if (addedContext || (!known!.translation && input.translation)) {
          await db.contexts.put({
            id: cid,
            wordId: id,
            surface: (input.surface ?? input.term).trim(),
            sentence,
            translation: input.translation?.trim() || known?.translation || '',
            meaning: input.meaning.trim(),
            title: (input.title ?? '').trim().slice(0, 300),
            url: cleanUrl(input.url ?? ''),
            createdAt: known && !known.deleted ? known.createdAt : now,
            ...this.#stamp(known),
          });
        }
      }
      return { word, created, addedContext };
    });
  }

  /** Lưu cả loạt trong một lần ghi: màn hình chỉ vẽ lại một lần, và hỏng giữa chừng thì coi như chưa lưu từ nào. */
  async saveAll(inputs: readonly SaveInput[]): Promise<SaveResult[]> {
    const { db } = this;
    return db.transaction('rw', db.words, db.contexts, async () => {
      const results: SaveResult[] = [];
      for (const input of inputs) results.push(await this.save(input));
      return results;
    });
  }

  async update(id: string, patch: Partial<Editable>): Promise<void> {
    await this.db.transaction('rw', this.db.words, async () => {
      const old = await this.db.words.get(id);
      if (old && !old.deleted) await this.db.words.put({ ...old, ...patch, ...this.#stamp(old) });
    });
  }

  async updateMany(ids: readonly string[], change: (word: Word) => Partial<Editable>): Promise<void> {
    await this.db.transaction('rw', this.db.words, async () => {
      const rows = (await this.db.words.bulkGet([...ids])).filter((w): w is Word => !!w && !w.deleted);
      await this.db.words.bulkPut(rows.map((w) => ({ ...w, ...change(w), ...this.#stamp(w) })));
    });
  }

  /** Xoá mềm: để lại dấu xoá cho máy khác biết, và để còn hoàn tác được. */
  async remove(ids: readonly string[]): Promise<void> {
    const { db } = this;
    await db.transaction('rw', db.words, db.contexts, async () => {
      const words = (await db.words.bulkGet([...ids])).filter((w): w is Word => !!w && !w.deleted);
      const contexts = await db.contexts.where('wordId').anyOf([...ids]).toArray();
      await db.words.bulkPut(words.map((w) => ({ ...w, ...this.#stamp(w), deleted: 1 as const })));
      await db.contexts.bulkPut(contexts.filter((c) => !c.deleted).map((c) => ({ ...c, ...this.#stamp(c), deleted: 1 as const })));
    });
  }

  async restore(ids: readonly string[]): Promise<void> {
    const { db } = this;
    await db.transaction('rw', db.words, db.contexts, async () => {
      const words = (await db.words.bulkGet([...ids])).filter((w): w is Word => !!w && w.deleted === 1);
      for (const word of words) {
        // Chỉ dựng lại các câu bị xoá cùng lúc với từ, không dựng lại câu người dùng đã tự xoá từ trước.
        const contexts = (await db.contexts.where('wordId').equals(word.id).toArray()).filter((c) => c.deleted && Math.abs(c.updatedAt - word.updatedAt) < 2000);
        await db.contexts.bulkPut(contexts.map((c) => ({ ...c, ...this.#stamp(c) })));
        await db.words.put({ ...word, ...this.#stamp(word) });
      }
    });
  }

  async removeContext(id: string): Promise<void> {
    const old = await this.db.contexts.get(id);
    if (old) await this.db.contexts.put({ ...old, ...this.#stamp(old), deleted: 1 });
  }

  async restoreContext(id: string): Promise<void> {
    const old = await this.db.contexts.get(id);
    if (old?.deleted) await this.db.contexts.put({ ...old, ...this.#stamp(old) });
  }

  /** Ghi một lần ôn và cập nhật lịch. Trả về bản ghi để có thể hoàn tác. */
  async review(wordId: string, grade: Grade, mode: ReviewMode, confusedWith = ''): Promise<{ review: Review; card: MemoryCard }> {
    const { db } = this;
    return db.transaction('rw', db.words, db.reviews, db.cards, async () => {
      const at = this.#now();
      const word = await db.words.get(wordId);
      const review: Review = { id: crypto.randomUUID(), wordId, grade, mode, at, confusedWith, ...this.#stamp() };
      const card = rate((await db.cards.get(wordId)) ?? newCard(wordId, word?.createdAt ?? at), grade, at);
      await db.reviews.add(review);
      await db.cards.put(card);
      return { review, card };
    });
  }

  /** Số từ được học lần đầu trong hôm nay, để không vượt giới hạn từ mới mỗi ngày. */
  async learnedToday(): Promise<number> {
    const start = new Date(this.#now()).setHours(0, 0, 0, 0);
    const today = (await this.db.reviews.where('at').aboveOrEqual(start).toArray()).filter((r) => !r.deleted);
    let count = 0;
    for (const id of new Set(today.map((r) => r.wordId))) {
      const earlier = await this.db.reviews.where('wordId').equals(id).filter((r) => !r.deleted && r.at < start).count();
      if (!earlier) count++;
    }
    return count;
  }

  async undoReview(id: string): Promise<void> {
    const { db } = this;
    await db.transaction('rw', db.words, db.reviews, db.cards, async () => {
      const old = await db.reviews.get(id);
      if (!old || old.deleted) return;
      await db.reviews.put({ ...old, ...this.#stamp(old), deleted: 1 });
      await this.rebuildCards([old.wordId]);
    });
  }

  /** Dựng lại lịch của các từ từ lịch sử ôn, sau khi hoàn tác hoặc nhận dữ liệu từ máy khác. */
  async rebuildCards(ids: Iterable<string>): Promise<void> {
    const { db } = this;
    await db.transaction('rw', db.words, db.reviews, db.cards, async () => {
      for (const id of new Set(ids)) {
        const reviews = (await db.reviews.where('wordId').equals(id).toArray()).filter((r) => !r.deleted);
        if (!reviews.length) await db.cards.delete(id);
        else await db.cards.put(replay(id, (await db.words.get(id))?.createdAt ?? reviews[0]!.at, reviews));
      }
    });
  }

  /** Cộng số lần gặp lại từ khi đọc web trong ngày hôm nay. */
  async recordEncounters(counts: Readonly<Record<string, number>>): Promise<void> {
    const { db } = this;
    const device = await deviceId(db);
    const day = dayKey(this.#now());
    await db.transaction('rw', db.encounters, async () => {
      for (const [wordId, count] of Object.entries(counts)) {
        const id = `${device}|${day}|${wordId}`;
        const old = await db.encounters.get(id);
        const row: Encounter = { id, wordId, day, count: (old?.count ?? 0) + count, ...this.#stamp(old) };
        await db.encounters.put(row);
      }
    });
  }

  async allWords(): Promise<Word[]> {
    return (await this.db.words.toArray()).filter((w) => !w.deleted);
  }
}
