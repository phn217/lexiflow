export interface Token {
  text: string;
  start: number;
  end: number;
}

const WORD = /[A-Za-z]+(?:['’][A-Za-z]+)*(?:-[A-Za-z]+(?:['’][A-Za-z]+)*)*/g;

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const m of text.matchAll(WORD)) tokens.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  return tokens;
}

const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
const ABBREVIATION = /(?:^|[\s(])(?:Mr|Mrs|Ms|Dr|Prof|St|vs|etc|e\.g|i\.e|Fig|Eq|No|al|cf|approx|[A-Z])\.\s*$/;

export interface Span {
  start: number;
  end: number;
}

/** Tách câu, gộp lại các chỗ bị cắt nhầm sau "Dr.", "et al.", "Fig."… */
export function sentenceSpans(text: string): Span[] {
  const spans: Span[] = [];
  let open: Span | null = null;
  for (const { segment, index } of segmenter.segment(text)) {
    const end = index + segment.length;
    if (open) open.end = end;
    else open = { start: index, end };
    if (!ABBREVIATION.test(text.slice(open.start, open.end))) {
      spans.push(open);
      open = null;
    }
  }
  if (open) spans.push(open);
  return spans;
}

export function splitSentences(text: string): string[] {
  return sentenceSpans(text).map((s) => text.slice(s.start, s.end).trim()).filter(Boolean);
}

/** Số chú thích kiểu Wikipedia: [12], [a], [note 3], [citation needed]. */
const CITATION = /\[(?:\d{1,3}|[a-z]|note \d+|citation needed)\]/gi;
const tidy = (text: string) => text.replace(/\s+/g, ' ').replace(/ (?=[.,;:!?])/g, '');

/** Câu chứa vị trí `offset`, cắt gọn quanh từ nếu câu quá dài. */
export function sentenceAt(source: string, offset: number, maxLength = 400): { sentence: string; offset: number } {
  const text = source.replace(CITATION, (mark) => ' '.repeat(mark.length));
  const span = sentenceSpans(text).find((s) => offset >= s.start && offset < s.end) ?? { start: 0, end: text.length };
  let { start, end } = span;
  if (end - start > maxLength) {
    start = Math.max(start, offset - Math.floor(maxLength / 2));
    end = Math.min(end, start + maxLength);
    while (start > span.start && /\S/.test(text[start - 1]!)) start--;
    while (end < span.end && /\S/.test(text[end]!)) end++;
  }
  const raw = text.slice(start, end);
  const lead = raw.length - raw.trimStart().length;
  return { sentence: tidy(raw).trim(), offset: tidy(raw.slice(lead, offset - start)).length };
}
