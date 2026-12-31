import type { WordKind } from './types.ts';

/** Chuẩn hoá để cùng một từ lưu ở hai máy cho ra cùng một id, nhờ vậy đồng bộ không tạo bản trùng. */
export function normalizeTerm(term: string): string {
  return term
    .normalize('NFC')
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .toLowerCase();
}

/** Băm FNV-1a 53 bit: đủ để phân biệt câu trong một kho cá nhân, không dùng cho bảo mật. */
export function hashText(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function wordId(term: string): string {
  const key = normalizeTerm(term);
  return key.length <= 80 ? `en:${key}` : `en:#${hashText(key)}`;
}

export function contextId(word: string, sentence: string): string {
  return `${word}|${hashText(sentence.replace(/\s+/g, ' ').trim().toLowerCase())}`;
}

export function kindOf(term: string): WordKind {
  const words = normalizeTerm(term).split(' ');
  if (words.length === 1) return 'word';
  return words.length <= 6 && !/[.!?;]/.test(term.trim().slice(0, -1)) ? 'phrase' : 'sentence';
}
