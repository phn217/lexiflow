import { type PartOfSpeech, POS_LABEL, type Word, type WordContext } from '../types.ts';

/** Dấu = + - @ ở đầu ô có thể bị Excel chạy như công thức, nên chèn dấu nháy phía trước. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export const CSV_HEADER = ['term', 'meaning', 'pos', 'ipa', 'cefr', 'topic', 'tags', 'note', 'sentence', 'translation', 'title', 'url', 'created_at'] as const;

export function toCsv(words: readonly Word[], contexts: ReadonlyMap<string, readonly WordContext[]>): string {
  const rows = words.flatMap((w) => {
    const list = contexts.get(w.id) ?? [];
    return (list.length ? list : [null]).map((c) =>
      [w.term, w.meaning, w.pos, w.ipa, w.cefr, w.topic, w.tags.join('; '), w.note, c?.sentence ?? '', c?.translation ?? '', c?.title ?? '', c?.url ?? '', new Date(w.createdAt).toISOString()].map(csvCell).join(','),
    );
  });
  // BOM để Excel đọc đúng tiếng Việt.
  return `\uFEFF${[CSV_HEADER.join(','), ...rows].join('\r\n')}`;
}

const html = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Tệp TSV nhập thẳng vào Anki: mặt trước, mặt sau, thẻ. */
export function toAnki(words: readonly Word[], contexts: ReadonlyMap<string, readonly WordContext[]>): string {
  const cell = (s: string) => s.replace(/[\t\r\n]+/g, ' ');
  const lines = words.map((w) => {
    const c = contexts.get(w.id)?.[0];
    const front = `<b>${html(w.term)}</b>${w.ipa ? ` ${html(w.ipa)}` : ''}${c ? `<br><i>${html(c.sentence)}</i>` : ''}`;
    const back = `${html(w.meaning)}${c?.translation ? `<br>${html(c.translation)}` : ''}${w.note ? `<br>${html(w.note)}` : ''}`;
    const tags = ['muc', w.topic, ...w.tags].filter(Boolean).map((t) => t.replace(/\s+/g, '_')).join(' ');
    return [front, back, tags].map(cell).join('\t');
  });
  return ['#separator:tab', '#html:true', '#tags column:3', ...lines].join('\n');
}

export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '');
  const firstLine = source.slice(0, source.search(/\r?\n|$/));
  const separator = firstLine.includes('\t') ? '\t' : firstLine.split(';').length > firstLine.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]!;
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') (cell += '"'), i++;
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && !cell) quoted = true;
    else if (ch === separator) row.push(cell), (cell = '');
    else if (ch === '\n') row.push(cell.replace(/\r$/, '')), rows.push(row), (row = []), (cell = '');
    else cell += ch;
  }
  if (cell || row.length) row.push(cell.replace(/\r$/, '')), rows.push(row);
  return rows.filter((r) => r.some((c) => c.trim()));
}

export interface ImportedWord {
  term: string;
  meaning: string;
  pos: PartOfSpeech | '';
  note: string;
  tags: string[];
  topic: string;
  sentence: string;
  translation: string;
  title: string;
  url: string;
}

const ALIASES: Record<string, keyof ImportedWord> = {
  term: 'term', word: 'term', front: 'term', 'từ': 'term', tu: 'term', english: 'term',
  meaning: 'meaning', back: 'meaning', 'nghĩa': 'meaning', nghia: 'meaning', vietnamese: 'meaning', definition: 'meaning',
  pos: 'pos', 'từ loại': 'pos', 'part of speech': 'pos',
  note: 'note', 'ghi chú': 'note', tags: 'tags', topic: 'topic', sentence: 'sentence', context: 'sentence', example: 'sentence', 'câu': 'sentence',
  translation: 'translation', title: 'title', url: 'url', source: 'url',
};

const POS_BY_NAME = new Map<string, PartOfSpeech>([
  ...Object.entries(POS_LABEL).flatMap(([pos, label]) => [[pos, pos], [label, pos]] as [string, PartOfSpeech][]),
  ['n', 'noun'], ['v', 'verb'], ['a', 'adj'], ['adjective', 'adj'], ['adverb', 'adv'],
]);

/** Đọc CSV/TSV; không có dòng tiêu đề thì hiểu cột 1 là từ, cột 2 là nghĩa, cột 3 là câu. */
export function readWordList(text: string): ImportedWord[] {
  const rows = parseCsv(text).filter((r) => !r[0]!.startsWith('#'));
  if (!rows.length) return [];
  const header = rows[0]!.map((h) => ALIASES[h.trim().toLowerCase()]);
  const hasHeader = header.includes('term');
  const columns = hasHeader ? header : (['term', 'meaning', 'sentence'] as const);
  const strip = (s: string) => s.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/^'(?=[=+\-@])/, '').trim();
  return (hasHeader ? rows.slice(1) : rows).flatMap((r) => {
    const out: ImportedWord = { term: '', meaning: '', pos: '', note: '', tags: [], topic: '', sentence: '', translation: '', title: '', url: '' };
    columns.forEach((key, i) => {
      const value = strip(r[i] ?? '');
      if (key === 'tags') out.tags = value.split(/[;,]/).map((t) => t.trim()).filter(Boolean);
      else if (key === 'pos') out.pos = POS_BY_NAME.get(value.toLowerCase().replace(/\.$/, '')) ?? '';
      else if (key) out[key] = value;
    });
    return out.term && /[a-z]/i.test(out.term) ? [out] : [];
  });
}
