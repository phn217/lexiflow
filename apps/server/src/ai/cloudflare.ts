import type { WorkersAi } from '../env.ts';
import { type AiProvider, overloaded, UnusableAnswer } from './contract.ts';
import { parseAnswer, readStream, withSchema } from './text-json.ts';

/** Mô hình cũ trả `response`, mô hình mới trả theo kiểu OpenAI. */
interface Reply {
  response?: unknown;
  choices?: { message?: { content?: string | null } }[];
}

/** AI chạy ngay trên Cloudflare, có hạn mức miễn phí mỗi ngày và không cần khoá riêng. */
export function cloudflareProvider(ai: WorkersAi, model: string): AiProvider {
  const run = (input: Record<string, unknown>, signal: AbortSignal) =>
    ai.run(model, input, { signal }).catch((error: Error) => {
      if (signal.aborted) throw error;
      console.error('Workers AI trả lỗi', error.message);
      throw overloaded();
    });

  return {
    name: 'cloudflare',
    model,

    async answer({ system, material, schema }, signal) {
      // Phần lớn mô hình ở đây không biết ép khuôn, nên luôn dán khuôn vào lời dặn rồi tự soát.
      const reply = (await run({ messages: [{ role: 'system', content: withSchema(system, schema) }, { role: 'user', content: material }], max_tokens: 4000 }, signal)) as Reply;
      const content = reply.choices?.[0]?.message?.content ?? reply.response;
      if (!content) throw new UnusableAnswer('trống');
      return parseAnswer(typeof content === 'string' ? content : JSON.stringify(content), schema);
    },

    async *chat({ system, messages }, signal) {
      yield* readStream((await run({ messages: [{ role: 'system', content: system }, ...messages], max_tokens: 1500, stream: true }, signal)) as ReadableStream<Uint8Array>);
    },
  };
}
