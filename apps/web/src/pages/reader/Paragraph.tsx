import { splitSentences } from '@lexiflow/core';
import { planTranslation, translate, type TranslationSource } from '@lexiflow/popup';
import { memo, useEffect, useRef } from 'react';
import { useAi, useData } from '../../app/data.tsx';
import { popupApi } from '../../app/popup.ts';
import { Link } from '../../app/router.tsx';
import { ai } from '../../app/services.ts';
import { useAsync } from '../../ui/useAsync.ts';

type Help = { by: 'ai'; simple: string; vietnamese: string } | { by: TranslationSource; vietnamese: string } | { by: 'none' };

/** Một đoạn của bài, kèm nút xin trợ giúp khi đoạn đó khó quá. */
export const Paragraph = memo(function Paragraph({ text, onChange }: { text: string; onChange(): void }) {
  const hasAi = useAi();
  const { device, preferences } = useData();
  const { state, run, reset } = useAsync(async (): Promise<Help> => {
    if (hasAi) return { by: 'ai', ...(await ai.simplify({ passage: text.slice(0, 3000), level: preferences.level })) };
    const plan = await planTranslation(device.onlineTranslate);
    if (plan === 'none') return { by: 'none' };
    const source = plan === 'online' ? 'online' : 'device';
    return { by: source, vietnamese: source === 'device' ? await translate(text, source, popupApi) : await translateInParts(text) };
  });
  const notify = useRef(onChange);
  notify.current = onChange;
  useEffect(() => notify.current(), [state.step]);

  return (
    <div className="paragraph">
      <p>{text}</p>
      {state.step === 'idle' && text.length > 60 && (
        <button type="button" className="paragraph-help" lang="vi" onClick={() => void run()}>
          {hasAi ? 'Viết dễ hơn' : 'Dịch đoạn này'}
        </button>
      )}
      {state.step === 'loading' && <p className="help soft" lang="vi" role="status">{hasAi ? 'AI đang viết lại…' : 'Đang dịch…'}</p>}
      {state.step === 'failed' && <p className="help error" lang="vi" role="alert">{state.message}</p>}
      {state.step === 'done' && (
        <div className="help">
          {state.value.by === 'none' ? (
            <p lang="vi">
              Trình duyệt này không có bộ dịch sẵn. <Link to="/cai-dat" query={{ muc: 'dich' }}>Bật dịch trực tuyến hoặc nối AI</Link>
            </p>
          ) : (
            <>
              {'simple' in state.value && <p>{state.value.simple}</p>}
              <p lang="vi">{state.value.vietnamese}</p>
              <p className="origin" lang="vi">
                {state.value.by === 'ai' ? 'AI viết lại và dịch' : state.value.by === 'device' ? 'Máy dịch, chạy ngay trên máy bạn' : 'Máy dịch của MyMemory'}{' '}
                <button type="button" className="link" onClick={reset}>
                  Ẩn đi
                </button>
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
});

/** Dịch vụ trực tuyến giới hạn 500 ký tự mỗi lần, nên gửi từng cụm vài câu. */
async function translateInParts(text: string): Promise<string> {
  const parts: string[] = [];
  for (const sentence of splitSentences(text)) {
    if (parts.length && parts.at(-1)!.length + sentence.length < 440) parts[parts.length - 1] += ` ${sentence}`;
    else parts.push(sentence);
  }
  const out: string[] = [];
  for (const part of parts) out.push(await translate(part, 'online', popupApi));
  return out.join(' ');
}
