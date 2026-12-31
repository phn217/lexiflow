import { IRREGULAR, STANDALONE } from '../../core/src/text/irregular.ts';
import type { PartOfSpeech } from '../../core/src/types.ts';
import type { WiktionaryRow } from './sources.ts';

export interface RawSense {
  pos: PartOfSpeech;
  gloss: string;
  example?: [string, string];
}
export interface RawEntry {
  senses: RawSense[];
  ipa: string;
}

const POS: Record<string, PartOfSpeech> = {
  noun: 'noun', verb: 'verb', adj: 'adj', adv: 'adv', prep: 'prep', conj: 'conj', pron: 'pron', det: 'det', article: 'det',
  intj: 'intj', num: 'num', phrase: 'phrase', proverb: 'phrase', abbrev: 'abbrev', contraction: 'abbrev', name: 'name',
  prefix: 'affix', suffix: 'affix', particle: 'adv',
};
const FORM_OF = /^\(?(số nhiều|quá khứ|phân từ|động tính từ|động từ chia ở|lối trình bày|dạng (phân từ|quá khứ|trần thuật|số nhiều|\(cổ xưa\)|ngôi)|so sánh (hơn|nhất) của|được sử dụng khác với|xem\s)/i;
/** Dòng hỏng của nguồn: mẫu wiki chưa điền, và chữ sai bảng mã ở vài mục khẩu ngữ ("uây khyếm mẹ"). */
const BROKEN = /\{\{|(^|\s)(uây|nhuấy|nhuây|nhuôi|nuây|muấy|ghụi|giuồm|poào|õi 7)(\s|$)/i;
const SPELLING_OF = /^\(?(?:như|(?:cách|dạng) (?:viết|thay thế|chính tả)[^:]*?(?:của|:))\)?\s*:?\s*([a-z][a-z'-]*)$/i;
const VIETNAMESE_SYLLABLE = /^(ngh?|nh|ph|th|tr|ch|kh|gi|gh|qu|[bcdghklmnpqrstvx])?[aeiouy]{1,3}(ch|nh|ng|[cmnpt])?$/;

/** "kho ((nghĩa đen) & (nghĩa bóng))" → "kho (nghĩa đen và nghĩa bóng)": nguồn hay lồng ngoặc, đọc rất rối. */
function flattenParens(text: string): string {
  let depth = 0;
  let out = '';
  for (const c of text) {
    if (c === '(') {
      if (++depth === 1) out += c;
    } else if (c === ')') {
      if (depth === 0) continue;
      if (--depth === 0) out += c;
    } else out += c;
  }
  return depth > 0 ? `${out})` : out;
}

export function cleanGloss(text: string): string {
  if (BROKEN.test(text)) return '';
  const plain = text
    .replace(/\[\[.*?\]\]|\[[^\]]*\]?|https?:\S+|\{|\}/g, ' ')
    .replace(/^\s*\((nội|ngoại) động từ[^)]*\)|^\s*\((không )?đếm được[^)]*\)|\(cần kiểm chứng[^)]*\)/i, '')
    .replace(/:\s+[a-z]+( [a-z']+){2,}[\s.!?]*$/i, '')
    .replace(/Ân-ddộ/g, 'Ấn Độ')
    .replace(/\(cũng(?: là)?\s*\)/g, '')
    .replace(/\s&(?=\s)/g, ' và');
  const s = flattenParens(plain)
    .replace(/\s+/g, ' ')
    .replace(/\s*\.\.\.\s*\)/g, '...)')
    .replace(/\s+([,;.)])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\(\)/g, '')
    .replace(/^[\s.,;:]+|[\s.,;:]+$/g, '');
  return s.length < 2 ? '' : s[0]!.toLowerCase() === s[0] ? s : s[0]!.toLowerCase() + s.slice(1);
}

/** "To give (somebody) up" → "give up"; trả về '' nếu không phải cụm dùng được. */
export function cleanPhrase(text: string): string {
  const s = text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^to (?=[a-z])/, '')
    .replace(/[.,;:!?]+$/, '');
  const words = s.split(' ');
  return words.length >= 2 && words.length <= 7 && /^[a-z][a-z' -]*$/.test(s) ? s : '';
}

function splitRelated(raw: string): RawSense | null {
  const [head = '', ...rest] = raw.split('\n');
  const gloss = cleanGloss(head);
  if (!gloss || FORM_OF.test(gloss)) return null;
  const pair = /^\*#?:\s*(.+?)\s+—\s+(.+)$/.exec(rest.find((l) => l.startsWith('*')) ?? '');
  return { pos: 'phrase', gloss, ...(pair ? { example: [pair[1]!, pair[2]!] } : {}) };
}

export class DictionaryDraft {
  readonly words = new Map<string, RawEntry>();
  readonly phrases = new Map<string, RawEntry>();

  add(row: WiktionaryRow): void {
    const term = row.word.normalize('NFC').replace(/[’‘]/g, "'").toLowerCase();
    if (!/^[a-z][a-z' .-]*$/.test(term)) return;
    const pos = POS[row.pos];
    if (!pos) return;
    const senses: RawSense[] = [];
    for (const s of row.senses ?? []) {
      const gloss = cleanGloss((s.glosses ?? []).join(' '));
      if (!gloss || s.form_of || FORM_OF.test(gloss)) continue;
      const ex = s.examples?.find((e) => e.text && e.translation && e.text.length < 90);
      senses.push({ pos, gloss, ...(ex ? { example: [ex.text!.trim(), ex.translation!.trim()] } : {}) });
    }
    for (const r of row.related ?? []) {
      const phrase = cleanPhrase(r.word);
      if (!phrase) continue;
      const parsed = (r.senses ?? (r.sense ? [r.sense] : [])).map(splitRelated).filter((s) => s !== null);
      if (parsed.length) this.#merge(this.phrases, phrase, parsed, '');
    }
    if (!senses.length) return;
    const ipa = row.sounds?.find((s) => s.ipa && !s.ipa.startsWith('['))?.ipa ?? '';
    if (term.includes(' ')) {
      const phrase = cleanPhrase(term);
      if (phrase) this.#merge(this.phrases, phrase, senses, ipa);
    } else this.#merge(this.words, term, senses, ipa);
  }

  /** Bản nhập cũ chép nguyên nội dung "give" sang "gave"; bỏ các bản chép đó. */
  dropCopiedForms(): void {
    for (const [form, base] of IRREGULAR) if (!STANDALONE.has(form) && this.words.has(base)) this.words.delete(form);
  }

  /** "honor: (như) honour" → chép nghĩa của honour sang; chỉ dẫn thừa bên cạnh nghĩa thật thì bỏ. */
  resolveReferences(): void {
    const target = (gloss: string, self: string) => {
      const word = SPELLING_OF.exec(gloss)?.[1]?.toLowerCase() ?? (/^[a-z-]{5,}$/.test(gloss) && !VIETNAMESE_SYLLABLE.test(gloss) && gloss !== self && this.words.has(gloss) ? gloss : null);
      return word === self ? null : word;
    };
    for (const [term, entry] of this.words) {
      const own = entry.senses.filter((s) => !target(s.gloss, term));
      if (own.length === entry.senses.length) continue;
      const covered = new Set(own.map((s) => s.pos));
      for (const s of entry.senses) {
        const base = target(s.gloss, term);
        if (!base || covered.has(s.pos)) continue;
        const real = (this.words.get(base)?.senses ?? []).filter((t) => !target(t.gloss, base));
        const same = real.filter((t) => t.pos === s.pos);
        own.push(...(same.length ? same : own.length ? [] : real).filter((t) => !own.includes(t)));
      }
      if (own.length) entry.senses = own;
    }
  }

  /** Tạo mục còn thiếu để từ đó được tính vào bảng tần suất. */
  ensure(term: string, senses: RawSense[]): void {
    const map = term.includes(' ') ? this.phrases : this.words;
    if (!map.has(term)) map.set(term, { senses: [...senses], ipa: '' });
  }

  /**
   * Đưa nghĩa biên tập lên đầu và bỏ nghĩa cũ trùng lặp; ví dụ của nghĩa cũ được giữ lại nếu khớp.
   * Riêng cụm từ thì chỉ giữ nghĩa biên tập: phần cụm trong Wiktionary phần lớn là nghĩa đầu thế kỷ trước
   * ("make up": ghi giá hàng cao hơn) và hay lặp lại nhau.
   */
  promote(term: string, senses: readonly RawSense[]): void {
    const entry = (term.includes(' ') ? this.phrases : this.words).get(term)!;
    const words = (g: string) => new Set(g.toLowerCase().replace(/\([^)]*\)/g, '').split(/[,;]/).map((x) => x.trim()).filter(Boolean));
    const rest = [...entry.senses];
    const front = senses.map((s) => {
      const mine = words(s.gloss);
      const at = rest.findIndex((r) => r.pos === s.pos && [...words(r.gloss)].some((w) => mine.has(w)));
      const old = at >= 0 ? rest.splice(at, 1)[0]! : undefined;
      return old?.example ? { ...s, example: old.example } : s;
    });
    entry.senses = term.includes(' ') ? front : [...front, ...rest.filter((r) => !senses.some((s) => s.gloss === r.gloss))];
  }

  #merge(map: Map<string, RawEntry>, key: string, senses: RawSense[], ipa: string): void {
    const entry = map.get(key) ?? { senses: [], ipa: '' };
    const seen = new Set(entry.senses.map((s) => s.gloss));
    for (const s of senses) if (!seen.has(s.gloss)) (entry.senses.push(s), seen.add(s.gloss));
    entry.ipa ||= ipa;
    map.set(key, entry);
  }
}

const LETTER: Record<string, PartOfSpeech> = {
  n: 'noun', v: 'verb', a: 'adj', r: 'adv', p: 'prep', c: 'conj', o: 'pron', d: 'det', i: 'intj', h: 'phrase', b: 'abbrev',
  m: 'name',
};

export function parseSupplement(text: string): Map<string, RawSense[]> {
  const out = new Map<string, RawSense[]>();
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const at = line.indexOf('|');
    const terms = line.slice(0, at).split(',').map((t) => t.trim());
    const senses = line.slice(at + 1).split('||').map((part) => {
      const [, letter = '', gloss = ''] = /^\s*([a-z]):(.+)$/.exec(part) ?? [];
      const pos = LETTER[letter];
      if (!terms[0] || !pos) throw new Error(`supplement.txt sai cú pháp: ${line}`);
      return { pos, gloss: gloss.trim() };
    });
    for (const term of terms) {
      if (out.has(term)) throw new Error(`supplement.txt trùng mục: ${term}`);
      out.set(term, senses);
    }
  }
  return out;
}
