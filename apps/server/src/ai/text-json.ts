import { z } from 'zod';
import { UnusableAnswer } from './contract.ts';

export function schemaOf(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return rest;
}

/** Cho mô hình không biết ép khuôn: dán khuôn vào lời dặn. */
export const withSchema = (system: string, schema: z.ZodType): string =>
  `${system}\n\nReply with one JSON object and nothing else. It must match this JSON Schema:\n${JSON.stringify(schemaOf(schema))}`;

/** Lấy JSON ra khỏi câu trả lời, kể cả khi mô hình rào thêm ``` hay vài chữ dẫn, rồi soát đúng khuôn. */
export function parseAnswer<T>(text: string, schema: z.ZodType<T>): T {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  let value: unknown;
  try {
    value = JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new UnusableAnswer('không phải JSON');
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new UnusableAnswer(parsed.error.issues[0]!.message);
  return parsed.data;
}

interface Chunk {
  response?: string | null;
  choices?: { delta?: { content?: string | null } }[];
}

/** Đọc dòng sự kiện `data: {…}` của cả kiểu OpenAI lẫn kiểu Workers AI. */
export async function* readStream(body: ReadableStream<Uint8Array>): AsyncIterable<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer += done ? '\n' : decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop()!;
      for (const line of lines) {
        const data = line.match(/^data:\s*(\{.*)$/)?.[1];
        if (!data) continue;
        const chunk = JSON.parse(data) as Chunk;
        const text = chunk.choices?.[0]?.delta?.content ?? chunk.response;
        if (text) yield text;
      }
      if (done) return;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
