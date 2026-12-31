import { pickVoice, speak, voices } from '@lexiflow/popup';
import { useEffect, useState } from 'react';
import { DeviceTranslator } from './DeviceTranslator.tsx';
import { useDevice } from './useSettings.ts';

const ACCENTS = [['en-US', 'Anh Mỹ'], ['en-GB', 'Anh Anh']] as const;

/** Không phải máy nào cũng có giọng đã chọn. Nói rõ khi phải đọc bằng giọng khác, hoặc khi chữ phải gửi đi mới đọc được. */
function voiceNote(list: readonly SpeechSynthesisVoice[], accent: string): string {
  const voice = pickVoice(list, accent);
  if (!voice) return 'Trình duyệt này không có giọng đọc tiếng Anh nào.';
  return [
    voice.lang.replace('_', '-') !== accent && `Máy này không có giọng ${ACCENTS.find(([value]) => value === accent)?.[1]} nên đang đọc bằng một giọng tiếng Anh khác.`,
    !voice.localService && 'Giọng này đọc qua mạng: từ cần nghe được gửi tới Google hoặc Microsoft.',
  ].filter(Boolean).join(' ');
}

export function LookupSection() {
  const [device, change] = useDevice();
  const [note, setNote] = useState('');
  useEffect(() => void voices().then((list) => setNote(voiceNote(list, device.accent))), [device.accent]);
  return (
    <div className="stack">
      <DeviceTranslator />
      <label className="check">
        <input type="checkbox" checked={device.onlineTranslate} onChange={(e) => change({ onlineTranslate: e.target.checked })} />
        <span>
          Dịch câu bằng dịch vụ trực tuyến khi trình duyệt không tự dịch được
          <small className="soft block">Câu bạn tra được gửi tới MyMemory, một dịch vụ dịch miễn phí của bên thứ ba. Mặc định tắt.</small>
        </span>
      </label>
      <fieldset className="choices">
        <legend>Giọng đọc</legend>
        {ACCENTS.map(([value, label]) => (
          <label key={value} className="check">
            <input type="radio" name="accent" checked={device.accent === value} onChange={() => (change({ accent: value }), void speak('water', value))} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      {note && <p className="soft" role="status">{note}</p>}
    </div>
  );
}
