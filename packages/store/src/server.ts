import type { ServerInfo, SyncedRow } from '@lexiflow/core';
import type { Table } from 'dexie';
import type { MucDatabase } from './db.ts';
import { getLocal, setLocal } from './preferences.ts';

export type ServerErrorKind = 'offline' | 'unauthorized' | 'quota' | 'ai-off' | 'invalid' | 'server';

/** Lỗi đã được dịch thành câu người dùng hiểu và biết phải làm gì tiếp. */
export class ServerError extends Error {
  readonly kind: ServerErrorKind;
  constructor(kind: ServerErrorKind, message: string) {
    super(message);
    this.name = 'ServerError';
    this.kind = kind;
  }
}

export interface Connection {
  /** Gốc của server, không có dấu / cuối. */
  url: string;
  token: string;
}

export async function getConnection(db: MucDatabase): Promise<Connection | null> {
  return getLocal<Connection | null>(db, 'connection', null);
}

export function normalizeServerUrl(input: string): string {
  const text = input.trim();
  const url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) throw new ServerError('invalid', 'Địa chỉ máy chủ phải bắt đầu bằng https://');
  return url.origin;
}

async function errorOf(res: Response): Promise<ServerError> {
  const body = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
  const message = body?.message;
  if (res.status === 401) return new ServerError('unauthorized', message ?? 'Máy này đã bị ngắt khỏi tài khoản đồng bộ. Hãy kết nối lại trong Cài đặt.');
  if (res.status === 429) return new ServerError('quota', message ?? 'Bạn gửi hơi nhanh. Chờ một phút rồi thử lại.');
  if (res.status === 503 && body?.error === 'ai_disabled') return new ServerError('ai-off', message ?? 'Máy chủ chưa bật AI.');
  if (res.status < 500) return new ServerError('invalid', message ?? `Máy chủ từ chối yêu cầu (${res.status}).`);
  return new ServerError('server', message ?? `Máy chủ đang gặp lỗi (${res.status}). Thử lại sau ít phút.`);
}

export async function request(url: string, init: RequestInit & { token?: string } = {}): Promise<Response> {
  const { token, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: { ...(rest.body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ServerError('offline', 'Không nối được tới máy chủ. Kiểm tra mạng hoặc địa chỉ máy chủ rồi thử lại.');
  }
  if (!res.ok) throw await errorOf(res);
  return res;
}

export async function serverInfo(url: string, signal?: AbortSignal): Promise<ServerInfo> {
  const res = await request(`${url}/api/health`, signal ? { signal } : {});
  const info = (await res.json().catch(() => null)) as ServerInfo | null;
  if (info?.name !== 'lexiflow') throw new ServerError('invalid', 'Địa chỉ này không phải máy chủ LexiFlow.');
  return info;
}

const json = async <T>(p: Promise<Response>): Promise<T> => (await p).json() as Promise<T>;
const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) });

/** Tạo tài khoản đồng bộ ẩn danh: không email, không mật khẩu, chỉ có khoá khôi phục. */
export async function createAccount(db: MucDatabase, url: string, device: string, invite = ''): Promise<{ recoveryKey: string }> {
  const { token, recoveryKey } = await json<{ token: string; recoveryKey: string }>(request(`${url}/api/accounts`, post({ device, ...(invite ? { invite } : {}) })));
  await connect(db, { url, token });
  return { recoveryKey };
}
export async function recoverAccount(db: MucDatabase, url: string, recoveryKey: string, device: string): Promise<void> {
  const { token } = await json<{ token: string }>(request(`${url}/api/accounts/recover`, post({ recoveryKey, device })));
  await connect(db, { url, token });
}
export async function claimPairing(db: MucDatabase, url: string, code: string, device: string): Promise<void> {
  const { token } = await json<{ token: string }>(request(`${url}/api/pair/claim`, post({ code, device })));
  await connect(db, { url, token });
}
export function createPairing(c: Connection): Promise<{ code: string; expiresAt: number }> {
  return json(request(`${c.url}/api/pair`, { ...post({}), token: c.token }));
}

export interface DeviceInfo {
  id: string;
  name: string;
  createdAt: number;
  lastSeen: number;
  current: boolean;
}
export function listDevices(c: Connection): Promise<DeviceInfo[]> {
  return json(request(`${c.url}/api/devices`, { token: c.token }));
}
export async function revokeDevice(c: Connection, id: string): Promise<void> {
  await request(`${c.url}/api/devices/${encodeURIComponent(id)}`, { method: 'DELETE', token: c.token });
}

async function connect(db: MucDatabase, connection: Connection): Promise<void> {
  // Đổi tài khoản thì phải gửi lại toàn bộ kho và nhận lại từ đầu.
  const synced = [db.words, db.contexts, db.reviews, db.encounters, db.settings] as unknown as Table<SyncedRow, string>[];
  await db.transaction('rw', [db.local, ...synced], async () => {
    await setLocal(db, 'connection', connection);
    await setLocal(db, 'cursor', 0);
    for (const table of synced) await table.toCollection().modify({ dirty: 1 });
  });
}

/** Ngắt máy này khỏi tài khoản. Từ vựng trên máy vẫn giữ nguyên. */
export async function disconnect(db: MucDatabase): Promise<void> {
  const connection = await getConnection(db);
  if (connection) await request(`${connection.url}/api/devices/current`, { method: 'DELETE', token: connection.token }).catch(() => undefined);
  await setLocal(db, 'connection', null);
  await setLocal(db, 'cursor', 0);
}

export async function deleteAccount(db: MucDatabase): Promise<void> {
  const connection = await getConnection(db);
  if (!connection) return;
  await request(`${connection.url}/api/accounts/current`, { method: 'DELETE', token: connection.token });
  await setLocal(db, 'connection', null);
  await setLocal(db, 'cursor', 0);
}
