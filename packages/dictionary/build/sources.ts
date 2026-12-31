import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createGunzip } from 'node:zlib';
import { unzipSync } from 'fflate';

const CACHE = join(dirname(fileURLToPath(import.meta.url)), '..', '.cache');

/** Mọi nguồn đều là dữ liệu mở; giấy phép ghi trong packages/dictionary/LICENSE-DATA.md. */
const SOURCES = {
  wiktionary: ['vi-extract.jsonl.gz', 'https://kaikki.org/dictionary/downloads/vi/vi-extract.jsonl.gz'],
  cefrj: ['cefrj.csv', 'https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/cefrj-vocabulary-profile-1.5.csv'],
  octanove: ['octanove.csv', 'https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/octanove-vocabulary-profile-c1c2-1.0.csv'],
  frequency: ['en_50k.txt', 'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/en/en_50k.txt'],
  cmudict: ['cmudict.dict', 'https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict'],
  wikimatrix: ['wm.zip', 'https://object.pouta.csc.fi/OPUS-WikiMatrix/v1/moses/en-vi.txt.zip'],
  tatoeba: ['tat.zip', 'https://object.pouta.csc.fi/OPUS-Tatoeba/v2023-04-12/moses/en-vi.txt.zip'],
} as const;

export type SourceName = keyof typeof SOURCES;

async function fetchSource(name: SourceName): Promise<string> {
  const [file, url] = SOURCES[name];
  const path = join(CACHE, file);
  if (!existsSync(path)) {
    console.log(`tải ${url}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Không tải được ${url}: HTTP ${res.status}`);
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  }
  return path;
}

export async function readText(name: SourceName): Promise<string> {
  return readFileSync(await fetchSource(name), 'utf8');
}

export interface WiktionaryRow {
  word: string;
  pos: string;
  senses?: { glosses?: string[]; tags?: string[]; form_of?: { word: string }[]; examples?: { text?: string; translation?: string }[] }[];
  related?: { word: string; sense?: string; senses?: string[] }[];
  sounds?: { ipa?: string; tags?: string[] }[];
}

export async function* englishRows(): AsyncGenerator<WiktionaryRow> {
  const path = await fetchSource('wiktionary');
  for await (const line of createInterface({ input: createReadStream(path).pipe(createGunzip()) })) {
    if (line.includes('"lang_code": "en"') || line.includes('"lang_code":"en"')) yield JSON.parse(line) as WiktionaryRow;
  }
}

/** Các cặp câu Anh–Việt song song, chỉ dùng để đếm xem nghĩa nào hay gặp nhất. */
export async function sentencePairs(name: 'wikimatrix' | 'tatoeba'): Promise<[string[], string[]]> {
  const files = unzipSync(readFileSync(await fetchSource(name)), { filter: (f) => /\.(en|vi)$/.test(f.name) });
  const read = (ext: string) => {
    const key = Object.keys(files).find((f) => f.endsWith(ext))!;
    return new TextDecoder().decode(files[key]).split('\n');
  };
  return [read('.en'), read('.vi')];
}
