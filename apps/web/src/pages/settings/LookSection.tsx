import type { DeviceSettings } from '@lexiflow/store';
import { useDevice } from './useSettings.ts';

const THEMES: [DeviceSettings['theme'], string][] = [['system', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']];

export function LookSection() {
  const [device, change] = useDevice();
  return (
    <fieldset className="choices">
      <legend className="sr-only">Màu nền</legend>
      {THEMES.map(([value, label]) => (
        <label key={value} className="check">
          <input type="radio" name="theme" checked={device.theme === value} onChange={() => change({ theme: value })} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
