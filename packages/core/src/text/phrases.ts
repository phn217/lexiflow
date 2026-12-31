import { lemmaCandidates } from './lemma.ts';
import type { Token } from './tokenize.ts';

/** Chỗ trống trong mục từ điển: "take somebody aback", "make up one's mind". */
const OBJECT_SLOT = new Set(['somebody', 'someone', 'something', 'sb', 'sth', 'oneself', 'smb', 'smt']);
const POSSESSIVE = new Set(['my', 'your', 'his', 'her', 'its', 'our', 'their']);
const REFLEXIVE = new Set(['myself', 'yourself', 'himself', 'herself', 'itself', 'ourselves', 'yourselves', 'themselves']);
const words = (list: string) => new Set(list.split(' '));
/** Tiểu từ thuần tuý, tách khỏi động từ thoải mái: "gave the whole thing up". */
const ADVERBS = words('up down out away back apart aside forward together ahead');
/** Vừa là tiểu từ vừa là giới từ: "put the coat on" là put on, còn "put the coat on the chair" thì không. */
const MIXED = words('in on off over through along around round about by across');
/** Giới từ không tách khỏi động từ, chỉ chen được một trạng từ: "deal quickly with". */
const PREPOSITIONS = words('for into to with under after against at of from upon');
/** Mở đầu bằng những chữ này thì không phải cụm động từ, các chữ phải đứng liền nhau: "next to", "all over", "used to". */
const FIXED_FIRST = words('a an the all as at better by far for from good hands how in kind more next of on once out over right so sort that to up upside used well what');
const OBJECT_START = words('it him her them me us you this that these those the a an my your his its our their some any all both each everything something anything everyone');
/** Chữ đi ngay sau một tiểu từ thật sự: "turned it on before dinner". */
const AFTER_PARTICLE = words('and or but when before after because if again for at to so while until then now today as with without since though although too also first');
const CLAUSE_BREAK = /[.!?;:,]/;
/** Số chữ được phép xen giữa một cụm dài: "take all of these into account". */
const MAX_GAP = 4;

export interface PhraseMatch {
  phrase: string;
  startToken: number;
  endToken: number;
}

function sameWord(token: string, part: string): boolean {
  const t = token.toLowerCase().replace(/’/g, "'");
  if (part === "one's") return POSSESSIVE.has(t) || t.endsWith("'s");
  if (OBJECT_SLOT.has(part)) return part === 'oneself' ? REFLEXIVE.has(t) : true;
  return t === part || lemmaCandidates(t).includes(part);
}

/** Được chen tối đa bao nhiêu chữ ngay sau động từ. */
function gapAllowed(parts: readonly string[]): number {
  const second = parts[1]!;
  if (FIXED_FIRST.has(parts[0]!)) return 0;
  if (parts.length === 2) return ADVERBS.has(second) || MIXED.has(second) ? 3 : PREPOSITIONS.has(second) ? 1 : 0;
  // "take it into account", "give him the benefit of the doubt": phần đuôi dài nên khó nhầm.
  return parts.length > 3 || ADVERBS.has(second) || MIXED.has(second) || PREPOSITIONS.has(second) ? MAX_GAP : 0;
}

/** Những chữ chen giữa có thật là tân ngữ hay trạng từ của cụm này không. */
function gapFits(tokens: readonly Token[], from: number, hit: number, parts: readonly string[], text?: string): boolean {
  const second = parts[1]!;
  const first = tokens[from]!.text.toLowerCase();
  if (hit === from + 1 && first.endsWith('ly')) return true;
  if (parts.length > 2) return !PREPOSITIONS.has(parts.at(-1)!) || OBJECT_START.has(first);
  if (ADVERBS.has(second)) return true;
  if (!MIXED.has(second) || !OBJECT_START.has(first)) return false;
  const next = tokens[hit + 1];
  return !next || (text !== undefined && CLAUSE_BREAK.test(text.slice(tokens[hit]!.end, next.start))) || AFTER_PARTICLE.has(next.text.toLowerCase());
}

/** Vị trí các token khớp với từng chữ của cụm, hoặc null. */
function matchFrom(tokens: readonly Token[], start: number, parts: readonly string[], text?: string): number[] | null {
  const hits: number[] = [];
  let i = start;
  for (let p = 0; p < parts.length; p++) {
    const gap = p === 1 ? gapAllowed(parts) : 0;
    let hit = -1;
    for (let j = i; j <= i + gap && j < tokens.length; j++) {
      if (text && j > start && CLAUSE_BREAK.test(text.slice(tokens[j - 1]!.end, tokens[j]!.start))) break;
      if (sameWord(tokens[j]!.text, parts[p]!)) {
        hit = j;
        break;
      }
    }
    if (hit < 0 || (hit > i && !gapFits(tokens, i, hit, parts, text))) return null;
    hits.push(hit);
    i = hit + 1;
  }
  return hits;
}

/** Cụm dài nhất trong `phrases` có dùng chính token đang chọn (không tính tân ngữ xen giữa). */
export function findPhrase(tokens: readonly Token[], selected: number, phrases: readonly string[], text?: string): PhraseMatch | null {
  let best: (PhraseMatch & { size: number }) | null = null;
  for (const phrase of phrases) {
    const parts = phrase.split(' ');
    if (parts.length < 2) continue;
    for (let start = Math.max(0, selected - parts.length - MAX_GAP + 1); start <= selected; start++) {
      if (!sameWord(tokens[start]!.text, parts[0]!)) continue;
      const hits = matchFrom(tokens, start, parts, text);
      if (!hits?.includes(selected)) continue;
      const end = hits.at(-1)!;
      const tight = end - start + 1 === parts.length;
      const size = parts.length * 2 + (tight ? 1 : 0);
      if (!best || size > best.size) best = { phrase, startToken: start, endToken: end, size };
      break;
    }
  }
  return best && { phrase: best.phrase, startToken: best.startToken, endToken: best.endToken };
}
