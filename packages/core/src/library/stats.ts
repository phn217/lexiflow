import { isDue, recall, statusOf } from '../learn/memory.ts';
import type { Encounter, LearningStatus, MemoryCard, Review, Word, WordContext } from '../types.ts';

/** Ngày theo giờ máy người dùng, dạng 2026-12-30. */
export function dayKey(time: number): string {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return dayKey(new Date(y, m - 1, d + delta, 12).getTime());
}

export function countByStatus(words: readonly Word[], cards: ReadonlyMap<string, MemoryCard>, now: number): Record<LearningStatus, number> {
  const out: Record<LearningStatus, number> = { new: 0, learning: 0, fading: 0, mastered: 0, known: 0 };
  for (const w of words) out[statusOf(cards.get(w.id), w.known, now)]++;
  return out;
}

/** Từ cần ôn: đến hạn trước (nhớ ít nhất lên đầu), rồi tới từ mới trong giới hạn mỗi ngày. */
export function buildQueue(words: readonly Word[], cards: ReadonlyMap<string, MemoryCard>, now: number, newLimit: number): string[] {
  const active = words.filter((w) => !w.known);
  const seen = active.filter((w) => cards.get(w.id)?.lastReview);
  const due = seen
    .filter((w) => isDue(cards.get(w.id)!, now))
    .sort((a, b) => recall(cards.get(a.id)!, now) - recall(cards.get(b.id)!, now));
  const fresh = active.filter((w) => !cards.get(w.id)?.lastReview).sort((a, b) => b.createdAt - a.createdAt);
  return [...due, ...fresh.slice(0, Math.max(0, newLimit))].map((w) => w.id);
}

/** Số từ tới lượt ôn trong từng ngày sắp tới; ô đầu là hôm nay, gộp cả từ đã quá hẹn. */
export function dueByDay(words: readonly Word[], cards: ReadonlyMap<string, MemoryCard>, now: number, days = 7): number[] {
  const today = dayKey(now);
  const keys = Array.from({ length: days }, (_, i) => addDays(today, i));
  const out = keys.map(() => 0);
  for (const w of words) {
    const card = cards.get(w.id);
    if (w.known || !card?.lastReview) continue;
    const at = card.due <= now ? 0 : keys.indexOf(dayKey(card.due));
    if (at >= 0) out[at]!++;
  }
  return out;
}

export function reviewsByDay(reviews: readonly Pick<Review, 'at'>[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of reviews) out.set(dayKey(r.at), (out.get(dayKey(r.at)) ?? 0) + 1);
  return out;
}

/** Số ngày học liên tiếp tính tới hôm nay; hôm nay chưa học thì chuỗi hôm qua vẫn còn. */
export function streak(days: ReadonlyMap<string, number>, today: string): number {
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export interface TopicStrength {
  topic: string;
  words: number;
  /** Xác suất nhớ trung bình của các từ đã ôn trong chủ đề, null nếu chưa ôn từ nào. */
  recall: number | null;
}

export function topicStrengths(words: readonly Word[], cards: ReadonlyMap<string, MemoryCard>, now: number): TopicStrength[] {
  const groups = new Map<string, Word[]>();
  for (const w of words) groups.set(w.topic || 'general', [...(groups.get(w.topic || 'general') ?? []), w]);
  return [...groups]
    .map(([topic, list]) => {
      const known = list.filter((w) => w.known).length;
      const studied = list.flatMap((w) => (!w.known && cards.get(w.id)?.lastReview ? [recall(cards.get(w.id)!, now)] : []));
      const total = known + studied.length;
      return { topic, words: list.length, recall: total ? (known + studied.reduce((a, b) => a + b, 0)) / total : null };
    })
    .sort((a, b) => b.words - a.words);
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export interface MonthRecap {
  /** 2026-12 */
  month: string;
  saved: number;
  reviews: number;
  studyDays: number;
  /** Tỉ lệ trả lời nhớ được trong các lần ôn (không tính lần học đầu tiên). */
  accuracy: number | null;
  mastered: number;
  encounters: number;
  topTopic: string | null;
  topSource: string | null;
  sources: number;
  /** Từ khó nhất tháng: quên nhiều lần nhất. */
  hardest: { id: string; misses: number } | null;
  /** Từ gặp lại nhiều nhất khi đọc. */
  mostMet: { id: string; count: number } | null;
}

const top = (counts: ReadonlyMap<string, number>): [string, number] | null => [...counts].sort((a, b) => b[1] - a[1])[0] ?? null;
const bump = (m: Map<string, number>, k: string, n = 1) => m.set(k, (m.get(k) ?? 0) + n);

export function monthRecap(
  month: string,
  data: { words: readonly Word[]; contexts: readonly WordContext[]; reviews: readonly Review[]; encounters: readonly Encounter[]; cards: ReadonlyMap<string, MemoryCard> },
  now: number,
): MonthRecap {
  const inMonth = (t: number) => dayKey(t).startsWith(month);
  const saved = data.words.filter((w) => inMonth(w.createdAt));
  const reviews = data.reviews.filter((r) => inMonth(r.at));
  const firstReview = new Map<string, number>();
  for (const r of data.reviews) firstReview.set(r.wordId, Math.min(firstReview.get(r.wordId) ?? Infinity, r.at));
  const repeat = reviews.filter((r) => r.at > firstReview.get(r.wordId)!);
  const topics = new Map<string, number>();
  for (const w of saved) if (w.topic && w.topic !== 'general') bump(topics, w.topic);
  const sources = new Map<string, number>();
  for (const c of data.contexts) if (inMonth(c.createdAt) && hostOf(c.url)) bump(sources, hostOf(c.url));
  const misses = new Map<string, number>();
  for (const r of repeat) if (r.grade === 1) bump(misses, r.wordId);
  const met = new Map<string, number>();
  for (const e of data.encounters) if (e.day.startsWith(month)) bump(met, e.wordId, e.count);
  const hardest = top(misses);
  const mostMet = top(met);
  return {
    month,
    saved: saved.length,
    reviews: reviews.length,
    studyDays: reviewsByDay(reviews).size,
    accuracy: repeat.length ? repeat.filter((r) => r.grade > 1).length / repeat.length : null,
    mastered: data.words.filter((w) => statusOf(data.cards.get(w.id), w.known, now) === 'mastered').length,
    encounters: [...met.values()].reduce((a, b) => a + b, 0),
    topTopic: top(topics)?.[0] ?? null,
    topSource: top(sources)?.[0] ?? null,
    sources: sources.size,
    hardest: hardest && { id: hardest[0], misses: hardest[1] },
    mostMet: mostMet && { id: mostMet[0], count: mostMet[1] },
  };
}
