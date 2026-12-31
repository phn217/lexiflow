import type { Database, Device, Env } from '../env.ts';
import { ApiError } from '../errors.ts';

const EVERYONE = '*';

/** Ngày tính theo giờ Việt Nam, để hạn mức mới có từ nửa đêm của người dùng. */
export const dayOf = (time: number): string => new Date(time + 7 * 3_600_000).toISOString().slice(0, 10);

const limitOf = (text: string | undefined, fallback: number): number => {
  const n = Number(text);
  return text && Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
};
export const dailyLimit = (env: Env): number => limitOf(env.AI_DAILY_LIMIT, 50);

/**
 * Trừ một lượt AI trước khi gọi, để gọi song song cũng không vượt hạn mức.
 * Trả về hàm hoàn lại lượt đó khi AI trả lời hỏng.
 */
export async function spend(env: Env, { account, aiLimit }: Device): Promise<() => Promise<void>> {
  const day = dayOf(Date.now());
  if (!(await take(env.DB, account, day, aiLimit ?? dailyLimit(env)))) throw new ApiError(429, 'quota', 'Bạn đã dùng hết lượt AI hôm nay. Từ điển, ôn tập và gỡ bài vẫn dùng bình thường.');
  if (!(await take(env.DB, EVERYONE, day, limitOf(env.AI_TOTAL_DAILY_LIMIT, 100)))) {
    await giveBack(env.DB, [account], day);
    throw new ApiError(429, 'quota', 'Máy chủ đã hết lượt AI cho hôm nay. Mai thử lại nhé.');
  }
  return () => giveBack(env.DB, [account, EVERYONE], day);
}

async function take(db: Database, scope: string, day: string, limit: number): Promise<boolean> {
  if (limit <= 0) return false;
  const row = await db
    .prepare('INSERT INTO ai_usage (scope, day, used) VALUES (?1, ?2, 1) ON CONFLICT (scope, day) DO UPDATE SET used = used + 1 WHERE used < ?3 RETURNING used')
    .bind(scope, day, limit)
    .first();
  return row !== null;
}

async function giveBack(db: Database, scopes: string[], day: string): Promise<void> {
  await db.batch(scopes.map((scope) => db.prepare('UPDATE ai_usage SET used = used - 1 WHERE scope = ? AND day = ? AND used > 0').bind(scope, day)));
}
