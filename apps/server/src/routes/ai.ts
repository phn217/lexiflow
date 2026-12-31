import { chatInput } from '@lexiflow/core/ai.ts';
import { type Context, Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { ask } from '../ai/ask.ts';
import type { AiProvider } from '../ai/contract.ts';
import { providerOf } from '../ai/provider.ts';
import { type Task, tasks, tutorPrompt } from '../ai/tasks.ts';
import { spend } from '../ai/usage.ts';
import type { App } from '../env.ts';
import { ApiError } from '../errors.ts';
import { limited, maxBody, readBody, signedIn } from '../guards.ts';
import { sha256 } from '../keys.ts';

/** Trình duyệt chỉ nói chuyện với đây; khoá AI không bao giờ rời máy chủ. */
export const ai = new Hono<App>();
const guards = [maxBody(200_000), signedIn, limited('ai')] as const;

function requireProvider(c: Context<App>): AiProvider {
  const provider = providerOf(c.env);
  if (!provider) throw new ApiError(503, 'ai_disabled', 'Máy chủ này chưa bật AI. Từ điển và ôn tập vẫn dùng bình thường.');
  return provider;
}

for (const [name, task] of Object.entries(tasks) as [string, Task<unknown, unknown>][]) {
  ai.post(`/ai/${name}`, ...guards, async (c) => {
    const provider = requireProvider(c);
    const input = await readBody(c, task.input);

    const key = task.shareable?.(input) ? await sha256(JSON.stringify([name, provider.model, task.system, input]).toLowerCase()) : null;
    if (key) {
      const known = await c.env.DB.prepare('SELECT value FROM ai_cache WHERE key = ?').bind(key).first<{ value: string }>();
      if (known) return c.body(known.value, 200, { 'content-type': 'application/json' });
    }

    const refund = await spend(c.env, c.get('device'));
    try {
      const answer = await ask(provider, task, input, c.req.raw.signal);
      if (key) c.executionCtx.waitUntil(c.env.DB.prepare('INSERT OR REPLACE INTO ai_cache (key, value, created_at) VALUES (?, ?, ?)').bind(key, JSON.stringify(answer), Date.now()).run());
      return c.json(answer as object);
    } catch (error) {
      await refund();
      throw error;
    }
  });
}

ai.post('/ai/chat', ...guards, async (c) => {
  const provider = requireProvider(c);
  const { messages, learner } = await readBody(c, chatInput);
  if (messages.at(-1)!.role !== 'user') throw new ApiError(400, 'invalid', 'Tin cuối phải là của người học.');
  const refund = await spend(c.env, c.get('device'));
  return streamSSE(c, async (stream) => {
    const stop = new AbortController();
    stream.onAbort(() => stop.abort());
    let said = false;
    try {
      for await (const text of provider.chat({ system: tutorPrompt(learner), messages }, stop.signal)) {
        said = true;
        await stream.writeSSE({ data: JSON.stringify({ text }) });
      }
      await stream.writeSSE({ data: JSON.stringify(said ? { done: true } : { error: 'AI không trả lời gì. Gửi lại câu vừa rồi nhé.' }) });
    } catch (error) {
      if (stop.signal.aborted) return;
      if (!(error instanceof ApiError)) console.error('Trò chuyện hỏng giữa chừng', error);
      await stream.writeSSE({ data: JSON.stringify({ error: error instanceof ApiError ? error.message : 'AI bị ngắt giữa chừng. Gửi lại câu vừa rồi nhé.' }) });
    }
    if (!said) await refund();
  });
});
