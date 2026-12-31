import css from '@lexiflow/design/fonts.css?raw';
import uiLatin from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2?url';
import uiVietnamese from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-vietnamese-wght-normal.woff2?url';
import readLatin from '@fontsource-variable/literata/files/literata-latin-wght-normal.woff2?url';
import type { FontFile } from '../messages.ts';

const FILES: [name: string, family: string, url: string][] = [
  ['bricolage-grotesque-latin-wght', 'Bricolage Grotesque Variable', uiLatin],
  ['bricolage-grotesque-vietnamese-wght', 'Bricolage Grotesque Variable', uiVietnamese],
  ['literata-latin-wght', 'Literata Variable', readLatin],
];

/** Bảng ký tự của từng tệp lấy từ fonts.css để không phải ghi hai nơi. */
const rangeOf = (name: string) => css.split('@font-face').find((block) => block.includes(`${name}-`))!.match(/unicode-range:\s*([^;]+);/)![1]!;

/**
 * Gửi tệp phông cho trang qua tin nhắn thay vì khai web_accessible_resources:
 * không trang web nào dò được là máy này có cài Mực.
 */
export function readFonts(): Promise<FontFile[]> {
  return Promise.all(
    FILES.map(async ([name, family, url]) => {
      const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return { family, unicodeRange: rangeOf(name), data: btoa(binary) };
    }),
  );
}
