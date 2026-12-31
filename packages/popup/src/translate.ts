import type { PopupApi, TranslatorState } from '@lexiflow/store';

interface TranslatorInstance {
  translate(text: string): Promise<string>;
}
interface TranslatorStatic {
  availability(pair: { sourceLanguage: string; targetLanguage: string }): Promise<TranslatorState>;
  create(options: { sourceLanguage: string; targetLanguage: string; monitor?(m: EventTarget): void }): Promise<TranslatorInstance>;
}

const PAIR = { sourceLanguage: 'en', targetLanguage: 'vi' };
const native = (): TranslatorStatic | undefined => (globalThis as { Translator?: TranslatorStatic }).Translator;

let instance: Promise<TranslatorInstance> | null = null;

/** Bộ dịch ngay trong trang (hoặc service worker) đang chạy đoạn mã này. */
export async function translatorState(): Promise<TranslatorState> {
  // Trang không cho phép dùng bộ dịch (iframe, trang http) thì báo lỗi: coi như không có.
  return (await native()?.availability(PAIR).catch(() => undefined)) ?? 'unavailable';
}

export function translateHere(text: string, onProgress?: (ratio: number) => void): Promise<string> {
  instance ??= native()!
    .create({
      ...PAIR,
      monitor(m) {
        m.addEventListener('downloadprogress', (e) => onProgress?.((e as ProgressEvent).loaded));
      },
    })
    .catch((error) => {
      instance = null;
      throw error;
    });
  return instance.then((translator) => translator.translate(text));
}

export type TranslationSource = 'device' | 'online';
/** `ask`: trình duyệt có bộ dịch nhưng cần người dùng bấm để tải lần đầu. */
export type TranslationPlan = TranslationSource | 'ask' | 'none';

/**
 * Ưu tiên bộ dịch chạy ngay trong Chrome (từ bản 138): miễn phí và câu không rời khỏi máy.
 * Chỉ dùng dịch vụ trực tuyến khi người dùng đã bật.
 */
export async function planTranslation(allowOnline: boolean, api?: Pick<PopupApi, 'translator'>): Promise<TranslationPlan> {
  const states = [await api?.translator?.state().catch(() => undefined), await translatorState()];
  if (states.includes('available')) return 'device';
  if (allowOnline) return 'online';
  return states[1] === 'unavailable' ? 'none' : 'ask';
}

export async function translate(text: string, source: TranslationSource, api: Pick<PopupApi, 'translateOnline' | 'translator'>, onProgress?: (ratio: number) => void): Promise<string> {
  if (source === 'online') return api.translateOnline(text);
  if ((await api.translator?.state().catch(() => undefined)) === 'available') return api.translator!.translate(text);
  return translateHere(text, onProgress);
}
