import type { DeviceSettings } from '@lexiflow/store';
import { HourPicker } from '../../app/Clock.tsx';
import { IN_EXTENSION } from '../../app/services.ts';
import { useDevice } from './useSettings.ts';

const THEMES: [DeviceSettings['theme'], string][] = [['system', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']];

export function LookSection() {
  const [device, change] = useDevice();
  return (
    <div className="stack">
      <HourPicker />
      <label className="check">
        <input type="checkbox" checked={device.motion} onChange={(e) => change({ motion: e.target.checked })} />
        <span>
          Biển chuyển động
          <small className="soft block">Tắt thì sóng, thuyền và đàn mực đứng yên, đỡ tốn pin. Máy nào đặt giảm chuyển động, hoặc vẽ không kịp, thì biển tự đứng yên.</small>
        </span>
      </label>
      {IN_EXTENSION && (
        <fieldset className="choices">
          <legend>Khung tra trên các trang web</legend>
          {THEMES.map(([value, label]) => (
            <label key={value} className="check">
              <input type="radio" name="theme" checked={device.theme === value} onChange={() => change({ theme: value })} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
