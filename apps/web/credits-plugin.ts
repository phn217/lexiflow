import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

export const CREDITS = 'licenses.txt';

const FONTS = ['bricolage-grotesque', 'literata'];

/** Gom giấy phép của từ điển, phông chữ và mọi thư viện vào một tệp đi kèm bản dựng; mục "Về Mực" trong Cài đặt mở tệp này. */
export function creditsPlugin(): Plugin {
  const { resolve } = createRequire(import.meta.url);
  const own = () => [
    readFileSync(fileURLToPath(new URL('../../packages/dictionary/LICENSE-DATA.md', import.meta.url)), 'utf8'),
    ...FONTS.map((name) => `# Phông chữ ${name}\n\n${readFileSync(join(dirname(resolve(`@fontsource-variable/${name}/index.css`)), 'LICENSE'), 'utf8')}`),
  ];
  return {
    name: 'lexiflow-credits',
    apply: 'build',
    config: () => ({ build: { license: { fileName: CREDITS } } }),
    writeBundle({ dir }) {
      const path = join(dir!, CREDITS);
      // Dấu BOM ở đầu để trình duyệt đọc đúng tiếng Việt, vì tệp .txt không tự khai được bảng mã.
      writeFileSync(path, `\uFEFF${[...own(), readFileSync(path, 'utf8')].join('\n\n')}`);
    },
  };
}
