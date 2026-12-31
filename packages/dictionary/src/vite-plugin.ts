import { createHash } from 'node:crypto';
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

export const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');

/** Đổi khi nội dung từ điển đổi, để máy đã tải sẵn bản cũ biết mà bỏ đi. */
export function dictionaryVersion(): string {
  const hash = createHash('sha256');
  for (const file of readdirSync(DATA_DIR).sort()) hash.update(file).update(readFileSync(join(DATA_DIR, file)));
  return hash.digest('hex').slice(0, 10);
}

/** Danh sách tệp từ điển, để bản web tải sẵn được cả bộ khi người dùng muốn tra lúc không có mạng. */
const fileList = () => JSON.stringify({ version: dictionaryVersion(), files: readdirSync(DATA_DIR).filter((f) => /\.(json|txt)$/.test(f)) });

/** Chép từ điển vào thư mục build; extension cũng dùng hàm này. */
export function copyDictionary(outDir: string): void {
  cpSync(DATA_DIR, join(outDir, 'dict'), { recursive: true });
  writeFileSync(join(outDir, 'dict', 'files.json'), fileList());
}

/** Phục vụ từ điển tại /dict khi chạy dev, và chép vào bản build. */
export function dictionaryPlugin(): Plugin {
  let outDir = '';
  return {
    name: 'lexiflow-dictionary',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use('/dict', (req, res) => {
        const name = basename((req.url ?? '').split('?')[0]!);
        const file = join(DATA_DIR, name);
        if (name === 'files.json') {
          res.setHeader('content-type', 'application/json');
          res.end(fileList());
          return;
        }
        if (!name || !existsSync(file)) {
          res.statusCode = 404;
          res.end();
          return;
        }
        res.setHeader('content-type', file.endsWith('.json') ? 'application/json' : 'text/plain; charset=utf-8');
        res.end(readFileSync(file));
      });
    },
    closeBundle() {
      copyDictionary(outDir);
    },
  };
}
