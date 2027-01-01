import { LookupPopup } from '@lexiflow/popup';
import { LocalPopupApi } from '@lexiflow/store';
import { navigate } from './router.tsx';
import { dictionary, library } from './services.ts';

/** Bài đang mở, để từ lưu trong ứng dụng cũng nhớ nó đến từ đâu. */
let page = { title: '', url: '' };
export function setPage(next: { title: string; url: string }): void {
  page = next;
}

export const popupApi = new LocalPopupApi(library, dictionary, { open: (path) => (popup.close(), navigate(path)) });
export const popup = new LookupPopup({ api: popupApi, page: () => page, matchPage: true });

/** Tra một từ gõ tay, popup neo dưới ô nhập. */
export function lookupFrom(element: HTMLElement, text: string): void {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  popup.open({ text, sentence: '', offset: 0, anchor: { left, right, top, bottom } }, { focus: true });
}
