import type { ServerInfo } from '@lexiflow/core/sync.ts';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import pkg from '../package.json';
import { providerOf } from './ai/provider.ts';
import { dailyLimit, dayOf } from './ai/usage.ts';
import type { App, Env } from './env.ts';
import { ApiError } from './errors.ts';
import { accounts } from './routes/accounts.ts';
import { ai } from './routes/ai.ts';
import { syncing } from './routes/sync.ts';

const DAY = 86_400_000;

export const app = new Hono<App>().basePath('/api');

// Mở cho mọi nguồn được vì máy chủ không dùng cookie: không có thẻ trong header thì không đọc được gì.
// Nhờ vậy tiện ích và bản web đặt ở nơi khác đều nối được.
app.use(cors({ origin: '*', allowHeaders: ['authorization', 'content-type'], allowMethods: ['GET', 'POST', 'DELETE'], maxAge: 86_400 }));

app.get('/health', (c) => {
  const provider = providerOf(c.env);
  const info: ServerInfo = {
    name: 'lexiflow',
    version: pkg.version,
    signup: c.env.SIGNUP_CODE ? 'invite' : 'open',
    ai: { enabled: provider !== null, provider: provider?.name ?? '', model: provider?.model ?? '', dailyLimit: dailyLimit(c.env) },
  };
  return c.json(info);
});
app.route('/', accounts);
app.route('/', syncing);
app.route('/', ai);

app.notFound((c) => c.json({ error: 'not_found', message: 'Máy chủ không có địa chỉ này. Có thể ứng dụng và máy chủ đang lệch phiên bản.' }, 404));
app.onError((error, c) => {
  if (error instanceof ApiError) return c.json({ error: error.code, message: error.message }, error.status);
  console.error(error);
  return c.json({ error: 'server', message: 'Máy chủ gặp lỗi. Thử lại sau ít phút.' }, 500);
});

/** Việc dọn dẹp hằng đêm. */
async function cleanUp({ DB }: Env): Promise<void> {
  const now = Date.now();
  await DB.batch([
    DB.prepare('DELETE FROM pairings WHERE expires_at < ?').bind(now),
    DB.prepare('DELETE FROM ai_cache WHERE created_at < ?').bind(now - 90 * DAY),
    DB.prepare('DELETE FROM ai_usage WHERE day < ?').bind(dayOf(now - 40 * DAY)),
  ]);
}

export default {
  fetch: app.fetch,
  scheduled: (_event: unknown, env: Env) => cleanUp(env),
};
