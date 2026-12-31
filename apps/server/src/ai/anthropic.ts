import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { type AiProvider, misconfigured, overloaded, refused, UnusableAnswer } from './contract.ts';

/** Các mô hình cho phép tự chuyển sang mô hình khác khi bộ lọc an toàn từ chối nhầm. */
const HAS_FALLBACK = /^claude-(fable-5-[12]|opus-5(-[56])?|sonnet-5-[56])$/;

export function anthropicProvider(apiKey: string, model: string): AiProvider {
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 90_000 });
  const rescue = HAS_FALLBACK.test(model) ? { betas: ['server-side-fallback-2026-07-01' as const], fallbacks: 'default' as const } : {};

  return {
    name: 'anthropic',
    model,

    async answer({ system, material, schema, effort }, signal) {
      const message = await client.beta.messages
        .parse({ model, max_tokens: 16_000, system, messages: [{ role: 'user', content: material }], output_config: { effort, format: betaZodOutputFormat(schema) }, ...rescue }, { signal })
        .catch((error: unknown) => {
          throw translate(error);
        });
      if (message.stop_reason === 'refusal') throw refused();
      if (message.stop_reason !== 'end_turn' || !message.parsed_output) throw new UnusableAnswer(String(message.stop_reason));
      return message.parsed_output;
    },

    async *chat({ system, messages }, signal) {
      try {
        const stream = client.beta.messages.stream({ model, max_tokens: 16_000, system, messages, output_config: { effort: 'low' }, ...rescue }, { signal });
        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') yield event.delta.text;
          if (event.type === 'message_delta' && event.delta.stop_reason === 'refusal') throw refused();
        }
      } catch (error) {
        throw translate(error);
      }
    },
  };
}

function translate(error: unknown): unknown {
  if (error instanceof Anthropic.APIUserAbortError) return error;
  if (error instanceof Anthropic.APIConnectionError || error instanceof Anthropic.RateLimitError || error instanceof Anthropic.InternalServerError) return overloaded();
  if (error instanceof Anthropic.APIError) {
    console.error('AI trả lỗi', error.status, error.message);
    return misconfigured();
  }
  // parse() ném lỗi khi JSON bị cắt cụt hoặc sai khuôn.
  return error instanceof Anthropic.AnthropicError ? new UnusableAnswer(error.message) : error;
}
