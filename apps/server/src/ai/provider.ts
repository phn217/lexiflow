import type { Env } from '../env.ts';
import { anthropicProvider } from './anthropic.ts';
import { cloudflareProvider } from './cloudflare.ts';
import type { AiProvider } from './contract.ts';
import { openAiProvider } from './openai.ts';

/** Có khoá nào thì dùng nhà cung cấp đó; không có gì thì máy chủ vẫn đồng bộ bình thường, chỉ tắt AI. */
export function providerOf(env: Env): AiProvider | null {
  if (env.ANTHROPIC_API_KEY) return anthropicProvider(env.ANTHROPIC_API_KEY, env.AI_MODEL || 'claude-opus-5-6');
  if (env.AI_BASE_URL && env.AI_MODEL) return openAiProvider(env.AI_BASE_URL.replace(/\/+$/, ''), env.AI_API_KEY ?? '', env.AI_MODEL);
  if (env.AI) return cloudflareProvider(env.AI, env.AI_MODEL || '@cf/google/gemma-4-26b-a4b-it');
  return null;
}
