import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));

/** Dựng bản mới nhất trước khi thử, để không bao giờ thử nhầm bản cũ. */
export default function setup(): void {
  if (process.env.SKIP_BUILD) return;
  execFileSync(process.execPath, ['build.ts', '--test'], { cwd: root('apps/extension'), stdio: 'inherit' });
  execFileSync(process.execPath, [root('node_modules/vite/bin/vite.js'), 'build', '--logLevel', 'warn'], { cwd: root('apps/web'), stdio: 'inherit' });
}
