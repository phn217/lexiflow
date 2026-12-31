import { type DeviceSettings, type Preferences, setDevice, setPreferences } from '@lexiflow/store';
import { useEffect, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { db } from '../../app/services.ts';

/** Nút gạt đổi ngay khi bấm, không đợi ghi xong vào cơ sở dữ liệu rồi mới đổi. */
function useInstant<T extends object>(saved: T, save: (patch: Partial<T>) => Promise<unknown>): [T, (patch: Partial<T>) => void] {
  const [pending, setPending] = useState<Partial<T>>({});
  useEffect(() => setPending({}), [saved]);
  return [
    { ...saved, ...pending },
    (patch) => {
      setPending((before) => ({ ...before, ...patch }));
      void save(patch);
    },
  ];
}

export const useDevice = () => useInstant<DeviceSettings>(useData().device, (patch) => setDevice(db, patch));
export const usePreferences = () => useInstant<Preferences>(useData().preferences, (patch) => setPreferences(db, patch));
