import type { FontFile } from '../messages.ts';
import { ask } from './remote.ts';

let loading: Promise<void> | null = null;

/** Nạp phông của Mực vào trang ở lần mở popup đầu tiên. Không nạp được thì popup dùng phông hệ thống. */
export function loadFonts(): void {
  loading ??= ask<FontFile[]>({ type: 'fonts' }).then((files) => {
    for (const { family, unicodeRange, data } of files) {
      const face = new FontFace(family, Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), { unicodeRange, weight: '200 900', display: 'swap' });
      document.fonts.add(face);
      void face.load().catch(() => undefined);
    }
  }).catch(() => undefined);
}
