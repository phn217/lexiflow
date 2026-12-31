import { planTranslation, translate, type TranslationPlan } from '@lexiflow/popup';
import { useEffect, useState } from 'react';
import { popupApi } from '../../app/popup.ts';
import { useAsync } from '../../ui/useAsync.ts';

const ABOUT = 'Để dịch cả câu ngay trên máy, không gửi câu đi đâu. Tải một lần, dùng được ở mọi trang và cả khi mất mạng.';

/** Bộ dịch chạy ngay trong Chrome. Chrome chỉ cho tải lần đầu khi người dùng tự bấm. */
function useDeviceTranslator() {
  const [plan, setPlan] = useState<TranslationPlan | null>(null);
  const [progress, setProgress] = useState(0);
  const { state, run } = useAsync(async () => {
    await translate('Hello.', 'device', popupApi, setProgress);
    setPlan('device');
  });
  useEffect(() => void planTranslation(false).then(setPlan), []);
  const busy = state.step === 'loading';
  return { plan, download: () => void run(), busy, label: busy ? `Đang tải ${Math.round(progress * 100)}%` : 'Tải bộ dịch của Chrome', failed: state.step === 'failed' };
}

const FAILED = 'Chrome chưa tải được bộ dịch. Kiểm tra mạng và dung lượng trống rồi thử lại.';

export function DeviceTranslator() {
  const { plan, download, busy, label, failed } = useDeviceTranslator();
  if (plan === null) return null;
  if (plan === 'device') return <p>Trình duyệt này tự dịch được cả câu, ngay trên máy, không gửi đi đâu.</p>;
  if (plan === 'none') return <p className="soft">Trình duyệt này không có bộ dịch sẵn. Chrome trên máy tính từ bản 138 thì có.</p>;
  return (
    <div className="stack">
      <p>{ABOUT}</p>
      <div>
        <button type="button" className="btn" disabled={busy} onClick={download}>
          {label}
        </button>
      </div>
      {failed && <p className="error" role="alert">{FAILED}</p>}
    </div>
  );
}

/** Cùng việc đó, trình bày như một bước ở màn hình lần đầu mở. Không cần tải thì không hiện. */
export function TranslatorStep() {
  const { plan, download, busy, label, failed } = useDeviceTranslator();
  const [asked, setAsked] = useState(false);
  if (plan !== 'ask' && !asked) return null;
  return (
    <li>
      {plan === 'device' ? (
        <strong>Đã có bộ dịch</strong>
      ) : (
        <button type="button" className="link" disabled={busy} onClick={() => (setAsked(true), download())}>
          {label}
        </button>
      )}
      <span role={failed ? 'alert' : undefined}>{failed ? FAILED : ABOUT}</span>
    </li>
  );
}
