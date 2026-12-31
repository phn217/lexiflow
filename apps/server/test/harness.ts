import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getPlatformProxy } from 'wrangler';
import type { Env } from '../src/env.ts';
import worker, { app } from '../src/index.ts';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export interface Reply<T = Record<string, unknown>> {
  status: number;
  body: T;
}

/** Máy chủ thật với D1 và bộ đếm nhịp thật của Miniflare, chỉ khác là gọi thẳng hàm chứ không qua mạng. */
export async function startServer() {
  const proxy = await getPlatformProxy({ configPath: at('../wrangler.jsonc'), persist: false });
  const env = proxy.env as unknown as Env;
  for (const file of readdirSync(at('../migrations')).sort()) {
    const sql = readFileSync(at(`../migrations/${file}`), 'utf8').replace(/--.*$/gm, '');
    await env.DB.batch(sql.split(';').filter((s) => s.trim()).map((s) => env.DB.prepare(s)));
  }
  const waiting: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => void waiting.push(p), passThroughOnException() {} };

  const handle = async (request: Request): Promise<Response> => app.fetch(request, env, ctx as never);
  /** Đặt vào chỗ `fetch` của trình duyệt để ứng dụng thật nói chuyện với máy chủ thật. */
  const asFetch = async (input: string | URL | Request, init?: RequestInit) => handle(new Request(input, init));

  async function call<T = Record<string, unknown>>(method: string, path: string, options: { token?: string; body?: unknown; ip?: string } = {}): Promise<Reply<T>> {
    const response = await handle(
      new Request(`https://muc.test/api${path}`, {
        method,
        headers: {
          'content-type': 'application/json',
          'cf-connecting-ip': options.ip ?? '203.0.113.1',
          ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
        },
        ...(options.body === undefined ? {} : { body: typeof options.body === 'string' ? options.body : JSON.stringify(options.body) }),
      }),
    );
    const text = await response.text();
    return { status: response.status, body: (text ? JSON.parse(text) : null) as T };
  }

  let people = 0;
  return {
    env,
    handle,
    asFetch,
    call,
    /** Mỗi người mới ở một mạng khác nhau, khỏi vướng giới hạn mở tài khoản. */
    async signUp(device = 'Máy thử') {
      const { body } = await call<{ token: string; recoveryKey: string }>('POST', '/accounts', { body: { device }, ip: `198.51.100.${++people}` });
      return body;
    },
    async rows<T = Record<string, unknown>>(sql: string): Promise<T[]> {
      return (await env.DB.batch([env.DB.prepare(sql)]))[0]!.results as T[];
    },
    settled: () => Promise.all(waiting.splice(0)),
    nightly: () => worker.scheduled(null, env),
    stop: () => proxy.dispose(),
  };
}

export type TestServer = Awaited<ReturnType<typeof startServer>>;
