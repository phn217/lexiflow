import { incomingWins, type SyncChange, type SyncRequest, type SyncResponse } from '@lexiflow/core';

/** Server giả trong bộ nhớ, cùng luật với server thật, để thử đồng bộ mà không cần mạng. */
export class FakeServer {
  readonly rows = new Map<string, SyncChange & { rev: number }>();
  rev = 0;
  online = true;
  pageSize = 500;

  readonly fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    if (!this.online) throw new TypeError('Failed to fetch');
    const url = new URL(String(input));
    if (url.pathname === '/api/accounts') return Response.json({ token: 'token', recoveryKey: 'KEY' });
    if (url.pathname === '/api/pair/claim') return Response.json({ token: 'token' });
    if (url.pathname === '/api/sync') return Response.json(this.sync(JSON.parse(String(init?.body)) as SyncRequest));
    return Response.json({ error: 'not_found' }, { status: 404 });
  };

  sync({ cursor, changes }: SyncRequest): SyncResponse {
    for (const change of changes) {
      const key = `${change.kind}|${change.id}`;
      if (incomingWins(this.rows.get(key), change)) this.rows.set(key, { ...change, rev: ++this.rev });
    }
    const newer = [...this.rows.values()].filter((r) => r.rev > cursor).sort((a, b) => a.rev - b.rev);
    const page = newer.slice(0, this.pageSize);
    return { cursor: page.at(-1)?.rev ?? cursor, changes: page.map(({ rev: _rev, ...c }) => c), more: newer.length > page.length };
  }
}
