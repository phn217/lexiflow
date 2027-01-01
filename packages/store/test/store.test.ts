import 'fake-indexeddb/auto';
import { dayKey, readWordList, recall } from '@lexiflow/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addDoc, claimPairing, cleanUrl, completeWord, createAccount, deleteAccount, disconnect, exportBackup, getConnection, getDevice, getPreferences, importBackup, importWords, isBackup, Library,
  MucDatabase, normalizeServerUrl, setDevice, setPreferences, syncNow,
} from '../src/index.ts';
import { translateWithMyMemory } from '../src/my-memory.ts';
import { FakeServer } from './fake-server.ts';

const DAY = 86_400_000;
let count = 0;
let now = Date.UTC(2026, 11, 1, 3);
const device = () => new Library(new MucDatabase(`test-${++count}`), () => now);

const sentence = 'She gave up smoking last year.';
const giveUp = { term: 'give up', meaning: 'từ bỏ', pos: 'phrase' as const, surface: 'gave up', sentence, title: 'Health', url: 'https://example.com/a?utm_source=x&id=7#top' };

beforeEach(() => {
  now = Date.UTC(2026, 11, 1, 3);
});
afterEach(() => vi.unstubAllGlobals());

describe('kho từ', () => {
  it('lưu từ kèm câu, tên trang, địa chỉ đã làm sạch và thời điểm', async () => {
    const lib = device();
    const { word, created, addedContext } = await lib.save(giveUp);
    expect({ created, addedContext }).toEqual({ created: true, addedContext: true });
    expect(word).toMatchObject({ id: 'en:give up', kind: 'phrase', meaning: 'từ bỏ', createdAt: now, dirty: 1 });
    expect(await lib.contextsOf(word.id)).toMatchObject([{ surface: 'gave up', sentence, title: 'Health', url: 'https://example.com/a?id=7', createdAt: now }]);
  });

  it('gặp lại từ cũ ở câu khác thì thêm câu chứ không tạo bản trùng', async () => {
    const lib = device();
    await lib.save(giveUp);
    now += 1000;
    const again = await lib.save({ ...giveUp, term: ' Give up ', meaning: 'đầu hàng', sentence: 'Never give up on your dreams.' });
    expect(again).toMatchObject({ created: false, addedContext: true });
    expect(again.word.meaning).toBe('từ bỏ');
    const same = await lib.save(giveUp);
    expect(same).toMatchObject({ created: false, addedContext: false });
    expect(await lib.allWords()).toHaveLength(1);
    expect((await lib.contextsOf('en:give up')).map((c) => c.meaning)).toEqual(['đầu hàng', 'từ bỏ']);
  });

  it('xoá rồi hoàn tác thì từ và câu cùng quay lại, trừ câu đã tự xoá từ trước', async () => {
    const lib = device();
    await lib.save(giveUp);
    await lib.save({ ...giveUp, sentence: 'Never give up on your dreams.' });
    const [first] = await lib.contextsOf('en:give up');
    await lib.removeContext(first!.id);
    now += 60_000;
    await lib.remove(['en:give up']);
    expect(await lib.getWord('en:give up')).toBeNull();
    expect(await lib.contextsOf('en:give up')).toEqual([]);
    await lib.restore(['en:give up']);
    expect(await lib.getWord('en:give up')).not.toBeNull();
    expect(await lib.contextsOf('en:give up')).toHaveLength(1);
  });

  it('xoá nhầm một câu thì lấy lại được, và máy khác cũng nhận được bản lấy lại', async () => {
    const lib = device();
    await lib.save(giveUp);
    const [context] = await lib.contextsOf('en:give up');
    await lib.removeContext(context!.id);
    expect(await lib.contextsOf('en:give up')).toEqual([]);
    await lib.restoreContext(context!.id);
    const [back] = await lib.contextsOf('en:give up');
    expect(back).toMatchObject({ sentence, deleted: 0, dirty: 1 });
    expect(back!.updatedAt).toBeGreaterThan(context!.updatedAt);
  });

  it('hoàn tác một lần ôn thì lịch quay lại đúng như trước', async () => {
    const lib = device();
    await lib.save(giveUp);
    await lib.review('en:give up', 3, 'flashcard');
    now += 3 * DAY;
    const before = await lib.db.cards.get('en:give up');
    const { review } = await lib.review('en:give up', 1, 'flashcard');
    expect((await lib.db.cards.get('en:give up'))!.reps).toBe(2);
    await lib.undoReview(review.id);
    expect(await lib.db.cards.get('en:give up')).toEqual(before);
    expect(recall(before!, now)).toBeGreaterThan(0);
  });

  it('cộng dồn số lần gặp lại trong ngày', async () => {
    const lib = device();
    await lib.recordEncounters({ 'en:give up': 2 });
    await lib.recordEncounters({ 'en:give up': 3 });
    expect(await lib.db.encounters.toArray()).toMatchObject([{ wordId: 'en:give up', day: dayKey(now), count: 5 }]);
  });
});

describe('thiết lập', () => {
  it('giữ giá trị mặc định cho phần chưa đổi', async () => {
    const { db } = device();
    await setPreferences(db, { dailyNew: 5 });
    await setPreferences(db, { vocabularySize: 4200 });
    expect(await getPreferences(db)).toMatchObject({ dailyNew: 5, vocabularySize: 4200, level: 'B1' });
    await setDevice(db, { theme: 'dark' });
    expect(await getDevice(db)).toMatchObject({ theme: 'dark', selection: 'button', onlineTranslate: false });
  });
});

describe('bài đọc', () => {
  const add = async (title: string, text: string) => {
    const db = new MucDatabase(`test-${++count}`);
    const doc = (await db.docs.get(await addDoc(db, { title, text, kind: 'text' })))!;
    return [doc.title, doc.text];
  };

  it('dòng đầu là tiêu đề thì không lặp lại trong bài', async () => {
    expect(await add('', 'The quiet reef\n\nFish are back.')).toEqual(['The quiet reef', 'Fish are back.']);
    expect(await add('The quiet reef', 'The quiet reef\n\nFish are back.')).toEqual(['The quiet reef', 'Fish are back.']);
  });

  it('không làm mất chữ khi dòng đầu là một câu, là cả bài, hoặc dài quá tiêu đề', async () => {
    expect(await add('', 'Fish are back.\nThe reef is loud.')).toEqual(['Fish are back.', 'Fish are back.\nThe reef is loud.']);
    expect(await add('', 'The quiet reef')).toEqual(['The quiet reef', 'The quiet reef']);
    const long = `${'word '.repeat(20)}end\nMore.`;
    expect((await add('', long))[1]).toBe(long);
  });
});

describe('địa chỉ', () => {
  it('bỏ mã theo dõi, mã phiên và tài khoản trong địa chỉ trang', () => {
    expect(cleanUrl('https://user:pw@news.com/story?session=abc&page=2#x')).toBe('https://news.com/story?page=2');
    expect(cleanUrl('https://www.youtube.com/watch?v=abc&si=track')).toBe('https://www.youtube.com/watch?v=abc');
    expect(cleanUrl('chrome-extension://abc/index.html')).toBe('');
    expect(cleanUrl('không phải url')).toBe('');
  });
  it('chỉ nhận server https, trừ máy của chính mình', () => {
    expect(normalizeServerUrl('muc.example.dev/abc')).toBe('https://muc.example.dev');
    expect(normalizeServerUrl('http://localhost:8787/')).toBe('http://localhost:8787');
    expect(() => normalizeServerUrl('http://evil.example.com')).toThrow(/https/);
  });
});

describe('sao lưu và nhập', () => {
  it('xuất ở máy này, nhập ở máy khác thì giữ nguyên từ, câu và lịch ôn', async () => {
    const a = device();
    await a.save(giveUp);
    await a.review('en:give up', 3, 'flashcard');
    const file: unknown = JSON.parse(JSON.stringify(await exportBackup(a.db)));
    expect(isBackup(file)).toBe(true);
    const b = device();
    if (isBackup(file)) expect(await importBackup(b, file)).toEqual({ words: 1 });
    expect(await b.contextsOf('en:give up')).toHaveLength(1);
    expect(await b.db.cards.get('en:give up')).toEqual(await a.db.cards.get('en:give up'));
    expect(isBackup({ app: 'khác' })).toBe(false);
  });

  it('nhập CSV không đè lên từ đã có', async () => {
    const lib = device();
    await lib.save(giveUp);
    const result = await importWords(lib, readWordList('term,meaning,sentence\ngive up,bỏ cuộc,\ncoverage,độ phủ,Coverage matters.'));
    expect(result).toEqual({ created: 1, existing: 1 });
    expect((await lib.getWord('en:give up'))!.meaning).toBe('từ bỏ');
  });

  it('nhập cả danh sách là một lần ghi: hỏng giữa chừng thì không từ nào lọt vào kho', async () => {
    const lib = device();
    const rows = readWordList('drought,hạn hán\nthrive,phát triển mạnh\nharvest,thu hoạch');
    const put = lib.db.words.put.bind(lib.db.words);
    const broken = vi.spyOn(lib.db.words, 'put').mockImplementation((word) => (word.term === 'harvest' ? put({} as never) : put(word)));
    await expect(importWords(lib, rows)).rejects.toThrow();
    expect(await lib.db.words.count()).toBe(0);
    broken.mockRestore();
    expect(await importWords(lib, rows)).toEqual({ created: 3, existing: 0 });
  });

  it('danh sách chỉ có từ và nghĩa thì từ điển điền nốt phần còn lại, theo đúng nghĩa người dùng ghi', async () => {
    const entry = { term: 'desert', ipa: '/ˈdɛzɚt/', cefr: 'A2' as const, cefrEstimated: false, rank: 900, phrases: [], senses: [{ pos: 'noun' as const, gloss: 'sa mạc' }, { pos: 'verb' as const, gloss: 'bỏ rơi, rời bỏ' }] };
    const dictionary = { lookup: async ({ text }: { text: string }) => ({ query: text, matches: text === 'zzz' ? [] : [{ entry, surface: text, senses: entry.senses }] }) };
    const [known, blank, inflected, unknown] = readWordList('desert,bỏ rơi\nDesert\ndeserted,hoang vắng\nzzz,ngáy');
    expect(await completeWord(known!, dictionary)).toMatchObject({ meaning: 'bỏ rơi', pos: 'verb', ipa: '/ˈdɛzɚt/', cefr: 'A2' });
    expect(await completeWord(blank!, dictionary)).toMatchObject({ meaning: 'sa mạc', pos: 'noun' });
    const other = await completeWord(inflected!, dictionary);
    expect(other).toMatchObject({ term: 'deserted', meaning: 'hoang vắng' });
    expect(other.ipa).toBeUndefined();
    expect(await completeWord(unknown!, dictionary)).toMatchObject({ term: 'zzz', meaning: 'ngáy', pos: '' });
  });
});

describe('đồng bộ', () => {
  const connected = async () => {
    const server = new FakeServer();
    vi.stubGlobal('fetch', server.fetch);
    const a = device();
    const b = device();
    await a.save(giveUp);
    await createAccount(a.db, 'https://sync.test', 'A');
    await claimPairing(b.db, 'https://sync.test', 'CODE', 'B');
    return { server, a, b };
  };

  it('từ lưu ở máy A xuất hiện ở máy B, kèm câu và lịch ôn', async () => {
    const { a, b } = await connected();
    await a.review('en:give up', 3, 'flashcard');
    expect(await syncNow(a)).toMatchObject({ pushed: 3 });
    expect(await syncNow(b)).toMatchObject({ pulled: 3 });
    expect(await b.getWord('en:give up')).toMatchObject({ meaning: 'từ bỏ', dirty: 0 });
    expect(await b.contextsOf('en:give up')).toHaveLength(1);
    expect(await b.db.cards.get('en:give up')).toEqual(await a.db.cards.get('en:give up'));
    expect(await syncNow(a)).toMatchObject({ pushed: 0 });
  });

  it('hai máy cùng ôn khi mất mạng thì gộp đủ cả hai lần và ra cùng một lịch', async () => {
    const { server, a, b } = await connected();
    await syncNow(a);
    await syncNow(b);
    server.online = false;
    now += DAY;
    await a.review('en:give up', 3, 'flashcard');
    now += 2 * DAY;
    await b.review('en:give up', 1, 'choice');
    await expect(syncNow(a)).rejects.toMatchObject({ kind: 'offline' });
    server.online = true;
    for (const lib of [a, b, a]) await syncNow(lib);
    const [ca, cb] = [await a.db.cards.get('en:give up'), await b.db.cards.get('en:give up')];
    expect(ca).toEqual(cb);
    expect(ca!.reps).toBe(2);
  });

  it('sửa ở hai máy thì bản sửa sau thắng ở cả hai nơi; xoá cũng lan sang máy kia', async () => {
    const { a, b } = await connected();
    await syncNow(a);
    await syncNow(b);
    now += 1000;
    await a.update('en:give up', { note: 'từ A' });
    now += 1000;
    await b.update('en:give up', { note: 'từ B' });
    for (const lib of [b, a, b]) await syncNow(lib);
    expect((await a.getWord('en:give up'))!.note).toBe('từ B');
    expect((await b.getWord('en:give up'))!.note).toBe('từ B');
    now += 1000;
    await a.remove(['en:give up']);
    await syncNow(a);
    await syncNow(b);
    expect(await b.getWord('en:give up')).toBeNull();
  });

  it('gửi và nhận kho lớn theo từng phần', async () => {
    const { server, a, b } = await connected();
    server.pageSize = 90;
    for (let i = 0; i < 450; i++) await a.save({ term: `word${String.fromCharCode(97 + (i % 26))}${i}`, meaning: 'nghĩa' });
    expect((await syncNow(a))!.pushed).toBe(452);
    await syncNow(b);
    expect(await b.allWords()).toHaveLength(451);
  });

  it('ngắt kết nối hay xoá tài khoản không đụng tới từ trên máy', async () => {
    const { a, b } = await connected();
    await disconnect(a.db);
    expect(await getConnection(a.db)).toBeNull();
    expect(await syncNow(a)).toBeNull();
    await expect(deleteAccount(b.db)).rejects.toThrow();
    expect(await a.allWords()).toHaveLength(1);
  });
});

describe('dịch trực tuyến', () => {
  const answer = (body: object) => vi.stubGlobal('fetch', async () => Response.json({ responseStatus: 200, ...body }));

  it('lấy bản dịch khớp nhất của đúng câu, không lấy bản rác đứng đầu', async () => {
    answer({
      responseData: { translatedText: 'panay' },
      matches: [{ segment: 'Good morning', translation: 'panay', match: 0.99 }, { segment: 'Good morning', translation: 'Chào buổi sáng', match: 1 }, { segment: 'Good morning, sir', translation: 'Chào ngài', match: 1 }],
    });
    expect(await translateWithMyMemory('Good morning')).toBe('Chào buổi sáng');
  });

  it('hết lượt miễn phí thì báo rõ', async () => {
    answer({ quotaFinished: true, responseData: { translatedText: 'MYMEMORY WARNING' } });
    await expect(translateWithMyMemory('Good morning')).rejects.toThrow('hết lượt');
  });
});
