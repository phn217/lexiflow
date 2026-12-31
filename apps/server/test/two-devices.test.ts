import 'fake-indexeddb/auto';
import { claimPairing, createAccount, createPairing, deleteAccount, disconnect, getConnection, getPreferences, Library, listDevices, MucDatabase, recoverAccount, revokeDevice, serverInfo, setPreferences, syncNow } from '@lexiflow/store';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { startServer, type TestServer } from './harness.ts';

const URL_ = 'https://muc.test';
let server: TestServer;
beforeAll(async () => {
  server = await startServer();
  vi.stubGlobal('fetch', server.asFetch);
}, 30_000);
afterAll(async () => {
  vi.unstubAllGlobals();
  await server.stop();
});

let now = Date.UTC(2026, 11, 1, 3);
let count = 0;
const device = () => new Library(new MucDatabase(`two-${++count}`), () => now);

it('máy tính và điện thoại dùng chung một kho qua máy chủ thật, từ lúc nối tới lúc xoá tài khoản', async () => {
  const [laptop, phone] = [device(), device()];
  await laptop.save({ term: 'give up', meaning: 'từ bỏ', pos: 'phrase', surface: 'gave up', sentence: 'She gave up smoking last year.', title: 'Health', url: 'https://example.com/a' });
  expect((await serverInfo(URL_)).name).toBe('lexiflow');
  const { recoveryKey } = await createAccount(laptop.db, URL_, 'Laptop');
  expect(await syncNow(laptop)).toMatchObject({ pushed: 2, pulled: 0 });

  // Ghép điện thoại bằng mã 8 ký tự.
  const { code } = await createPairing((await getConnection(laptop.db))!);
  await claimPairing(phone.db, URL_, code, 'Điện thoại');
  expect((await syncNow(phone))!.pulled).toBe(2);
  expect(await phone.allWords()).toMatchObject([{ term: 'give up', meaning: 'từ bỏ' }]);
  expect(await phone.contextsOf('en:give up')).toMatchObject([{ sentence: 'She gave up smoking last year.', title: 'Health' }]);

  // Ôn trên điện thoại, lịch ôn trên máy tính phải giống hệt.
  now += 60_000;
  await phone.review('en:give up', 3, 'flashcard');
  await setPreferences(phone.db, { dailyNew: 5 });
  await syncNow(phone);
  await syncNow(laptop);
  const [a, b] = await Promise.all([laptop.db.cards.get('en:give up'), phone.db.cards.get('en:give up')]);
  expect(a).toEqual(b);
  expect((await getPreferences(laptop.db)).dailyNew).toBe(5);

  // Hai máy cùng sửa khi mất mạng: bản sửa sau thắng ở cả hai nơi.
  now += 1000;
  await laptop.update('en:give up', { meaning: 'bỏ cuộc' });
  now += 1000;
  await phone.update('en:give up', { meaning: 'từ bỏ, cai' });
  await syncNow(laptop);
  await syncNow(phone);
  await syncNow(laptop);
  expect((await laptop.allWords())[0]!.meaning).toBe('từ bỏ, cai');
  expect((await phone.allWords())[0]!.meaning).toBe('từ bỏ, cai');

  // Xoá ở máy này thì mất ở máy kia.
  now += 1000;
  await phone.remove(['en:give up']);
  await syncNow(phone);
  await syncNow(laptop);
  expect(await laptop.allWords()).toEqual([]);

  // Ngắt điện thoại từ máy tính, rồi nối lại bằng khoá khôi phục.
  const connection = (await getConnection(laptop.db))!;
  const devices = await listDevices(connection);
  expect(devices.map((d) => [d.name, d.current])).toEqual([['Laptop', true], ['Điện thoại', false]]);
  await revokeDevice(connection, devices[1]!.id);
  await expect(syncNow(phone)).rejects.toMatchObject({ kind: 'unauthorized' });
  await recoverAccount(phone.db, URL_, recoveryKey.toLowerCase(), 'Điện thoại');
  await syncNow(phone);

  await disconnect(phone.db);
  expect(await getConnection(phone.db)).toBeNull();
  expect(await listDevices(connection)).toHaveLength(1);
  await deleteAccount(laptop.db);
  expect(await server.rows('SELECT * FROM accounts')).toEqual([]);
  expect(await server.rows('SELECT * FROM records')).toEqual([]);
});
