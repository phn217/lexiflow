import { confusedPairs } from '../learn/confusables.ts';
import type { Review, Word, WordContext } from '../types.ts';

export type EdgeKind = 'confused' | 'family' | 'contains' | 'synonym' | 'source' | 'topic';
export const EDGE_LABEL: Record<EdgeKind, string> = {
  confused: 'Dễ nhầm', family: 'Cùng họ từ', contains: 'Nằm trong cụm', synonym: 'Gần nghĩa', source: 'Cùng bài đọc', topic: 'Cùng chủ đề',
};

export interface GraphEdge {
  a: string;
  b: string;
  kind: EdgeKind;
  /** Lực kéo hai từ lại gần nhau khi vẽ, 0..1. */
  weight: number;
}

const SUFFIX =
  /(ization|isation|ational|fulness|ousness|iveness|ability|ibility|ement|ments|ation|ition|ingly|edly|ness|ment|able|ible|less|ship|hood|ance|ence|ancy|ency|ious|eous|ical|ally|tion|sion|ism|ist|ity|ive|ize|ise|ify|ful|ous|ant|ent|ate|ial|ing|er|or|al|ic|ly|ed|y|e|s)$/;

/** Gốc chữ thô để gom "analyze, analysis, analytical" về một họ. Cần ít nhất 4 chữ cái chung. */
export function familyStem(term: string): string {
  let s = term.toLowerCase();
  for (let i = 0; i < 3; i++) {
    const next = s.replace(SUFFIX, '');
    if (next.length < 4 || next === s) break;
    s = next;
  }
  return s.length > 5 ? s.replace(/([^aeiou])\1$/, '$1') : s;
}

/** Nối vòng thay vì nối mọi cặp: nhóm 30 từ chỉ thêm 30 cạnh chứ không phải 435. */
function ring(ids: readonly string[], kind: EdgeKind, weight: number, out: GraphEdge[]): void {
  if (ids.length < 2) return;
  for (let i = 0; i < ids.length - (ids.length === 2 ? 1 : 0); i++) out.push({ a: ids[i]!, b: ids[(i + 1) % ids.length]!, kind, weight });
}

function groupBy(items: readonly { key: string; id: string }[]): string[][] {
  const groups = new Map<string, Set<string>>();
  for (const { key, id } of items) if (key) groups.set(key, (groups.get(key) ?? new Set()).add(id));
  return [...groups.values()].map((s) => [...s]);
}

export function buildGraph(words: readonly Word[], contexts: readonly WordContext[], reviews: readonly Pick<Review, 'wordId' | 'confusedWith'>[]): GraphEdge[] {
  const items = words.filter((w) => w.kind !== 'sentence');
  const ids = new Set(items.map((w) => w.id));
  const byTerm = new Map(items.map((w) => [w.term.toLowerCase(), w.id]));
  const edges: GraphEdge[] = [];

  for (const p of confusedPairs(items, reviews)) edges.push({ a: p.a, b: p.b, kind: 'confused', weight: p.mistakes ? 0.9 : 0.5 });
  for (const group of groupBy(items.filter((w) => w.kind === 'word' && w.term.length > 4).map((w) => ({ key: familyStem(w.term), id: w.id })))) ring(group, 'family', 1, edges);
  for (const phrase of items.filter((w) => w.kind === 'phrase')) {
    for (const part of phrase.term.toLowerCase().split(' ')) {
      const id = byTerm.get(part);
      if (id && id !== phrase.id) edges.push({ a: phrase.id, b: id, kind: 'contains', weight: 0.9 });
    }
  }
  for (const w of items) {
    for (const s of w.synonyms) {
      const id = byTerm.get(s.toLowerCase());
      if (id && id !== w.id) edges.push({ a: w.id, b: id, kind: 'synonym', weight: 0.8 });
    }
  }
  for (const group of groupBy(contexts.filter((c) => c.url && ids.has(c.wordId)).map((c) => ({ key: c.url, id: c.wordId })))) ring(group, 'source', 0.4, edges);
  for (const group of groupBy(items.filter((w) => w.topic && w.topic !== 'general').map((w) => ({ key: w.topic, id: w.id })))) ring(group, 'topic', 0.15, edges);

  // Mỗi cặp chỉ giữ quan hệ mạnh nhất để hình không rối.
  const best = new Map<string, GraphEdge>();
  for (const e of edges) {
    const key = e.a < e.b ? `${e.a}\n${e.b}` : `${e.b}\n${e.a}`;
    const old = best.get(key);
    if (!old || e.weight > old.weight) best.set(key, e);
  }
  return [...best.values()];
}
