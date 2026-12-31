import { Hono } from 'hono';
import { z } from 'zod';
import type { App, Database, Statement } from '../env.ts';
import { ApiError } from '../errors.ts';
import { limited, maxBody, readBody, signedIn } from '../guards.ts';
import { newPairingCode, newRecoveryKey, newToken, normalizeCode, sha256 } from '../keys.ts';

const PAIRING_LIFE = 10 * 60_000;
const MAX_DEVICES = 20;
const deviceName = z.string().trim().min(1).max(80);

/** Tài khoản ẩn danh và các máy đã nối. Không có email, mật khẩu hay tên người dùng nào để lộ. */
export const accounts = new Hono<App>();
const small = maxBody(4_000);

accounts.post('/accounts', small, limited('signup'), async (c) => {
  const { device, invite } = await readBody(c, z.object({ device: deviceName, invite: z.string().max(200).optional() }));
  const code = c.env.SIGNUP_CODE;
  // So bản băm để thời gian trả lời không hé lộ đúng được bao nhiêu ký tự.
  if (code && (await sha256(invite?.trim() ?? '')) !== (await sha256(code))) throw new ApiError(403, 'invite', 'Mã mời chưa đúng. Hỏi lại người dựng máy chủ này.');
  const id = crypto.randomUUID();
  const recoveryKey = newRecoveryKey();
  const { token, insert } = await newDevice(c.env.DB, id, device);
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO accounts (id, recovery_hash, created_at) VALUES (?, ?, ?)').bind(id, await sha256(normalizeCode(recoveryKey)), Date.now()),
    insert,
  ]);
  return c.json({ token, recoveryKey }, 201);
});

accounts.post('/accounts/recover', small, limited('recover'), async (c) => {
  const { recoveryKey, device } = await readBody(c, z.object({ recoveryKey: z.string().max(100), device: deviceName }));
  const account = await c.env.DB.prepare('SELECT id FROM accounts WHERE recovery_hash = ?').bind(await sha256(normalizeCode(recoveryKey))).first<{ id: string }>();
  if (!account) throw new ApiError(404, 'no_account', 'Không có tài khoản nào khớp khoá này. Kiểm tra lại từng ký tự, hoặc xem đã đúng địa chỉ máy chủ chưa.');
  return c.json({ token: await join(c.env.DB, account.id, device) });
});

accounts.delete('/accounts/current', signedIn, async (c) => {
  const { account } = c.get('device');
  // Máy, mã ghép và mọi bản ghi đều bị xoá theo nhờ ON DELETE CASCADE.
  await c.env.DB.batch([c.env.DB.prepare('DELETE FROM accounts WHERE id = ?').bind(account), c.env.DB.prepare('DELETE FROM ai_usage WHERE scope = ?').bind(account)]);
  return c.body(null, 204);
});

accounts.post('/pair', signedIn, limited('pair'), async (c) => {
  const { account } = c.get('device');
  const code = newPairingCode();
  const expiresAt = Date.now() + PAIRING_LIFE;
  await c.env.DB.batch([
    // Xin mã mới thì mã cũ hết tác dụng, nên không bao giờ có hai mã cùng sống.
    c.env.DB.prepare('DELETE FROM pairings WHERE account_id = ?').bind(account),
    c.env.DB.prepare('INSERT INTO pairings (code_hash, account_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(code), account, expiresAt),
  ]);
  return c.json({ code, expiresAt });
});

accounts.post('/pair/claim', small, limited('claim'), async (c) => {
  const { code, device } = await readBody(c, z.object({ code: z.string().max(40), device: deviceName }));
  // Xoá và lấy ra trong cùng một câu lệnh: hai máy gõ cùng lúc thì chỉ một máy vào được.
  const pairing = await c.env.DB.prepare('DELETE FROM pairings WHERE code_hash = ? AND expires_at > ? RETURNING account_id').bind(await sha256(normalizeCode(code)), Date.now()).first<{ account_id: string }>();
  if (!pairing) throw new ApiError(404, 'no_pairing', 'Mã này sai hoặc đã hết hạn. Trên máy đã nối, bấm “Thêm máy khác” để lấy mã mới.');
  return c.json({ token: await join(c.env.DB, pairing.account_id, device) });
});

accounts.get('/devices', signedIn, async (c) => {
  const { id, account } = c.get('device');
  const [found] = await c.env.DB.batch([c.env.DB.prepare('SELECT id, name, created_at, last_seen FROM devices WHERE account_id = ? ORDER BY created_at').bind(account)]);
  const rows = found!.results as { id: string; name: string; created_at: number; last_seen: number }[];
  return c.json(rows.map((d) => ({ id: d.id, name: d.name, createdAt: d.created_at, lastSeen: d.last_seen, current: d.id === id })));
});

accounts.delete('/devices/:id', signedIn, async (c) => {
  const { id, account } = c.get('device');
  const target = c.req.param('id') === 'current' ? id : c.req.param('id');
  await c.env.DB.prepare('DELETE FROM devices WHERE id = ? AND account_id = ?').bind(target, account).run();
  return c.body(null, 204);
});

async function join(db: Database, account: string, name: string): Promise<string> {
  const { n } = (await db.prepare('SELECT COUNT(*) AS n FROM devices WHERE account_id = ?').bind(account).first<{ n: number }>())!;
  if (n >= MAX_DEVICES) throw new ApiError(409, 'too_many_devices', `Tài khoản đã nối ${MAX_DEVICES} máy. Ngắt bớt máy cũ trong Cài đặt rồi thử lại.`);
  const { token, insert } = await newDevice(db, account, name);
  await insert.run();
  return token;
}

async function newDevice(db: Database, account: string, name: string): Promise<{ token: string; insert: Statement }> {
  const token = newToken();
  const now = Date.now();
  const insert = db.prepare('INSERT INTO devices (id, account_id, token_hash, name, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), account, await sha256(token), name, now, now);
  return { token, insert };
}
