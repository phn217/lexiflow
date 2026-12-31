import { hostOf, statusOf } from '@lexiflow/core';
import { getDevice } from '@lexiflow/store';
import type { PageState, WordsByStatus } from '../messages.ts';
import { db, library } from './services.ts';

/** Những gì một trang cần để gạch chân từ đã lưu. Trang chỉ nhận mặt chữ và trạng thái, không nhận nghĩa hay câu. */
export async function pageState(url: string): Promise<PageState> {
  const device = await getDevice(db);
  const enabled = !device.disabledHosts.includes(hostOf(url));
  const { theme, selection, highlight } = device;
  return { enabled, theme, selection, highlight, ...(enabled && highlight ? await savedWords() : { words: {}, adjectives: [] }) };
}

async function savedWords(): Promise<Pick<PageState, 'words' | 'adjectives'>> {
  const [words, cards] = await Promise.all([library.allWords(), db.cards.toArray()]);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const now = Date.now();
  const out: WordsByStatus = {};
  for (const w of words) if (!w.known && w.kind !== 'sentence') (out[statusOf(byId.get(w.id), false, now)] ??= []).push(w.term);
  return { words: out, adjectives: words.filter((w) => w.pos === 'adj' && !w.known).map((w) => w.term) };
}
