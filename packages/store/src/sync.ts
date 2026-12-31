import { incomingWins, MAX_CHANGES_PER_PUSH, type SyncChange, type SyncedRow, type SyncKind, type SyncResponse } from '@lexiflow/core';
import type { Table } from 'dexie';
import type { MucDatabase } from './db.ts';
import type { Library } from './library.ts';
import { getLocal, setLocal } from './preferences.ts';
import { getConnection, request } from './server.ts';

export interface SyncReport {
  pushed: number;
  pulled: number;
  at: number;
}

const tableOf = (db: MucDatabase, kind: SyncKind): Table<SyncedRow, string> =>
  ({ word: db.words, context: db.contexts, review: db.reviews, encounter: db.encounters, setting: db.settings })[kind] as unknown as Table<SyncedRow, string>;
const KINDS: readonly SyncKind[] = ['word', 'context', 'review', 'encounter', 'setting'];

const running = new WeakMap<MucDatabase, Promise<SyncReport | null>>();

/** Đồng bộ một lượt. Gọi chồng nhau thì dùng chung lượt đang chạy. Trả về null nếu máy chưa nối server. */
export function syncNow(library: Library): Promise<SyncReport | null> {
  const current = running.get(library.db) ?? alone(library).finally(() => running.delete(library.db));
  running.set(library.db, current);
  return current;
}

/** Extension có thể mở ứng dụng ở thẻ khác cùng lúc với phần nền: khoá chung để hai bên không gửi trùng. */
async function alone(library: Library): Promise<SyncReport | null> {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  return locks ? await locks.request(`lexiflow-sync-${library.db.name}`, () => run(library)) : run(library);
}

async function run(library: Library): Promise<SyncReport | null> {
  const { db } = library;
  const connection = await getConnection(db);
  if (!connection) return null;
  const report = { pushed: 0, pulled: 0, at: 0 };
  for (;;) {
    const outgoing = await collect(db);
    const cursor = await getLocal(db, 'cursor', 0);
    const res = await request(`${connection.url}/api/sync`, { method: 'POST', body: JSON.stringify({ cursor, changes: outgoing.map((o) => o.change) }), token: connection.token });
    const reply = (await res.json()) as SyncResponse;
    await acknowledge(db, outgoing);
    report.pulled += await apply(library, reply.changes);
    report.pushed += outgoing.length;
    await setLocal(db, 'cursor', reply.cursor);
    if (!reply.more && outgoing.length < MAX_CHANGES_PER_PUSH) break;
  }
  report.at = Date.now();
  await setLocal(db, 'lastSync', report.at);
  return report;
}

interface Outgoing {
  kind: SyncKind;
  change: SyncChange;
}

async function collect(db: MucDatabase): Promise<Outgoing[]> {
  const out: Outgoing[] = [];
  for (const kind of KINDS) {
    const room = MAX_CHANGES_PER_PUSH - out.length;
    if (room <= 0) break;
    for (const row of await tableOf(db, kind).where('dirty').equals(1).limit(room).toArray()) {
      const { id, updatedAt, deleted, dirty: _dirty, ...data } = row as SyncedRow & Record<string, unknown>;
      out.push({ kind, change: { kind, id, updatedAt, deleted, data } });
    }
  }
  return out;
}

/** Chỉ xoá cờ khi bản ghi không bị sửa thêm trong lúc đang gửi. */
async function acknowledge(db: MucDatabase, sent: readonly Outgoing[]): Promise<void> {
  for (const kind of KINDS) {
    const mine = sent.filter((s) => s.kind === kind);
    if (!mine.length) continue;
    const table = tableOf(db, kind);
    await db.transaction('rw', table, async () => {
      const rows = await table.bulkGet(mine.map((m) => m.change.id));
      await table.bulkPut(rows.flatMap((row, i) => (row && row.updatedAt === mine[i]!.change.updatedAt ? [{ ...row, dirty: 0 as const }] : [])));
    });
  }
}

async function apply(library: Library, changes: readonly SyncChange[]): Promise<number> {
  const { db } = library;
  const touched = new Set<string>();
  let applied = 0;
  for (const kind of KINDS) {
    const mine = changes.filter((c) => c.kind === kind);
    if (!mine.length) continue;
    const table = tableOf(db, kind);
    await db.transaction('rw', table, async () => {
      const local = await table.bulkGet(mine.map((c) => c.id));
      const winners = mine.filter((c, i) => incomingWins(local[i], c));
      applied += winners.length;
      await table.bulkPut(winners.map((c) => ({ ...c.data, id: c.id, updatedAt: c.updatedAt, deleted: c.deleted, dirty: 0 }) as SyncedRow));
      if (kind === 'review') for (const c of winners) touched.add(String(c.data.wordId));
    });
  }
  await library.rebuildCards(touched);
  return applied;
}
