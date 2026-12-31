import type { SyncChange, SyncResponse } from '@lexiflow/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServer, type TestServer } from './harness.ts';

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
}, 30_000);
afterAll(() => server.stop());

const word = (id: string, updatedAt: number, data: Record<string, unknown> = {}, deleted: 0 | 1 = 0): SyncChange => ({ kind: 'word', id, updatedAt, deleted, data });

async function sync(token: string, cursor: number, changes: SyncChange[] = []): Promise<SyncResponse> {
  const { status, body } = await server.call<SyncResponse>('POST', '/sync', { token, body: { cursor, changes } });
  expect(status).toBe(200);
  return body;
}

/** Kéo cho tới hết, như trình duyệt vẫn làm. */
async function pullAll(token: string, cursor = 0): Promise<{ cursor: number; changes: SyncChange[]; rounds: number }> {
  const changes: SyncChange[] = [];
  for (let rounds = 1; ; rounds++) {
    const reply = await sync(token, cursor);
    changes.push(...reply.changes);
    cursor = reply.cursor;
    if (!reply.more) return { cursor, changes, rounds };
  }
}

async function secondDevice(token: string): Promise<string> {
  const { code } = (await server.call<{ code: string }>('POST', '/pair', { token })).body;
  return (await server.call<{ token: string }>('POST', '/pair/claim', { body: { code, device: 'Máy hai' }, ip: '192.0.2.7' })).body.token;
}

describe('đồng bộ', () => {
  it('máy kia nhận đủ, đúng từng ký tự; máy gửi không phải nhận lại đồ của mình', async () => {
    const { token } = await server.signUp();
    const other = await secondDevice(token);
    const data = { term: 'naïve', meaning: 'ngây thơ, "cả tin"', note: "dòng 1\ndòng 2 \\ 'nháy' 🦑", tags: ['đọc báo'], source: { title: '</script>', url: null } };
    const sent = await sync(token, 0, [word('en:naïve', 1000, data)]);
    expect(sent).toEqual({ cursor: 1, changes: [], more: false });
    expect(await sync(other, 0)).toEqual({ cursor: 1, changes: [word('en:naïve', 1000, data)], more: false });
    expect(await sync(other, 1)).toEqual({ cursor: 1, changes: [], more: false });
  });

  it('bản sửa sau thắng dù gửi lên trước; hoà nhau thì bản xoá thắng', async () => {
    const { token } = await server.signUp();
    const other = await secondDevice(token);
    await sync(token, 0, [word('en:a', 2000, { meaning: 'mới' }), word('en:b', 500, { meaning: 'còn' })]);
    const late = await sync(other, 0, [word('en:a', 1000, { meaning: 'cũ' }), word('en:b', 500, {}, 1)]);
    expect(late.changes).toEqual([word('en:a', 2000, { meaning: 'mới' })]);
    const { changes } = await pullAll(token, 1);
    expect(changes).toEqual([word('en:b', 500, {}, 1)]);
  });

  it('kho nhiều nghìn dòng về đủ qua nhiều trang, không sót không trùng', async () => {
    const { token } = await server.signUp();
    const other = await secondDevice(token);
    const total = 1300;
    for (let i = 0; i < total; i += 200) await sync(token, 0, Array.from({ length: Math.min(200, total - i) }, (_, k) => word(`en:${i + k}`, 1 + i + k)));
    const { changes, rounds } = await pullAll(other);
    expect(rounds).toBeGreaterThan(2);
    expect(changes).toHaveLength(total);
    expect(new Set(changes.map((c) => c.id)).size).toBe(total);
  });

  it('hai máy gửi chen nhau thì máy thứ ba vẫn thấy đủ', async () => {
    const { token } = await server.signUp();
    const [second, third] = [await secondDevice(token), await secondDevice(token)];
    const seen = new Set<string>();
    let cursor = 0;
    const watch = async () => {
      const got = await pullAll(third, cursor);
      cursor = got.cursor;
      for (const c of got.changes) seen.add(c.id);
    };
    for (let i = 0; i < 12; i++) await Promise.all([sync(token, 0, [word(`en:a${i}`, i + 1)]), sync(second, 0, [word(`en:b${i}`, i + 1)]), watch()]);
    await watch();
    expect(seen.size).toBe(24);
  });

  it('người này không thấy kho của người kia', async () => {
    const [a, b] = [await server.signUp(), await server.signUp()];
    await sync(a.token, 0, [word('en:secret', 1, { meaning: 'của A' })]);
    expect((await sync(b.token, 0, [word('en:secret', 9, { meaning: 'của B' })])).changes).toEqual([]);
    expect((await pullAll(a.token)).changes).toEqual([word('en:secret', 1, { meaning: 'của A' })]);
  });

  it('từ chối gói sai dạng hoặc quá nhiều thay đổi', async () => {
    const { token } = await server.signUp();
    const push = (changes: unknown) => server.call('POST', '/sync', { token, body: { cursor: 0, changes } });
    expect((await push([{ kind: 'lạ', id: 'x', updatedAt: 1, deleted: 0, data: {} }])).status).toBe(400);
    expect((await push(Array.from({ length: 201 }, (_, i) => word(`en:${i}`, 1)))).status).toBe(400);
    expect((await server.call('POST', '/sync', { body: { cursor: 0, changes: [] } })).status).toBe(401);
  });
});
