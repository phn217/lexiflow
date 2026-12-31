import type { RawEntry, RawSense } from './parse.ts';

const CLASSIFIER = /^(sự|việc|tính|cái|con|người|nhà|cuộc|cách|lòng|nỗi|chỗ|bị|được|làm cho|làm)\s+/;

/**
 * Tách "sự nghiên cứu; bài nghiên cứu" thành các cụm có thể tìm thấy trong câu dịch, kèm độ tin.
 * Một âm tiết lẻ dễ khớp nhầm ("sáng" nằm trong "ánh sáng"), nghĩa có ghi chú chuyên ngành thì hẹp hơn.
 */
function partsOf(sense: RawSense): Map<string, number> {
  const parts = new Map<string, number>();
  const narrow = /\((từ|y|kỹ|quân|hàng|thể|tôn|pháp|sinh|thực|động|hoá|vật|ngành|trong|tiếng|thơ|thông|đánh|ngôn|điện)[^)]*\)/i.test(sense.gloss) ? 0.6 : 1;
  for (const raw of sense.gloss.toLowerCase().replace(/\([^)]*\)/g, ' ').split(/[,;.:]/)) {
    const p = raw.replace(/[^\p{L}]+/gu, ' ').trim();
    for (const [v, trust] of [[p, 1], [p.replace(CLASSIFIER, ''), 0.8]] as const) {
      const n = v.split(' ').length;
      if (v && n <= 4) parts.set(v, Math.max(parts.get(v) ?? 0, narrow * trust * (n === 1 ? 0.5 : 1)));
    }
  }
  return parts;
}

/**
 * Xếp lại nghĩa theo mức hay gặp: trong các câu tiếng Anh có từ này,
 * nghĩa nào xuất hiện ở câu dịch tiếng Việt nhiều hơn hẳn mức tình cờ thì đứng trước.
 * Trả về độ chắc của nghĩa đứng đầu, để biết từ nào cần biên tập tay.
 */
export function orderSenses(
  entries: Map<string, RawEntry>,
  corpora: { pairs: [string[], string[]]; every: number }[],
  lemmaOf: (w: string) => string,
): Map<string, number> {
  const partIds = new Map<string, number>();
  const wordParts = new Map<string, Map<number, number>>();
  for (const [word, entry] of entries) {
    if (entry.senses.length < 2) continue;
    const counts = new Map<number, number>();
    for (const s of entry.senses) for (const p of partsOf(s).keys()) {
      if (!partIds.has(p)) partIds.set(p, partIds.size);
      counts.set(partIds.get(p)!, 0);
    }
    wordParts.set(word, counts);
  }
  const partTotal = new Uint32Array(partIds.size);
  const wordTotal = new Map<string, number>();
  let sentences = 0;
  for (const { pairs: [en, vi], every } of corpora) {
    for (let i = 0; i < en.length; i += every) {
      const source = en[i]!;
      if (source.length > 220 || !vi[i]) continue;
      sentences++;
      const syllables = vi[i]!.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
      const found = new Set<number>();
      for (let a = 0; a < syllables.length; a++) {
        let gram = '';
        for (let n = 0; n < 4 && a + n < syllables.length; n++) {
          gram = n ? `${gram} ${syllables[a + n]}` : syllables[a]!;
          const id = partIds.get(gram);
          if (id !== undefined) found.add(id);
        }
      }
      for (const id of found) partTotal[id]!++;
      const words = new Set((source.toLowerCase().match(/[a-z]+/g) ?? []).map(lemmaOf));
      for (const w of words) {
        const counts = wordParts.get(w);
        if (!counts) continue;
        const seen = wordTotal.get(w) ?? 0;
        if (seen >= 3000) continue;
        wordTotal.set(w, seen + 1);
        for (const id of found) if (counts.has(id)) counts.set(id, counts.get(id)! + 1);
      }
    }
  }
  const evidence = new Map<string, number>();
  for (const [word, counts] of wordParts) {
    const total = wordTotal.get(word) ?? 0;
    if (total < 15) continue;
    const entry = entries.get(word)!;
    const score = (s: RawSense) => {
      let best = 0;
      for (const [p, trust] of partsOf(s)) {
        const id = partIds.get(p)!;
        const together = counts.get(id)!;
        if (together >= 4) best = Math.max(best, (together / total - partTotal[id]! / sentences) * trust);
      }
      return best >= 0.02 ? best : 0;
    };
    const scored = entry.senses.map((s, i) => ({ s, i, v: score(s) })).sort((a, b) => b.v - a.v || a.i - b.i);
    entry.senses = scored.map((x) => x.s);
    evidence.set(word, scored[0]!.v);
  }
  return evidence;
}
