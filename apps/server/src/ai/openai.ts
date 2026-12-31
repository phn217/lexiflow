import { type AiProvider, misconfigured, overloaded, refused, UnusableAnswer } from './contract.ts';
import { parseAnswer, readStream, schemaOf, withSchema } from './text-json.ts';

interface Completion {
  choices?: { message?: { content?: string | null; refusal?: string | null } }[];
}

/** Mọi dịch vụ nói chung chuẩn với OpenAI: OpenAI, Groq, OpenRouter, Gemini, hoặc Ollama chạy trên máy mình. */
export function openAiProvider(baseUrl: string, apiKey: string, model: string): AiProvider {
  /** `null` khi dịch vụ chê yêu cầu sai dạng (400, 422), để nơi gọi thử cách khác. */
  const call = async (body: Record<string, unknown>, signal: AbortSignal): Promise<Response | null> => {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}) },
      body: JSON.stringify({ model, ...body }),
      signal,
    }).catch((error: Error) => {
      throw error.name === 'AbortError' ? error : overloaded();
    });
    if (res.ok) return res;
    console.error('AI trả lỗi', res.status, (await res.text()).slice(0, 500));
    if (res.status === 400 || res.status === 422) return null;
    throw res.status === 429 || res.status >= 500 ? overloaded() : misconfigured();
  };
  const talk = (system: string, material: string) => [{ role: 'system', content: system }, { role: 'user', content: material }];

  return {
    name: 'openai',
    model,

    async answer({ system, material, schema }, signal) {
      const res =
        (await call({ messages: talk(system, material), response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: schemaOf(schema) } } }, signal)) ??
        (await call({ messages: talk(withSchema(system, schema), material), response_format: { type: 'json_object' } }, signal));
      if (!res) throw misconfigured();
      const message = ((await res.json()) as Completion).choices?.[0]?.message;
      if (message?.refusal) throw refused();
      if (!message?.content) throw new UnusableAnswer('trống');
      return parseAnswer(message.content, schema);
    },

    async *chat({ system, messages }, signal) {
      const res = await call({ messages: [{ role: 'system', content: system }, ...messages], stream: true }, signal);
      if (!res?.body) throw misconfigured();
      yield* readStream(res.body);
    },
  };
}
