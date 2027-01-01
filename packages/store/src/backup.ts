import { incomingWins, type ImportedWord, normalizeTerm, rankSenses, type SyncedRow } from '@lexiflow/core';
import type { Dictionary } from '@lexiflow/dictionary';
import type { Table } from 'dexie';
import type { MucDatabase } from './db.ts';
import type { Library, SaveInput } from './library.ts';

const TABLES = ['words', 'contexts', 'reviews', 'encounters', 'settings'] as const;

export interface Backup {
  app: 'lexiflow';
  version: 1;
  exportedAt: string;
  tables: Record<(typeof TABLES)[number], SyncedRow[]>;
}

export async function exportBackup(db: MucDatabase): Promise<Backup> {
  const tables = {} as Backup['tables'];
  for (const name of TABLES) tables[name] = (await (db[name] as unknown as Table<SyncedRow>).toArray()).filter((r) => !r.deleted);
  return { app: 'lexiflow', version: 1, exportedAt: new Date().toISOString(), tables };
}

export function isBackup(value: unknown): value is Backup {
  const v = value as Backup | null;
  return !!v && v.app === 'lexiflow' && v.version === 1 && !!v.tables && Array.isArray(v.tables.words);
}

/** Gộp bản sao lưu vào kho hiện tại, bản mới hơn thắng; không xoá gì đang có. */
export async function importBackup(library: Library, backup: Backup): Promise<{ words: number }> {
  const { db } = library;
  const touched = new Set<string>();
  let words = 0;
  await db.transaction('rw', TABLES.map((t) => db[t] as unknown as Table), async () => {
    for (const name of TABLES) {
      const table = db[name] as unknown as Table<SyncedRow, string>;
      const rows = (backup.tables[name] ?? []).filter((r) => typeof r?.id === 'string' && typeof r.updatedAt === 'number');
      const existing = await table.bulkGet(rows.map((r) => r.id));
      const winners = rows.filter((r, i) => incomingWins(existing[i] && !existing[i].deleted ? existing[i] : undefined, r));
      await table.bulkPut(winners.map((r) => ({ ...r, deleted: 0 as const, dirty: 1 as const })));
      if (name === 'words') words = winners.length;
      if (name === 'reviews') for (const r of winners) touched.add((r as unknown as { wordId: string }).wordId);
    }
  });
  await library.rebuildCards(touched);
  return { words };
}

/** Danh sách nhập vào thường chỉ có từ và nghĩa: điền nốt từ loại, phiên âm, cấp độ từ từ điển offline. */
export async function completeWord(row: ImportedWord, dictionary: Pick<Dictionary, 'lookup'>): Promise<SaveInput> {
  const term = normalizeTerm(row.term);
  const { matches } = await dictionary.lookup({ text: row.term, sentence: row.sentence, offset: Math.max(0, row.sentence.toLowerCase().indexOf(term)) });
  const match = matches.find((m) => m.entry.term === term) ?? matches[0];
  if (!match) return row;
  // Đã có nghĩa của người dùng thì tìm nghĩa giống nó nhất, để từ loại đi đúng với nghĩa đó.
  const sense = row.meaning ? rankSenses(match.senses, { translation: row.meaning })[0]?.sense : match.senses[0];
  const { ipa, cefr, cefrEstimated } = match.entry;
  return { ...row, meaning: row.meaning || sense?.gloss || '', pos: row.pos || sense?.pos || '', ...(match.entry.term === term ? { ipa, cefr, cefrEstimated } : {}) };
}

export async function importWords(library: Library, rows: readonly SaveInput[]): Promise<{ created: number; existing: number }> {
  const saved = await library.saveAll(rows.map((row) => ({ ...row, surface: row.term })));
  const created = saved.filter((result) => result.created).length;
  return { created, existing: rows.length - created };
}
