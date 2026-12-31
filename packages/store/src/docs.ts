import type { ReadingDoc } from '@lexiflow/core';
import type { MucDatabase } from './db.ts';

export type NewDoc = Pick<ReadingDoc, 'title' | 'text' | 'kind'> & Partial<Pick<ReadingDoc, 'source' | 'targetWords'>>;

/** Thêm một bài đọc và trả về mã của nó. Bài lấy từ cùng một trang web thì thay bài cũ, giữ chỗ đang đọc dở. */
export async function addDoc(db: MucDatabase, input: NewDoc): Promise<string> {
  const now = Date.now();
  const { title, text } = splitTitle(input.title.trim(), input.text.trim());
  const old = input.kind === 'page' && input.source ? await db.docs.filter((d) => d.kind === 'page' && d.source === input.source).first() : undefined;
  if (old) {
    await db.docs.update(old.id, { title, text, openedAt: now });
    return old.id;
  }
  const doc: ReadingDoc = { id: crypto.randomUUID(), source: '', targetWords: [], progress: 0, createdAt: now, openedAt: now, ...input, title, text };
  await db.docs.add(doc);
  return doc.id;
}

/** Bài không kèm tiêu đề thì lấy dòng đầu. Dòng đầu đúng là tiêu đề thì bỏ khỏi bài, để người đọc không gặp nó hai lần. */
function splitTitle(given: string, text: string): { title: string; text: string } {
  const [first = '', ...rest] = text.split('\n');
  const line = first.trim();
  const title = given || (line.length <= 70 ? line : `${line.slice(0, 67).replace(/\s+\S*$/, '')}…`);
  const body = rest.join('\n').trim();
  return { title, text: line === title && body && !/[.,;:]$/.test(line) ? body : text };
}
