import type { Context, MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { z } from 'zod';
import type { App } from './env.ts';
import { ApiError } from './errors.ts';
import { sha256 } from './keys.ts';

const HOUR = 3_600_000;

/** Chỉ cho máy đã nối đi tiếp. */
export const signedIn: MiddlewareHandler<App> = async (c, next) => {
  const token = c.req.header('authorization')?.match(/^Bearer (\S+)$/)?.[1];
  const row = token
    ? await c.env.DB.prepare('SELECT d.id, d.account_id, d.last_seen, a.ai_limit FROM devices d JOIN accounts a ON a.id = d.account_id WHERE d.token_hash = ?')
        .bind(await sha256(token))
        .first<{ id: string; account_id: string; last_seen: number; ai_limit: number | null }>()
    : null;
  if (!row) throw new ApiError(401, 'unauthorized', 'Máy này đã bị ngắt khỏi tài khoản đồng bộ. Hãy kết nối lại trong Cài đặt.');
  c.set('device', { id: row.id, account: row.account_id, aiLimit: row.ai_limit });
  // Mỗi giờ ghi một lần là đủ để biết máy nào còn dùng, khỏi tốn lượt ghi.
  if (Date.now() - row.last_seen > HOUR) c.executionCtx.waitUntil(c.env.DB.prepare('UPDATE devices SET last_seen = ? WHERE id = ?').bind(Date.now(), row.id).run());
  await next();
};

/** Mỗi nhà mạng IPv6 cấp cho một hộ cả dải /64, nên đếm theo dải chứ không theo từng địa chỉ. */
const networkOf = (ip: string): string => (ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip);

/** Chặn gọi dồn dập. Đã đăng nhập thì đếm theo tài khoản, chưa thì theo địa chỉ mạng (chỉ để đếm, không lưu lại). */
export const limited = (action: string): MiddlewareHandler<App> => async (c, next) => {
  const who = c.get('device')?.account ?? networkOf(c.req.header('cf-connecting-ip') ?? 'local');
  const { success } = await c.env.LIMITER.limit({ key: `${action}:${who}` });
  if (!success) throw new ApiError(429, 'too_fast', 'Bạn thao tác hơi nhanh. Chờ một phút rồi thử lại.');
  await next();
};

export const maxBody = (bytes: number) =>
  bodyLimit({
    maxSize: bytes,
    onError: () => {
      throw new ApiError(413, 'too_large', 'Dữ liệu gửi lên lớn quá mức cho phép.');
    },
  });

export async function readBody<S extends z.ZodType>(c: Context<App>, schema: S): Promise<z.output<S>> {
  const parsed = schema.safeParse(await c.req.json().catch(() => undefined));
  if (parsed.success) return parsed.data;
  const { path, message } = parsed.error.issues[0]!;
  throw new ApiError(400, 'invalid', `Dữ liệu gửi lên không đúng dạng (${path.join('.') || 'nội dung'}: ${message}).`);
}
