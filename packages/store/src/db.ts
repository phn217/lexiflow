import type { Encounter, MemoryCard, ReadingDoc, Review, SyncedRow, Word, WordContext } from '@lexiflow/core';
import { Dexie, type EntityTable, type Table } from 'dexie';

export interface SettingRow extends SyncedRow {
  value: unknown;
}
export interface LocalRow {
  key: string;
  value: unknown;
}
export interface AiCacheRow {
  key: string;
  at: number;
  value: unknown;
}

/** Toàn bộ dữ liệu của người học, nằm trong trình duyệt. Server chỉ là bản sao để đồng bộ. */
export class MucDatabase extends Dexie {
  words!: EntityTable<Word, 'id'>;
  contexts!: EntityTable<WordContext, 'id'>;
  reviews!: EntityTable<Review, 'id'>;
  encounters!: EntityTable<Encounter, 'id'>;
  settings!: EntityTable<SettingRow, 'id'>;
  /** Suy ra từ `reviews`, dựng lại được bất cứ lúc nào nên không đồng bộ. */
  cards!: EntityTable<MemoryCard, 'id'>;
  /** Bài đọc và truyện: chỉ nằm trên máy này. */
  docs!: EntityTable<ReadingDoc, 'id'>;
  /** Thiết lập riêng của máy: khoá đồng bộ, địa chỉ server, trang đã tắt… */
  local!: Table<LocalRow, string>;
  aiCache!: Table<AiCacheRow, string>;

  constructor(name = 'lexiflow') {
    super(name);
    this.version(1).stores({
      words: 'id, dirty, createdAt',
      contexts: 'id, wordId, dirty',
      reviews: 'id, wordId, at, dirty',
      encounters: 'id, wordId, day, dirty',
      settings: 'id, dirty',
      cards: 'id, due',
      docs: 'id, openedAt',
      local: 'key',
      aiCache: 'key, at',
    });
  }
}
