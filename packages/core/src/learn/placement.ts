import type { LemmaIndex } from './coverage.ts';

/**
 * Bài đo vốn từ kiểu "biết / không biết" (Meara & Buxton 1987): mỗi dải tần suất lấy vài từ,
 * trộn thêm từ bịa để trừ đi phần đoán bừa.
 */
export const BANDS: readonly (readonly [number, number])[] = [
  [300, 1000], [1000, 2000], [2000, 3000], [3000, 4500], [4500, 6500], [6500, 9000], [9000, 13000], [13000, 20000],
];
const PER_BAND = 5;
const PSEUDO_COUNT = 10;

const PSEUDO_WORDS = (
  'plonder frimble astorial quendish brastic lomitate vellick cromper dalistic nurrow tresser hapeful glandy morrible ' +
  'spinter calvity drumple restival wendible ployster ackery bramish feltory grissen halvent joster kindrel lorriment ' +
  'mandiferous noxiety outlent peritonic quillage rudgeful scandible tromboid unveck varnic whistory yarbling'
).split(' ');

export interface PlacementItem {
  word: string;
  /** -1 là từ bịa. */
  band: number;
}

function pick<T>(list: readonly T[], count: number, random: () => number): T[] {
  const pool = [...list];
  const out: T[] = [];
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]!);
  return out;
}

export function buildPlacement(lemmas: LemmaIndex, random: () => number = Math.random): PlacementItem[] {
  const items: PlacementItem[] = BANDS.flatMap(([from, to], band) =>
    pick(lemmas.words.slice(from, to).filter((w) => w.length > 3 && lemmas.isHeadword(w)), PER_BAND, random).map((word) => ({ word, band })),
  );
  // Dải cao có thể thiếu từ nằm trong danh sách chuẩn: lấy bù bằng từ phổ biến cùng dải.
  BANDS.forEach(([from, to], band) => {
    const missing = PER_BAND - items.filter((i) => i.band === band).length;
    const used = new Set(items.map((i) => i.word));
    if (missing > 0) items.push(...pick(lemmas.words.slice(from, to).filter((w) => w.length > 4 && !used.has(w)), missing, random).map((word) => ({ word, band })));
  });
  items.push(...pick(PSEUDO_WORDS, PSEUDO_COUNT, random).map((word) => ({ word, band: -1 })));
  return pick(items, items.length, random);
}

export interface PlacementResult {
  vocabularySize: number;
  /** Tỉ lệ nhận bừa từ bịa; trên 0.3 thì kết quả kém tin cậy. */
  guessing: number;
  reliable: boolean;
}

export function scorePlacement(items: readonly PlacementItem[], known: ReadonlySet<string>): PlacementResult {
  const pseudo = items.filter((i) => i.band < 0);
  const guessing = pseudo.length ? pseudo.filter((i) => known.has(i.word)).length / pseudo.length : 0;
  let size = BANDS[0]![0];
  let previous = 1;
  BANDS.forEach(([from, to], band) => {
    const inBand = items.filter((i) => i.band === band);
    if (!inBand.length) return;
    const hits = inBand.filter((i) => known.has(i.word)).length / inBand.length;
    const corrected = guessing >= 1 ? 0 : Math.max(0, (hits - guessing) / (1 - guessing));
    // Dải hiếm hơn không thể biết nhiều hơn hẳn dải phổ biến hơn: chặn bớt may rủi của mẫu nhỏ.
    const smooth = Math.min(corrected, previous + 0.2, 1);
    previous = smooth;
    size += smooth * (to - from);
  });
  return { vocabularySize: Math.round(size / 100) * 100, guessing, reliable: guessing <= 0.3 };
}
