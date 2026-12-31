import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { startServer, type TestServer } from './harness.ts';

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
}, 30_000);
afterAll(() => server.stop());
afterEach(() => {
  vi.useRealTimers();
  delete server.env.SIGNUP_CODE;
});

const claim = (code: string, device = 'Điện thoại', ip = '192.0.2.1') => server.call<{ token: string }>('POST', '/pair/claim', { body: { code, device }, ip });

describe('tài khoản', () => {
  it('máy chủ tự giới thiệu để ứng dụng biết đây đúng là máy chủ LexiFlow', async () => {
    const { status, body } = await server.call('GET', '/health');
    expect(status).toBe(200);
    expect(body).toMatchObject({ name: 'lexiflow', signup: 'open', ai: { enabled: false, dailyLimit: 50 } });
  });

  it('mở tài khoản không cần email, và cơ sở dữ liệu không giữ thẻ hay khoá ở dạng đọc được', async () => {
    const { token, recoveryKey } = await server.signUp('Tiện ích Chrome trên Windows');
    expect(recoveryKey).toMatch(/^([0-9A-HJKMNP-TV-Z]{5}-){4}[0-9A-HJKMNP-TV-Z]{5}$/);
    const stored = JSON.stringify([await server.rows('SELECT * FROM accounts'), await server.rows('SELECT * FROM devices')]);
    expect(stored).not.toContain(token);
    expect(stored).not.toContain(recoveryKey);
    expect(stored).not.toContain(recoveryKey.replaceAll('-', ''));
    expect((await server.call('GET', '/devices', { token })).body).toMatchObject([{ name: 'Tiện ích Chrome trên Windows', current: true }]);
  });

  it('khôi phục bằng khoá, kể cả khi chép tay thiếu gạch, viết thường, nhầm O với 0', async () => {
    const { token, recoveryKey } = await server.signUp();
    const sloppy = ` ${recoveryKey.toLowerCase().replaceAll('-', ' ').replaceAll('0', 'o').replaceAll('1', 'l')} `;
    const back = await server.call<{ token: string }>('POST', '/accounts/recover', { body: { recoveryKey: sloppy, device: 'Máy mới' } });
    expect(back.status).toBe(200);
    expect(back.body.token).not.toBe(token);
    expect((await server.call<unknown[]>('GET', '/devices', { token: back.body.token })).body).toHaveLength(2);
    const wrong = await server.call('POST', '/accounts/recover', { body: { recoveryKey: 'AAAAA-BBBBB-CCCCC-DDDDD-EEEEE', device: 'x' } });
    expect(wrong).toMatchObject({ status: 404, body: { error: 'no_account' } });
  });

  it('có đặt mã mời thì người lạ không mở được tài khoản', async () => {
    server.env.SIGNUP_CODE = 'ban-be-lop-toi';
    expect((await server.call('GET', '/health')).body).toMatchObject({ signup: 'invite' });
    expect(await server.call('POST', '/accounts', { body: { device: 'Lạ' }, ip: '192.0.2.50' })).toMatchObject({ status: 403, body: { error: 'invite' } });
    expect(await server.call('POST', '/accounts', { body: { device: 'Lạ', invite: 'đoán bừa' }, ip: '192.0.2.50' })).toMatchObject({ status: 403 });
    expect((await server.call('POST', '/accounts', { body: { device: 'Bạn', invite: ' ban-be-lop-toi ' }, ip: '192.0.2.50' })).status).toBe(201);
  });

  it('xoá tài khoản là xoá sạch mọi thứ, máy khác cũng hết quyền', async () => {
    const { token } = await server.signUp();
    const { code } = (await server.call<{ code: string }>('POST', '/pair', { token })).body;
    const phone = (await claim(code)).body.token;
    await server.call('POST', '/sync', { token, body: { cursor: 0, changes: [{ kind: 'word', id: 'en:gone', updatedAt: 1, deleted: 0, data: { term: 'gone' } }] } });
    await server.call('POST', '/pair', { token });
    expect((await server.call('DELETE', '/accounts/current', { token })).status).toBe(204);
    expect(await server.call('GET', '/devices', { token: phone })).toMatchObject({ status: 401, body: { error: 'unauthorized' } });
    expect(await server.rows("SELECT * FROM records WHERE id = 'en:gone'")).toEqual([]);
    expect(await server.rows('SELECT * FROM pairings')).toEqual([]);
    const orphans = await server.rows<{ n: number }>('SELECT COUNT(*) AS n FROM devices WHERE account_id NOT IN (SELECT id FROM accounts)');
    expect(orphans[0]!.n).toBe(0);
  });
});

describe('ghép máy', () => {
  it('mã chỉ dùng được một lần, gõ sao cũng hiểu', async () => {
    const { token } = await server.signUp();
    const { code } = (await server.call<{ code: string }>('POST', '/pair', { token })).body;
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
    const typed = `${code.slice(0, 4)} ${code.slice(4)}`.toLowerCase().replaceAll('0', 'o');
    const joined = await claim(typed);
    expect(joined.status).toBe(200);
    expect((await claim(code)).status).toBe(404);
    expect((await server.call<unknown[]>('GET', '/devices', { token: joined.body.token })).body).toMatchObject([{ name: 'Máy thử', current: false }, { name: 'Điện thoại', current: true }]);
  });

  it('hai máy gõ cùng lúc thì chỉ một máy vào được', async () => {
    const { token } = await server.signUp();
    const { code } = (await server.call<{ code: string }>('POST', '/pair', { token })).body;
    const both = await Promise.all([claim(code, 'A'), claim(code, 'B')]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 404]);
  });

  it('mã hết hạn sau 10 phút, và xin mã mới thì mã cũ hết tác dụng', async () => {
    const { token } = await server.signUp();
    const first = (await server.call<{ code: string; expiresAt: number }>('POST', '/pair', { token })).body;
    const second = (await server.call<{ code: string; expiresAt: number }>('POST', '/pair', { token })).body;
    expect((await claim(first.code)).status).toBe(404);
    vi.useFakeTimers({ now: second.expiresAt + 1, toFake: ['Date'] });
    expect(await claim(second.code)).toMatchObject({ status: 404, body: { error: 'no_pairing' } });
    await server.nightly();
    expect(await server.rows('SELECT * FROM pairings')).toEqual([]);
  });

  it('ngắt một máy thì máy đó mất quyền, máy khác không sao, và không ngắt được máy của người khác', async () => {
    const { token } = await server.signUp();
    const { code } = (await server.call<{ code: string }>('POST', '/pair', { token })).body;
    const phone = (await claim(code)).body.token;
    const devices = (await server.call<{ id: string; current: boolean }[]>('GET', '/devices', { token })).body;
    const phoneId = devices.find((d) => !d.current)!.id;
    const stranger = await server.signUp();
    await server.call('DELETE', `/devices/${phoneId}`, { token: stranger.token });
    expect((await server.call('GET', '/devices', { token: phone })).status).toBe(200);
    expect((await server.call('DELETE', `/devices/${phoneId}`, { token })).status).toBe(204);
    expect((await server.call('GET', '/devices', { token: phone })).status).toBe(401);
    expect((await server.call('DELETE', '/devices/current', { token })).status).toBe(204);
    expect((await server.call('GET', '/devices', { token })).status).toBe(401);
  });
});

describe('phòng thủ', () => {
  it('không có thẻ, thẻ bịa hay dữ liệu hỏng đều bị từ chối bằng câu dễ hiểu', async () => {
    expect((await server.call('GET', '/devices')).status).toBe(401);
    expect((await server.call('GET', '/devices', { token: 'bịa'.replace('ị', 'i') })).status).toBe(401);
    expect(await server.call('POST', '/accounts', { body: '{hỏng', ip: '192.0.2.60' })).toMatchObject({ status: 400, body: { error: 'invalid' } });
    expect((await server.call('POST', '/accounts', { body: { device: 'x'.repeat(10_000) }, ip: '192.0.2.60' })).status).toBe(413);
    expect(await server.call('GET', '/khong-co')).toMatchObject({ status: 404, body: { error: 'not_found' } });
  });

  it('một mạng gõ mã liên tục thì bị chặn, mạng khác vẫn dùng bình thường', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 25; i++) statuses.push((await claim('AAAABBBB', 'Dò mã', '192.0.2.99')).status);
    expect(statuses.slice(0, 20).every((s) => s === 404)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
    expect((await claim('AAAABBBB', 'Khác', '192.0.2.98')).status).toBe(404);
  });

  it('cho phép tiện ích và bản web ở nguồn khác gọi tới', async () => {
    const preflight = await server.handle(new Request('https://muc.test/api/sync', { method: 'OPTIONS', headers: { origin: 'chrome-extension://nbnebmcelkpapdoajcmigpemicmeojlp', 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization,content-type' } }));
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe('*');
    expect(preflight.headers.get('access-control-allow-headers')).toMatch(/authorization/);
    const refused = await server.handle(new Request('https://muc.test/api/devices', { headers: { origin: 'https://example.github.io' } }));
    expect(refused.status).toBe(401);
    expect(refused.headers.get('access-control-allow-origin')).toBe('*');
  });
});
