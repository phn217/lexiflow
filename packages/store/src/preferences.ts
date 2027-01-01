import type { CefrLevel } from '@lexiflow/core';
import type { MucDatabase } from './db.ts';

/** Thiết lập đi theo người học, đồng bộ giữa các máy. */
export interface Preferences {
  dailyNew: number;
  vocabularySize: number;
  /** 0 = chưa làm bài đo vốn từ. */
  placementAt: number;
  level: CefrLevel;
}
export const DEFAULT_PREFERENCES: Preferences = { dailyNew: 10, vocabularySize: 3000, placementAt: 0, level: 'B1' };

/** Thiết lập riêng từng máy, không gửi đi đâu. */
export interface DeviceSettings {
  /** Khung tra và khung công cụ trên trang web khác. Trong app thì sáng tối theo giờ trên biển. */
  theme: 'system' | 'light' | 'dark';
  /** Giờ trên biển sau lưng app; null là theo đồng hồ thật. */
  hour: number | null;
  /** Cho biển, thuyền và mực chuyển động. */
  motion: boolean;
  /** Bấm đúp thì luôn mở ngay; bôi đen thì hiện nút nhỏ hoặc mở luôn. */
  selection: 'button' | 'instant' | 'off';
  highlight: boolean;
  disabledHosts: string[];
  /** Cho phép gửi câu tới MyMemory khi trình duyệt không có bộ dịch riêng. */
  onlineTranslate: boolean;
  accent: 'en-US' | 'en-GB';
  /** Hiện số từ đang chìm trên biểu tượng của extension. */
  badge: boolean;
}
export const DEFAULT_DEVICE: DeviceSettings = {
  theme: 'system', hour: 17.75, motion: true, selection: 'button', highlight: true, disabledHosts: [], onlineTranslate: false, accent: 'en-US', badge: true,
};

export async function getPreferences(db: MucDatabase): Promise<Preferences> {
  const row = await db.settings.get('preferences');
  return { ...DEFAULT_PREFERENCES, ...(row && !row.deleted ? (row.value as Partial<Preferences>) : {}) };
}

export async function setPreferences(db: MucDatabase, patch: Partial<Preferences>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const old = await db.settings.get('preferences');
    await db.settings.put({
      id: 'preferences',
      value: { ...(await getPreferences(db)), ...patch },
      updatedAt: Math.max(Date.now(), (old?.updatedAt ?? 0) + 1),
      deleted: 0,
      dirty: 1,
    });
  });
}

export async function getLocal<T>(db: MucDatabase, key: string, fallback: T): Promise<T> {
  return ((await db.local.get(key))?.value as T | undefined) ?? fallback;
}
export async function setLocal(db: MucDatabase, key: string, value: unknown): Promise<void> {
  if (value === null) await db.local.delete(key);
  else await db.local.put({ key, value });
}

export async function getDevice(db: MucDatabase): Promise<DeviceSettings> {
  const saved = await getLocal<Partial<DeviceSettings>>(db, 'device', {});
  // Bản cũ chưa có giờ trên biển: ai từng chọn giao diện tối thì mở app vào ban đêm.
  if (saved.theme === 'dark' && saved.hour === undefined) saved.hour = 21.5;
  return { ...DEFAULT_DEVICE, ...saved };
}
export async function setDevice(db: MucDatabase, patch: Partial<DeviceSettings>): Promise<void> {
  await db.transaction('rw', db.local, async () => setLocal(db, 'device', { ...(await getDevice(db)), ...patch }));
}

/** Mã máy ngẫu nhiên, chỉ dùng để hai máy không ghi đè số lần gặp từ của nhau. */
export async function deviceId(db: MucDatabase): Promise<string> {
  const id = await getLocal(db, 'deviceId', '');
  if (id) return id;
  const fresh = crypto.randomUUID().slice(0, 8);
  await setLocal(db, 'deviceId', fresh);
  return fresh;
}
