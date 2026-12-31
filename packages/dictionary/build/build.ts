/**
 * Dựng từ điển Anh–Việt offline từ dữ liệu mở.
 *   npm run build:dictionary
 * Kết quả nằm trong packages/dictionary/data và được commit sẵn, nên người dùng repo không cần chạy lại.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lemmaCandidates, lemmatize } from '../../core/src/text/lemma.ts';
import { CEFR_LEVELS, type CefrLevel } from '../../core/src/types.ts';
import { type PackedEntry, type Shard, shardOf } from '../src/format.ts';
import { arpabetToIpa } from './cmudict.ts';
import { DictionaryDraft, parseSupplement, type RawEntry } from './parse.ts';
import { orderSenses } from './sense-order.ts';
import { englishRows, readText, sentencePairs } from './sources.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '..', 'data');
const LEMMA_COUNT = 20_000;
const MAX_SENSES = 10;
const MAX_EXAMPLES = 3;
const MAX_PHRASES = 90;
const STOP = new Set("a an the of in on at to for with from by up down out off over away be is and or as it one's somebody someone something sb sth do have get make go take".split(' '));

console.time('đọc Wiktionary');
const draft = new DictionaryDraft();
for await (const row of englishRows()) draft.add(row);
draft.dropCopiedForms();
draft.resolveReferences();
const curated = parseSupplement(['supplement.txt', 'phrases.txt'].map((file) => readFileSync(join(HERE, file), 'utf8')).join('\n'));
for (const [term, senses] of curated) draft.ensure(term, senses);
console.timeEnd('đọc Wiktionary');

const cefr = new Map<string, CefrLevel>();
for (const csv of [await readText('cefrj'), await readText('octanove')]) {
  for (const line of csv.split('\n').slice(1)) {
    const [head = '', , level = ''] = line.split(',');
    if (!CEFR_LEVELS.includes(level as CefrLevel)) continue;
    for (const word of head.toLowerCase().split('/')) {
      const old = cefr.get(word);
      if (!old || CEFR_LEVELS.indexOf(level as CefrLevel) < CEFR_LEVELS.indexOf(old)) cefr.set(word, level as CefrLevel);
    }
  }
}

const lexicon = { has: (w: string) => draft.words.has(w), isHeadword: (w: string) => cefr.has(w) && draft.words.has(w) };
const lemmaCache = new Map<string, string>();
const lemmaOf = (w: string) => {
  let l = lemmaCache.get(w);
  if (l === undefined) lemmaCache.set(w, (l = lemmatize(w, lexicon)));
  return l;
};

/** Mảnh vụn của "don't", "we'll" trong bảng tần suất, không phải từ. */
const FRAGMENTS = new Set('don isn didn doesn wasn wouldn couldn shouldn hasn haven hadn aren weren ain mustn needn ll ve re'.split(' '));
const frequency = new Map<string, number>();
for (const line of (await readText('frequency')).split('\n')) {
  const [word = '', count] = line.trim().split(' ');
  if (!/^[a-z]+$/.test(word) || FRAGMENTS.has(word) || (word.length === 1 && word !== 'a' && word !== 'i')) continue;
  const lemma = lemmaOf(word);
  const entry = draft.words.get(lemma);
  if (!entry || (entry.senses.every((s) => s.pos === 'name' || s.pos === 'abbrev') && !cefr.has(lemma))) continue;
  frequency.set(lemma, (frequency.get(lemma) ?? 0) + Number(count));
}
const ranked = [...frequency].sort((a, b) => b[1] - a[1]).slice(0, LEMMA_COUNT).map(([w]) => w);
const rank = new Map(ranked.map((w, i) => [w, i + 1]));
const levelFromRank = (r: number): CefrLevel => CEFR_LEVELS[[1000, 2200, 4200, 7500, 12000].findIndex((max) => r <= max)] ?? 'C2';

console.time('xếp nghĩa theo mức hay gặp');
// Lấy mẫu 1/5 WikiMatrix (khoảng 200.000 cặp câu): đủ để thứ tự ổn định mà chỉ mất chừng nửa phút.
const evidence = orderSenses(
  draft.words,
  [
    { pairs: await sentencePairs('tatoeba'), every: 1 },
    { pairs: await sentencePairs('wikimatrix'), every: 5 },
  ],
  lemmaOf,
);
console.timeEnd('xếp nghĩa theo mức hay gặp');
// Nghĩa biên tập tay luôn đứng trước, sau khi máy đã xếp xong phần còn lại.
for (const [term, senses] of curated) draft.promote(term, senses);
if (process.argv.includes('--report')) {
  // Danh sách rà tay: từ người học hay gặp mà nghĩa đứng đầu thiếu bằng chứng từ câu thật, hoặc dài dòng khó đọc.
  const weak = ranked.filter((w, i) => {
    const first = draft.words.get(w)!.senses[0]!.gloss;
    return !curated.has(w) && (i < 6000 || cefr.has(w)) && ((evidence.get(w) ?? 0) < 0.16 || first.length > 60);
  });
  writeFileSync(join(OUT, '..', '.cache', 'weak.txt'), weak.map((w) => [w, (evidence.get(w) ?? 0).toFixed(2), rank.get(w), cefr.get(w) ?? '', ...draft.words.get(w)!.senses.slice(0, 2).map((s) => s.gloss)].join('|')).join('\n'));
}

const ipa = new Map<string, string>();
for (const line of (await readText('cmudict')).split('\n')) {
  const [word = '', ...phones] = line.replace(/\s*#.*$/, '').split(' ');
  if (/^[a-z'-]+$/.test(word) && phones.length) ipa.set(word, arpabetToIpa(phones.join(' ')));
}

/** Cụm được gắn vào từng từ mang nghĩa bên trong nó, để tra "ice" cũng gợi ra "break the ice". */
const phrasesByWord = new Map<string, string[]>();
for (const phrase of draft.phrases.keys()) {
  for (const part of new Set(phrase.split(/[ -]/))) {
    const base = draft.words.has(part) ? part : (lemmaCandidates(part).find((c) => draft.words.has(c)) ?? part);
    if (STOP.has(base) && !phrase.startsWith(`${part} `)) continue;
    const list = phrasesByWord.get(base) ?? [];
    list.push(phrase);
    phrasesByWord.set(base, list);
  }
}

function pack(term: string, entry: RawEntry): PackedEntry {
  const senses = entry.senses.slice(0, MAX_SENSES);
  let examples = 0;
  const packed: PackedEntry = {
    s: senses.map((s) => (s.example && examples++ < MAX_EXAMPLES ? [s.pos, s.gloss, ...s.example] : [s.pos, s.gloss])),
  };
  const sound = ipa.get(term) ?? (entry.ipa ? `/${entry.ipa.replace(/^\/|\/$/g, '')}/` : '');
  if (sound) packed.i = sound;
  const r = rank.get(term);
  if (r) packed.r = r;
  const listed = cefr.get(term);
  if (listed) packed.c = listed;
  else if (r && senses[0]!.pos !== 'name') (packed.c = levelFromRank(r)), (packed.e = 1);
  const phrases = phrasesByWord.get(term);
  // Cụm biên tập tay là cụm thông dụng, luôn được giữ; phần còn lại lấy cụm ngắn trước.
  if (phrases) packed.p = phrases.sort((a, b) => Number(curated.has(b)) - Number(curated.has(a)) || a.length - b.length).slice(0, MAX_PHRASES);
  return packed;
}

const shards = new Map<string, Shard>();
const put = (term: string, entry: RawEntry) => {
  const key = shardOf(term);
  if (!shards.has(key)) shards.set(key, {});
  shards.get(key)![term] = pack(term, entry);
};
for (const [term, entry] of draft.words) put(term, entry);
for (const [term, entry] of draft.phrases) put(term, entry);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
let bytes = 0;
for (const [key, shard] of shards) {
  const json = JSON.stringify(shard);
  bytes += json.length;
  writeFileSync(join(OUT, `${key}.json`), json);
}
/** Mỗi dòng: từ gốc + cấp độ; chữ số 1–6 là cấp có trong danh sách chuẩn, chữ a–f là ước lượng. */
writeFileSync(
  join(OUT, 'lemmas.txt'),
  ranked.map((w, i) => `${w} ${cefr.has(w) ? CEFR_LEVELS.indexOf(cefr.get(w)!) + 1 : 'abcdef'[CEFR_LEVELS.indexOf(levelFromRank(i + 1))]}`).join('\n'),
);
console.log(`${draft.words.size} từ, ${draft.phrases.size} cụm, ${shards.size} file, ${(bytes / 1e6).toFixed(1)} MB`);
