import type { CefrLevel, PartOfSpeech } from '@lexiflow/core';

/**
 * Dạng nén của một mục từ trong các file shard:
 * i = phiên âm, c = CEFR, e = 1 nếu CEFR là ước lượng, r = hạng tần suất,
 * s = [từ loại, nghĩa, ví dụ?, dịch ví dụ?][], p = các cụm có chứa từ.
 */
export interface PackedEntry {
  i?: string;
  c?: CefrLevel;
  e?: 1;
  r?: number;
  s: [PartOfSpeech, string, string?, string?][];
  p?: string[];
}
export type Shard = Record<string, PackedEntry>;

/** File chứa một mục từ: hai chữ cái đầu của chữ đầu tiên. */
export function shardOf(term: string): string {
  const letters = term.toLowerCase().replace(/[^a-z]/g, '');
  return (letters.slice(0, 2) || 'zz').padEnd(2, '_');
}
