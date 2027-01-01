/** Dựng lại mọi biểu tượng PNG từ logo.svg: `npm run icons -w @lexiflow/design`. */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const root = new URL('../../../', import.meta.url);
const web = 'apps/web/public/icons';
const extension = 'apps/extension/public/icons';
const logo = readFileSync(new URL('../logo.svg', import.meta.url), 'utf8');
const inner = logo.replace(/^<svg[^>]*>|<\/svg>\s*$/g, '');

/** Biểu tượng cài lên máy: con mực dưới nước, có ánh đèn câu rọi từ trên xuống. */
const tile = (round: number, size: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="water" x2="0" y2="1"><stop stop-color="#1fa196"/><stop offset=".55" stop-color="#0b6a73"/><stop offset="1" stop-color="#053f4e"/></linearGradient>
    <radialGradient id="lamp" cx=".5" cy=".46" r=".5"><stop stop-color="#ffd98a" stop-opacity=".62"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
  </defs>
  <clipPath id="tile"><rect width="100" height="100" rx="${round}"/></clipPath>
  <g clip-path="url(#tile)">
    <rect width="100" height="100" fill="url(#water)"/>
    <path fill="#ffdf9e" d="M0 0H100V15C92 11 84 11 75 15S58 19 50 15 33 11 25 15 8 19 0 15Z"/>
    <path fill="none" stroke="#f2fffa" stroke-width="2.4" d="M0 15C8 19 17 19 25 15S42 11 50 15 67 19 75 15 92 11 100 15"/>
    <rect width="100" height="100" fill="url(#lamp)"/>
    <svg x="${50 - size / 2}" y="${57 - size / 2}" width="${size}" height="${size}" viewBox="0 0 64 64">${inner}</svg>
  </g>
</svg>`;

const FILES: [path: string, size: number, svg: string, style?: string][] = [
  [`${web}/icon-32.png`, 32, logo],
  [`${web}/icon-192.png`, 192, tile(22, 70)],
  [`${web}/icon-512.png`, 512, tile(22, 70)],
  // Máy Android cắt biểu tượng theo hình riêng, nên con mực phải nằm gọn ở giữa.
  [`${web}/maskable-512.png`, 512, tile(0, 58)],
  ...[16, 32, 48, 128].flatMap((size): [string, number, string, string?][] => [
    [`${extension}/icon-${size}.png`, size, logo],
    [`${extension}/off-${size}.png`, size, logo, 'filter: grayscale(1) opacity(.55)'],
  ]),
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [path, size, svg, style = ''] of FILES) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}img{display:block;width:${size}px;height:${size}px;${style}}</style><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`);
  await page.locator('img').evaluate((img: HTMLImageElement) => img.decode());
  writeFileSync(new URL(path, root), await page.screenshot({ omitBackground: true }));
  console.log(path);
}
await browser.close();
