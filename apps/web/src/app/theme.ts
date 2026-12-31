import type { DeviceSettings } from '@lexiflow/store';

const KEY = 'lexiflow-theme';
type Theme = DeviceSettings['theme'];

const prefersDark = matchMedia('(prefers-color-scheme: dark)');

export function applyTheme(theme: Theme): void {
  document.documentElement.style.colorScheme = theme === 'system' ? 'light dark' : theme;
  localStorage.setItem(KEY, theme);
  paintBrowserBar();
}

/** Bản sao trong localStorage để màu đúng ngay từ khung hình đầu, trước khi đọc xong cơ sở dữ liệu. */
export function applySavedTheme(): void {
  const saved = localStorage.getItem(KEY);
  applyTheme(saved === 'light' || saved === 'dark' ? saved : 'system');
  prefersDark.addEventListener('change', paintBrowserBar);
}

export function isDark(theme: Theme): boolean {
  return theme === 'dark' || (theme === 'system' && prefersDark.matches);
}

function paintBrowserBar(): void {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cssColor('--paper'));
}

/** Đọc giá trị thật của một màu trong bảng màu, dùng khi vẽ lên canvas. */
export function cssColor(name: `--${string}`): string {
  const probe = document.createElement('span');
  probe.style.cssText = `color: var(${name}); display: none`;
  document.documentElement.append(probe);
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
}
