/**
 * Dựng extension vào dist/: cả ứng dụng web, cộng phần nền, phần chạy trong trang và khung công cụ.
 *   node build.ts           bản dùng hằng ngày, nạp vào Chrome bằng "Tải tiện ích đã giải nén"
 *   node build.ts --zip     thêm muc-extension.zip
 *   node build.ts --store   bản gửi cửa hàng Chrome (bỏ khoá cố định)
 *   node build.ts --test    bản cho kiểm thử tự động, ra dist-test/
 */
import { cpSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { zipSync } from 'fflate';
import { build, type InlineConfig, type Plugin } from 'vite';
import { copyDictionary } from '../../packages/dictionary/src/vite-plugin.ts';
import { creditsPlugin } from '../web/credits-plugin.ts';
import { manifest } from './manifest.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const web = join(here, '..', 'web');
const has = (flag: string) => process.argv.includes(flag);
const test = has('--test');
const out = join(here, test ? 'dist-test' : 'dist');
const { version } = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8')) as { version: string };

const shared: InlineConfig = {
  configFile: false,
  base: './',
  publicDir: false,
  logLevel: 'warn',
  // Bản kiểm thử để shadow root mở cho Playwright nhìn vào được; bản thật đóng lại để trang web không đọc được nội dung popup.
  define: { __SHADOW__: JSON.stringify(test ? 'open' : 'closed') },
};
/** Tên tệp phông chỉ còn mã băm: Windows không mở được đường dẫn quá 260 ký tự nếu người dùng giải nén vào thư mục sâu. */
const assetFileNames = (asset: { names: string[] }) => (asset.names[0]?.endsWith('.woff2') ? 'assets/[hash][extname]' : 'assets/[name]-[hash][extname]');
const output = (extra: InlineConfig['build']): InlineConfig['build'] => ({ outDir: out, emptyOutDir: false, target: 'chrome123', chunkSizeWarningLimit: 900, ...extra });

/** Trang trong extension không cần các thẻ dành cho bản cài lên điện thoại. */
const withoutPwaTags: Plugin = {
  name: 'without-pwa-tags',
  transformIndexHtml: (html) => html.replace(/\s*<link rel="(manifest|apple-touch-icon)"[^>]*>/g, ''),
};

const script = (entry: string, name: string, format: 'es' | 'iife'): InlineConfig => ({
  ...shared,
  build: output({ rolldownOptions: { input: join(here, 'src', entry), output: { format, entryFileNames: `${name}.js`, codeSplitting: false, assetFileNames } } }),
});

await build({ ...shared, root: web, plugins: [react(), withoutPwaTags, creditsPlugin()], build: output({ emptyOutDir: true, rolldownOptions: { output: { assetFileNames } } }) });
await Promise.all([
  build(script('background/index.ts', 'background', 'es')),
  build(script('content/index.ts', 'content', 'iife')),
  build({ ...shared, root: join(here, 'src', 'pages'), build: output({ rolldownOptions: { input: join(here, 'src', 'pages', 'toolbar.html'), output: { assetFileNames } } }) }),
]);
cpSync(join(here, 'public'), out, { recursive: true });
cpSync(join(here, '..', '..', 'packages', 'popup', 'src', 'highlight.css'), join(out, 'highlight.css'));
copyDictionary(out);
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest({ version, store: has('--store'), test }), null, 2));

const files = readdirSync(out, { recursive: true, encoding: 'utf8' }).map((f) => join(out, f)).filter((f) => statSync(f).isFile());
const size = files.reduce((sum, f) => sum + statSync(f).size, 0);
console.log(`${relative(process.cwd(), out) || out}: ${files.length} tệp, ${(size / 1e6).toFixed(1)} MB. content.js ${(statSync(join(out, 'content.js')).size / 1000).toFixed(0)} KB, background.js ${(statSync(join(out, 'background.js')).size / 1000).toFixed(0)} KB`);

if (has('--zip')) {
  const entries = Object.fromEntries(files.map((f) => [relative(out, f).replaceAll('\\', '/'), new Uint8Array(readFileSync(f))]));
  const target = join(here, 'muc-extension.zip');
  writeFileSync(target, zipSync(entries, { level: 9 }));
  console.log(`${relative(process.cwd(), target)}: ${(statSync(target).size / 1e6).toFixed(1)} MB`);
}
