import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/** Máy chủ tĩnh nhỏ cho các trang mẫu trong e2e/pages. */
export async function servePages(): Promise<{ url: string; close(): void }> {
  const server: Server = createServer((req, res) => {
    const name = /^\/([\w-]+\.html)/.exec(req.url ?? '')?.[1];
    try {
      const body = readFileSync(new URL(`./pages/${name}`, import.meta.url));
      res.setHeader('content-type', 'text/html; charset=utf-8').end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return { url: `http://localhost:${(server.address() as AddressInfo).port}`, close: () => server.close() };
}
