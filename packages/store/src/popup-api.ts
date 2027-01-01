import type { Explanation } from '@lexiflow/core/ai.ts';
import { type CefrLevel, type DictionarySense, type Grade, type LearningStatus, recall, statusOf, wordId } from '@lexiflow/core';
import type { Dictionary, LookupRequest } from '@lexiflow/dictionary';
import { AiClient, aiAvailable } from './ai.ts';
import type { MucDatabase } from './db.ts';
import type { Library, SaveInput } from './library.ts';
import { translateWithMyMemory } from './my-memory.ts';
import { type DeviceSettings, getDevice } from './preferences.ts';

export interface SavedInfo {
  id: string;
  term: string;
  meaning: string;
  status: LearningStatus;
  /** 0..1, chỉ có ý nghĩa khi đã ôn ít nhất một lần. */
  recall: number;
  due: boolean;
  contexts: number;
  /** Câu gần nhất đã lưu cùng từ này. */
  sentence: string;
  createdAt: number;
}

export interface LookupMatchView {
  term: string;
  surface: string;
  ipa: string;
  cefr: CefrLevel | '';
  cefrEstimated: boolean;
  senses: DictionarySense[];
  saved: SavedInfo | null;
}

export interface LookupView {
  query: string;
  matches: LookupMatchView[];
  /** Thông tin từ đã lưu khi từ điển không có mục này nhưng người dùng từng tự ghi nghĩa. */
  saved: SavedInfo | null;
  ai: boolean;
  device: Pick<DeviceSettings, 'accent' | 'onlineTranslate' | 'theme'>;
}

export type TranslatorState = 'unavailable' | 'downloadable' | 'downloading' | 'available';

/** Những gì popup cần. Trên web gọi thẳng, trong extension gọi qua tin nhắn tới service worker. */
export interface PopupApi {
  lookup(request: LookupRequest): Promise<LookupView>;
  save(input: SaveInput): Promise<{ created: boolean; addedContext: boolean; saved: SavedInfo }>;
  remove(id: string): Promise<void>;
  restore(id: string): Promise<void>;
  review(id: string, grade: Grade): Promise<SavedInfo | null>;
  explain(input: { term: string; sentence: string }): Promise<Explanation>;
  translateOnline(text: string): Promise<string>;
  open(path: string): Promise<void>;
  /**
   * Bộ dịch của chính extension, chạy trên máy. Chrome tính lượt tải theo từng trang web,
   * nên dịch ở phần nền thì chỉ phải tải một lần cho mọi trang.
   */
  translator?: { state(): Promise<TranslatorState>; translate(text: string): Promise<string> };
}

export async function savedInfo(library: Library, id: string): Promise<SavedInfo | null> {
  const word = await library.getWord(id);
  if (!word) return null;
  const card = await library.db.cards.get(id);
  const now = Date.now();
  const status = statusOf(card, word.known, now);
  const contexts = await library.contextsOf(id);
  return {
    id, term: word.term, meaning: word.meaning, status,
    recall: card ? recall(card, now) : 0,
    due: status === 'fading',
    contexts: contexts.length,
    sentence: contexts[0]?.sentence ?? '',
    createdAt: word.createdAt,
  };
}

/** Những từ đang chìm, từ sắp quên nhất đứng đầu. */
export async function fadingWords(db: MucDatabase, now = Date.now()): Promise<{ term: string; strength: number }[]> {
  const cards = await db.cards.where('due').belowOrEqual(now).toArray();
  const words = await db.words.bulkGet(cards.map((c) => c.id));
  return cards
    .flatMap((card, i) => {
      const word = words[i];
      return word && !word.deleted && statusOf(card, word.known, now) === 'fading' ? [{ term: word.term, strength: recall(card, now) }] : [];
    })
    .sort((a, b) => a.strength - b.strength);
}

/** Con số trên biểu tượng của tiện ích. */
export const countFading = async (db: MucDatabase): Promise<number> => (await fadingWords(db)).length;

export interface LocalApiHooks {
  open(path: string): void | Promise<void>;
  /** Gọi sau mỗi thay đổi dữ liệu, để đồng bộ hoặc cập nhật huy hiệu. */
  changed?(): void;
}

export class LocalPopupApi implements PopupApi {
  readonly #library: Library;
  readonly #dictionary: Dictionary;
  readonly #ai: AiClient;
  readonly #hooks: LocalApiHooks;

  constructor(library: Library, dictionary: Dictionary, hooks: LocalApiHooks) {
    this.#library = library;
    this.#dictionary = dictionary;
    this.#ai = new AiClient(library.db);
    this.#hooks = hooks;
  }

  async lookup(request: LookupRequest): Promise<LookupView> {
    const { db } = this.#library;
    const [result, ai, device] = await Promise.all([this.#dictionary.lookup(request), aiAvailable(db), getDevice(db)]);
    const matches: LookupMatchView[] = [];
    for (const { entry, surface, senses } of result.matches) {
      matches.push({
        term: entry.term, surface, senses, ipa: entry.ipa, cefr: entry.cefr, cefrEstimated: entry.cefrEstimated,
        saved: await savedInfo(this.#library, wordId(entry.term)),
      });
    }
    return {
      query: result.query,
      matches,
      saved: await savedInfo(this.#library, wordId(result.query)),
      ai,
      device: { accent: device.accent, onlineTranslate: device.onlineTranslate, theme: device.theme },
    };
  }

  async save(input: SaveInput): Promise<{ created: boolean; addedContext: boolean; saved: SavedInfo }> {
    const { word, created, addedContext } = await this.#library.save(input);
    this.#hooks.changed?.();
    return { created, addedContext, saved: (await savedInfo(this.#library, word.id))! };
  }

  async remove(id: string): Promise<void> {
    await this.#library.remove([id]);
    this.#hooks.changed?.();
  }

  async restore(id: string): Promise<void> {
    await this.#library.restore([id]);
    this.#hooks.changed?.();
  }

  async review(id: string, grade: Grade): Promise<SavedInfo | null> {
    await this.#library.review(id, grade, 'page');
    this.#hooks.changed?.();
    return savedInfo(this.#library, id);
  }

  explain(input: { term: string; sentence: string }): Promise<Explanation> {
    return this.#ai.explain(input);
  }

  /** Chỉ chạy khi người dùng đã bật trong Cài đặt, vì câu sẽ rời khỏi máy. */
  async translateOnline(text: string): Promise<string> {
    if (!(await getDevice(this.#library.db)).onlineTranslate) throw new Error('Dịch trực tuyến đang tắt.');
    return translateWithMyMemory(text);
  }

  async open(path: string): Promise<void> {
    await this.#hooks.open(path);
  }
}
