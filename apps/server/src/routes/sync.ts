import { MAX_CHANGES_PER_PUSH, PULL_PAGE, SYNC_KINDS } from '@lexiflow/core/sync.ts';
import { Hono } from 'hono';
import { z } from 'zod';
import type { App } from '../env.ts';
import { maxBody, readBody, signedIn } from '../guards.ts';

const syncRequest = z.object({
  cursor: z.number().int().nonnegative(),
  changes: z
    .array(
      z.object({
        kind: z.enum(SYNC_KINDS),
        id: z.string().min(1).max(400),
        updatedAt: z.number().int().nonnegative(),
        deleted: z.union([z.literal(0), z.literal(1)]),
        data: z.record(z.string(), z.unknown()),
      }),
    )
    .max(MAX_CHANGES_PER_PUSH),
});

const NEXT_REV = 'UPDATE accounts SET rev = rev + 1 WHERE id = ?1 RETURNING rev';
const CURRENT_REV = 'SELECT rev FROM accounts WHERE id = ?1';

/** Cả gói thay đổi đi trong một câu lệnh. Bản sửa sau thắng, hoà thì bản xoá thắng, giống hệt luật ở trình duyệt. */
const STORE = `
  INSERT INTO records (account_id, kind, id, data, updated_at, deleted, rev)
  SELECT ?1, value ->> 'kind', value ->> 'id', value -> 'data', value ->> 'updatedAt', value ->> 'deleted', (SELECT rev FROM accounts WHERE id = ?1)
  FROM json_each(?2) WHERE true
  ON CONFLICT (account_id, kind, id) DO UPDATE
  SET data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted, rev = excluded.rev
  WHERE excluded.updated_at > records.updated_at OR (excluded.updated_at = records.updated_at AND excluded.deleted > records.deleted)`;

/** Không trả lại chính những gì máy này vừa gửi (?3 = 0 khi vừa gửi, 1 khi không gửi gì). */
const FETCH = `
  SELECT kind, id, data, updated_at, deleted, rev FROM records
  WHERE account_id = ?1 AND rev > ?2 AND rev < (SELECT rev FROM accounts WHERE id = ?1) + ?3
  ORDER BY rev LIMIT ${PULL_PAGE + 1}`;

interface Row {
  kind: string;
  id: string;
  data: string;
  updated_at: number;
  deleted: number;
  rev: number;
}

/**
 * Một lượt đồng bộ: nhận thay đổi của máy này, trả về thay đổi của các máy khác từ mốc `cursor`.
 * Mọi câu lệnh nằm trong một giao dịch, nên không máy nào nhìn thấy mốc mới mà thiếu dữ liệu của mốc đó.
 */
export const syncing = new Hono<App>();

syncing.post('/sync', maxBody(1_900_000), signedIn, async (c) => {
  const { account } = c.get('device');
  const { cursor, changes } = await readBody(c, syncRequest);
  const { DB } = c.env;
  const pushing = changes.length > 0;
  const results = await DB.batch([
    DB.prepare(pushing ? NEXT_REV : CURRENT_REV).bind(account),
    ...(pushing ? [DB.prepare(STORE).bind(account, JSON.stringify(changes))] : []),
    DB.prepare(FETCH).bind(account, cursor, pushing ? 0 : 1),
  ]);
  const { rev } = results[0]!.results[0] as { rev: number };
  const rows = results.at(-1)!.results as Row[];

  // Còn trang sau thì cắt đúng ranh giới một mốc, để không bỏ sót nửa sau của mốc cuối.
  const more = rows.length > PULL_PAGE;
  const page = more ? rows.filter((r) => r.rev < rows.at(-1)!.rev) : rows;
  const next = more ? page.at(-1)!.rev : rev;

  // `data` đã là JSON sẵn trong bảng: ghép thẳng, khỏi mở ra rồi gói lại.
  const list = page.map((r) => `{"kind":"${r.kind}","id":${JSON.stringify(r.id)},"updatedAt":${r.updated_at},"deleted":${r.deleted},"data":${r.data}}`);
  return c.body(`{"cursor":${next},"changes":[${list.join(',')}],"more":${more}}`, 200, { 'content-type': 'application/json' });
});
