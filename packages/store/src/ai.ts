import type {
  ChatInput, CompareInput, Comparison, ExplainInput, Explanation, GradeInput, Quiz, QuizInput, SentenceGrade, Simplified, SimplifyInput, Story, StoryInput,
} from '@lexiflow/core/ai.ts';
import { hashText } from '@lexiflow/core';
import type { MucDatabase } from './db.ts';
import { getConnection, request, serverInfo, ServerError } from './server.ts';
import { getLocal, setLocal } from './preferences.ts';

const DAY = 86_400_000;

/** Có dùng được AI không. Đã từng hỏi máy chủ thì trả lời ngay và hỏi lại phía sau, để popup không phải chờ mạng. */
export async function aiAvailable(db: MucDatabase): Promise<boolean> {
  const connection = await getConnection(db);
  if (!connection) return false;
  const known = await getLocal<{ url: string; enabled: boolean; at: number } | null>(db, 'aiStatus', null);
  const ask = async () => {
    const { ai } = await serverInfo(connection.url, AbortSignal.timeout(2500));
    await setLocal(db, 'aiStatus', { url: connection.url, enabled: ai.enabled, at: Date.now() });
    return ai.enabled;
  };
  if (known?.url !== connection.url) return ask().catch(() => false);
  if (Date.now() - known.at > 3_600_000) void ask().catch(() => undefined);
  return known.enabled;
}

export class AiClient {
  readonly #db: MucDatabase;
  constructor(db: MucDatabase) {
    this.#db = db;
  }

  async #call<T>(task: string, input: unknown, cache: boolean, signal?: AbortSignal): Promise<T> {
    const key = cache ? `${task}:${hashText(JSON.stringify(input).toLowerCase())}` : '';
    if (key) {
      const hit = await this.#db.aiCache.get(key);
      if (hit) return hit.value as T;
    }
    const connection = await getConnection(this.#db);
    if (!connection) throw new ServerError('ai-off', 'AI cần nối với máy chủ. Mở Cài đặt để kết nối.');
    const res = await request(`${connection.url}/api/ai/${task}`, { method: 'POST', body: JSON.stringify(input), token: connection.token, ...(signal ? { signal } : {}) });
    const value = (await res.json()) as T;
    if (key) {
      await this.#db.aiCache.put({ key, at: Date.now(), value });
      await this.#db.aiCache.where('at').below(Date.now() - 90 * DAY).delete();
    }
    return value;
  }

  explain(input: ExplainInput, signal?: AbortSignal): Promise<Explanation> {
    return this.#call('explain', input, true, signal);
  }
  compare(input: CompareInput): Promise<Comparison> {
    return this.#call('compare', input, true);
  }
  simplify(input: SimplifyInput): Promise<Simplified> {
    return this.#call('simplify', input, true);
  }
  quiz(input: QuizInput): Promise<Quiz> {
    return this.#call('quiz', input, true);
  }
  story(input: StoryInput): Promise<Story> {
    return this.#call('story', input, false);
  }
  grade(input: GradeInput): Promise<SentenceGrade> {
    return this.#call('grade', input, false);
  }

  /** Trò chuyện với gia sư, chữ về tới đâu gọi `onText` tới đó. */
  async chat(input: ChatInput, onText: (text: string) => void, signal?: AbortSignal): Promise<void> {
    const connection = await getConnection(this.#db);
    if (!connection) throw new ServerError('ai-off', 'AI cần nối với máy chủ. Mở Cài đặt để kết nối.');
    const res = await request(`${connection.url}/api/ai/chat`, { method: 'POST', body: JSON.stringify(input), token: connection.token, ...(signal ? { signal } : {}) });
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      let end: number;
      while ((end = buffer.indexOf('\n\n')) >= 0) {
        const line = buffer.slice(0, end).split('\n').find((l) => l.startsWith('data: '));
        buffer = buffer.slice(end + 2);
        if (!line) continue;
        const event = JSON.parse(line.slice(6)) as { text?: string; error?: string; done?: boolean };
        if (event.error) throw new ServerError('server', event.error);
        if (event.text) onText(event.text);
        if (event.done) return;
      }
    }
    throw new ServerError('server', 'Kết nối bị ngắt giữa chừng. Gửi lại câu vừa rồi để tiếp tục.');
  }
}
