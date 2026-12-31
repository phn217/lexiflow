import { IRREGULAR, STANDALONE } from './irregular.ts';

const VOWEL = /[aeiouy]/;
const DOUBLED = /([bdfgklmnprstvz])\1$/;

function stems(base: string): string[] {
  const out = [base];
  if (DOUBLED.test(base)) out.push(base.slice(0, -1));
  out.push(base + 'e');
  return out;
}

/** Mọi dạng gốc có thể có, theo thứ tự đáng tin nhất trước. Chưa kiểm tra từ có thật hay không. */
export function lemmaCandidates(word: string): string[] {
  const w = word.toLowerCase().replace(/[’‘]/g, "'").replace(/'s$|s'$/, (m) => (m === "s'" ? 's' : ''));
  const out: string[] = [];
  const irregular = IRREGULAR.get(w);
  if (irregular) out.push(irregular);
  if (w.length > 3) {
    if (w.endsWith('ies')) out.push(w.slice(0, -3) + 'y', w.slice(0, -1));
    else if (/(s|x|z|ch|sh|o)es$/.test(w)) out.push(w.slice(0, -2), w.slice(0, -1));
    else if (w.endsWith('s') && !/(ss|us|is)$/.test(w)) out.push(w.slice(0, -1));
    if (w.endsWith('ied')) out.push(w.slice(0, -3) + 'y');
    else if (w.endsWith('ed') && VOWEL.test(w.slice(0, -2))) out.push(...edStems(w.slice(0, -2)));
    if (w.endsWith('ying')) out.push(w.slice(0, -3));
    else if (w.endsWith('ing') && VOWEL.test(w.slice(0, -3))) out.push(...edStems(w.slice(0, -3)));
    if (w.endsWith('ier')) out.push(w.slice(0, -3) + 'y');
    else if (w.endsWith('iest')) out.push(w.slice(0, -4) + 'y');
    else if (w.endsWith('est') && w.length > 5) out.push(...stems(w.slice(0, -3)));
  }
  out.push(w);
  return [...new Set(out.filter((c) => c.length > 1 || c === 'a' || c === 'i'))];
}

/**
 * Tính từ gốc của dạng so sánh hơn: larger → large, bigger → big. Để riêng vì đuôi -er còn là của hàng trăm từ
 * không liên quan (corner, number, teacher): chỉ dùng khi từ điển không có chính từ đó.
 */
export function comparativeStems(word: string): string[] {
  return word.length > 4 && word.endsWith('er') && VOWEL.test(word.slice(0, -2)) ? edStems(word.slice(0, -2)) : [];
}

/** Dạng so sánh hơn của một tính từ: large → larger, big → bigger. */
export function comparativeOf(adjective: string): string {
  if (/[^aeiou]y$/.test(adjective)) return `${adjective.slice(0, -1)}ier`;
  if (adjective.endsWith('e')) return `${adjective}r`;
  return /^[^aeiou]*[aeiou][bdgmnpt]$/.test(adjective) ? `${adjective}${adjective.at(-1)}er` : `${adjective}er`;
}

/** "hop(p)ed" → hop, "hoped" → hope: phụ âm đôi thì bỏ bớt trước, còn lại thử thêm "e" trước. */
function edStems(base: string): string[] {
  // call, kiss, stuff, buzz vốn có sẵn chữ đôi; plan, stop thì chữ đôi do thêm -ed.
  if (/([lsfz])\1$/.test(base)) return [base, base.slice(0, -1), base + 'e'];
  if (DOUBLED.test(base)) return [base.slice(0, -1), base, base + 'e'];
  const needsE = /(?:[aeiou][bcdgklmnprstuvz]|[aeiou]r[cgsv]|n[cg]|[dtblgkpcz]l|[^aeiou]u|[lr]v|[nr]s)$/.test(base) && !/[aeiou]{2}[bdgklmnprt]$/.test(base);
  return needsE ? [base + 'e', base] : [base, base + 'e'];
}

export interface Lexicon {
  has(word: string): boolean;
  /** Từ đứng riêng trong danh sách từ vựng chuẩn (building, interesting…), không nên đưa về gốc. */
  isHeadword?(word: string): boolean;
}

/** Dạng gốc tốt nhất có trong từ điển; trả về chính từ đó nếu không tìm thấy. */
export function lemmatize(word: string, lexicon: Lexicon): string {
  const lower = word.toLowerCase().replace(/[’‘]/g, "'");
  const bare = lower.replace(/'s$/, '');
  if (STANDALONE.has(bare) && lexicon.has(bare)) return bare;
  if (IRREGULAR.has(bare)) return IRREGULAR.get(bare)!;
  if (lexicon.isHeadword?.(bare)) return bare;
  return [...lemmaCandidates(bare), ...comparativeStems(bare)].find((c) => lexicon.has(c)) ?? bare;
}
