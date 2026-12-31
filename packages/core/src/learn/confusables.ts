import type { Review } from '../types.ts';

/** Cặp kinh điển mà khoảng cách chữ không đủ gần để máy tự thấy, hoặc quá ngắn. */
const CLASSIC: readonly (readonly [string, string])[] = [
  ['affect', 'effect'], ['adapt', 'adopt'], ['accept', 'except'], ['advice', 'advise'], ['lose', 'loose'], ['quiet', 'quite'],
  ['economic', 'economical'], ['historic', 'historical'], ['principal', 'principle'], ['complement', 'compliment'], ['ensure', 'insure'],
  ['sensible', 'sensitive'], ['personal', 'personnel'], ['stationary', 'stationery'], ['rise', 'raise'], ['lie', 'lay'], ['borrow', 'lend'],
  ['precede', 'proceed'], ['imply', 'infer'], ['assure', 'ensure'], ['considerable', 'considerate'], ['successive', 'successful'],
];
const classic = new Set(CLASSIC.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));

/** Khoảng cách Damerau–Levenshtein, dừng sớm khi vượt `limit`. */
export function editDistance(a: string, b: string, limit = 3): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let min = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(row[j - 1]! + 1, previous[j]! + 1, previous[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, before[j - 2]! + 1);
      row.push(v);
      min = Math.min(min, v);
    }
    if (min > limit) return limit + 1;
    before = previous;
    previous = row;
  }
  return previous[b.length]!;
}

/** Hai từ nhìn dễ lẫn: gần giống mặt chữ nhưng không phải cùng một họ từ. */
export function looksAlike(a: string, b: string): boolean {
  if (a === b || a.includes(' ') || b.includes(' ')) return false;
  if (classic.has(`${a}|${b}`)) return true;
  const shorter = Math.min(a.length, b.length);
  if (shorter < 5 || a.startsWith(b) || b.startsWith(a)) return false;
  return editDistance(a, b, 2) <= (shorter >= 8 ? 2 : 1);
}

export interface ConfusedPair {
  a: string;
  b: string;
  /** Số lần thật sự chọn nhầm từ này thành từ kia. */
  mistakes: number;
}

/** Gộp cặp nhìn giống nhau với cặp đã từng chọn nhầm khi ôn; cặp nhầm thật đứng trước. */
export function confusedPairs(terms: readonly { id: string; term: string }[], reviews: readonly Pick<Review, 'wordId' | 'confusedWith'>[]): ConfusedPair[] {
  const pairs = new Map<string, ConfusedPair>();
  const key = (a: string, b: string) => (a < b ? `${a}\n${b}` : `${b}\n${a}`);
  const add = (a: string, b: string, mistakes: number) => {
    const k = key(a, b);
    const pair = pairs.get(k);
    if (pair) pair.mistakes += mistakes;
    else pairs.set(k, { a: a < b ? a : b, b: a < b ? b : a, mistakes });
  };
  const ids = new Set(terms.map((t) => t.id));
  for (const r of reviews) if (r.confusedWith && ids.has(r.wordId) && ids.has(r.confusedWith)) add(r.wordId, r.confusedWith, 1);
  // So từng cặp trong cùng nhóm độ dài gần nhau để không phải so toàn bộ kho với nhau.
  const byLength = new Map<number, { id: string; term: string }[]>();
  for (const t of terms) if (!t.term.includes(' ')) byLength.set(t.term.length, [...(byLength.get(t.term.length) ?? []), t]);
  for (const [length, group] of byLength) {
    for (let d = 0; d <= 2; d++) {
      const others = byLength.get(length + d);
      if (!others) continue;
      group.forEach((a, i) => {
        for (const b of d === 0 ? others.slice(i + 1) : others) if (looksAlike(a.term.toLowerCase(), b.term.toLowerCase())) add(a.id, b.id, 0);
      });
    }
  }
  // Chọn nhầm đúng một lần giữa hai từ chẳng giống nhau thường chỉ là đoán bừa, chưa phải hay nhầm.
  const term = new Map(terms.map((t) => [t.id, t.term.toLowerCase()]));
  return [...pairs.values()].filter((p) => p.mistakes !== 1 || looksAlike(term.get(p.a)!, term.get(p.b)!)).sort((x, y) => y.mistakes - x.mistakes);
}
