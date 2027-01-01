/** Giờ trên biển: đổi giờ là đổi cả màu trời, màu nước, lẫn khung sáng hay khung tối. */
import { DEFAULT_DEVICE, type DeviceSettings, setDevice } from '@lexiflow/store';
import { useSyncExternalStore } from 'react';
import { css, realHour, skyTones } from '../sea/day.ts';
import { sea } from '../sea/index.ts';
import { db } from './services.ts';

type SeaSettings = Pick<DeviceSettings, 'hour' | 'motion'>;

const KEY = 'lexiflow-sea';
const OPENED = 'lexiflow-opened';
const listeners = new Set<() => void>();
let glide = 0;
let saving: ReturnType<typeof setTimeout> | undefined;
let opening = false;

function setHour(hour: number): void {
  sea.setHour(hour);
  const { day } = sea;
  const root = document.documentElement;
  // Chữ nằm trên trời đổi màu theo độ sáng của trời, trời cao và trời sát chân trời tính riêng.
  Object.assign(root.dataset, { panel: day.night ? 'dark' : 'light', ...skyTones(day) });
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', css(day.sky[0]!));
  for (const notify of listeners) notify();
}

function glideTo(hour: number, length: number): void {
  cancelAnimationFrame(glide);
  const from = sea.day.hour;
  if (!sea.moving || Math.abs(hour - from) < 0.05) return setHour(hour);
  const begin = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - begin) / length);
    setHour(from + (hour - from) * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2));
    if (t < 1) glide = requestAnimationFrame(step);
  };
  glide = requestAnimationFrame(step);
}

/** Đang kéo mặt trời hay thanh trượt: trời đổi ngay, ngừng tay mới lưu lại. */
export function dragHour(hour: number): void {
  cancelAnimationFrame(glide);
  setHour(hour);
  clearTimeout(saving);
  saving = setTimeout(() => void setDevice(db, { hour: sea.day.hour }), 400);
}

/** Đưa cảnh biển về đúng cài đặt của máy. */
export function applySea({ hour, motion }: SeaSettings): void {
  localStorage.setItem(KEY, JSON.stringify({ hour, motion }));
  sea.allowMotion(motion);
  glideTo(hour ?? realHour(), opening ? 3000 : 1500);
  opening = false;
}

/** Bản sao trong localStorage để trời đúng màu ngay từ khung hình đầu, trước khi đọc xong cơ sở dữ liệu. */
export function applySavedSea(): void {
  const { hour, motion }: SeaSettings = { ...DEFAULT_DEVICE, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SeaSettings>) };
  sea.allowMotion(motion);
  // Mới mở app mà vẫn để giờ sẵn có thì mặt trời ngả dần xuống trong lúc trang hiện ra.
  opening = hour === DEFAULT_DEVICE.hour && sea.moving && !sessionStorage.getItem(OPENED);
  sessionStorage.setItem(OPENED, '1');
  setHour(opening ? 15.2 : (hour ?? realHour()));
}

/** Giờ đang hiện, chạy theo từng nấc khi kéo. */
export function useHour(): number {
  return useSyncExternalStore((notify) => (listeners.add(notify), () => listeners.delete(notify)), () => sea.day.hour);
}
