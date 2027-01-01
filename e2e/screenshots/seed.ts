import 'fake-indexeddb/auto';
import { existsSync, readFileSync } from 'node:fs';
import type { Grade, Review } from '@lexiflow/core';
import { Dictionary } from '@lexiflow/dictionary';
import { type Backup, exportBackup, Library, MucDatabase } from '@lexiflow/store';
import { SAMPLES } from './sample-data.ts';

const DAY = 86_400_000;
const data = (name: string) => new URL(`../../packages/dictionary/data/${name}`, import.meta.url);
const dictionary = new Dictionary({
  shard: async (key) => (existsSync(data(`${key}.json`)) ? JSON.parse(readFileSync(data(`${key}.json`), 'utf8')) : {}),
  lemmas: async () => readFileSync(data('lemmas.txt'), 'utf8'),
});

/**
 * Một kho từ trông như đã học gần ba tháng, ở dạng tệp sao lưu để khôi phục vào bản web hay tiện ích đều được.
 * Mọi mốc đều cách lúc này tròn ngày: FSRS đếm theo ngày lịch, để lẻ giờ thì sáng chụp ra số này, tối chụp ra số khác.
 */
export async function sampleBackup(now = Date.now()): Promise<Backup> {
  const db = new MucDatabase();
  const library = new Library(db);
  let state = 9486;
  const random = () => ((state = (state * 16807) % 2147483647) - 1) / 2147483646;
  const reviews: Review[] = [];
  for (const [i, sample] of SAMPLES.entries()) {
    const surface = sample.surface || sample.term;
    const age = Math.round(((SAMPLES.length - i) / SAMPLES.length) ** 1.15 * 78 + random());
    const createdAt = now - age * DAY;
    const { matches } = await dictionary.lookup({ text: surface, sentence: sample.sentence, offset: sample.sentence.toLowerCase().indexOf(surface.toLowerCase()) });
    const match = matches.find((m) => m.entry.term === sample.term) ?? matches[0];
    const { word } = await library.save({
      term: sample.term, surface, sentence: sample.sentence, translation: sample.translation, title: sample.title,
      url: `https://${sample.site}/${sample.title.toLowerCase().replace(/\W+/g, '-')}`,
      meaning: sample.meaning ?? match?.senses[0]?.gloss ?? '', pos: match?.senses[0]?.pos ?? '',
      ipa: match?.entry.ipa ?? '', cefr: match?.entry.cefr ?? '', cefrEstimated: match?.entry.cefrEstimated ?? false,
    });
    await db.words.update(word.id, { createdAt });
    await db.contexts.where('wordId').equals(word.id).modify({ createdAt });
    // Vài từ cuối để nguyên là từ mới lưu, chưa ôn lần nào.
    if (i > SAMPLES.length - 7) continue;
    const last = Math.floor(random() * 9);
    let gap = 1;
    for (let ago = age; ago > last; ago -= Math.round(gap)) {
      const at = now - ago * DAY;
      const grade: Grade = random() < 0.17 ? 1 : random() < 0.2 ? 2 : 3;
      reviews.push({ id: crypto.randomUUID(), wordId: word.id, grade, mode: 'flashcard', at, confusedWith: grade === 1 && sample.term === 'adapt' ? 'en:adopt' : '', updatedAt: at, deleted: 0, dirty: 1 });
      if (random() < 0.12) break;
      gap = grade === 1 ? 1 : gap * (1.9 + random());
    }
  }
  await db.reviews.bulkAdd(reviews);
  return exportBackup(db);
}
