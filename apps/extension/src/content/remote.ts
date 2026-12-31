import type { PopupApi, TranslatorState } from '@lexiflow/store';
import { API_METHODS, type Reply, type ToBackground } from '../messages.ts';

/** Extension vừa cập nhật hoặc bị tắt thì đoạn mã đang nằm trong trang mất liên lạc với phần nền. */
export const isOrphan = (): boolean => !chrome.runtime?.id;

export async function ask<T>(message: ToBackground): Promise<T> {
  if (isOrphan()) throw new Error('Mực vừa được cập nhật. Tải lại trang này để dùng tiếp.');
  const reply = (await chrome.runtime.sendMessage(message)) as Reply<T> | undefined;
  if (!reply) throw new Error('Mực chưa sẵn sàng. Thử lại sau một giây.');
  if (!reply.ok) throw new Error(reply.message);
  return reply.value;
}

/** Popup trong trang gọi các hàm này; việc thật diễn ra ở phần nền, nơi có kho từ và từ điển. */
export const remoteApi = {
  ...Object.fromEntries(API_METHODS.map((method) => [method, (...args: unknown[]) => ask({ type: 'api', method, args })])),
  translator: {
    state: () => ask<TranslatorState>({ type: 'translator-state' }),
    translate: (text: string) => ask<string>({ type: 'translate', text }),
  },
} as PopupApi;
