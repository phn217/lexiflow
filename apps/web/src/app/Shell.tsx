import { type FormEvent, type ReactNode, useEffect, useRef } from 'react';
import { setDevice } from '@lexiflow/store';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { Wordmark } from '../ui/Logo.tsx';
import { useData } from './data.tsx';
import { lookupFrom } from './popup.ts';
import { Link, useRoute } from './router.tsx';
import { db } from './services.ts';
import { useSync } from './sync.ts';
import { isDark } from './theme.ts';
import { Toaster } from './toast.tsx';

const TABS: readonly { to: string; key: string; label: string; icon: IconName }[] = [
  { to: '/', key: '', label: 'Hôm nay', icon: 'today' },
  { to: '/kho', key: 'kho', label: 'Kho từ', icon: 'words' },
  { to: '/doc', key: 'doc', label: 'Đọc', icon: 'read' },
  { to: '/ban-do', key: 'ban-do', label: 'Bản đồ', icon: 'map' },
  { to: '/gia-su', key: 'gia-su', label: 'Gia sư', icon: 'tutor' },
];

export function Shell({ children }: { children: ReactNode }) {
  const { parts } = useRoute();
  const section = parts[0] ?? '';
  const main = useRef<HTMLElement>(null);
  useEffect(() => void window.scrollTo(0, 0), [section]);

  if (section === 'on') {
    return (
      <>
        {children}
        <Toaster />
      </>
    );
  }
  return (
    <>
      <a className="skip" href="#noi-dung" onClick={(e) => (e.preventDefault(), main.current?.focus())}>
        Tới nội dung chính
      </a>
      <header className="top">
        <Link to="/" className="brand" aria-label="Mực, về trang Hôm nay">
          <Wordmark />
        </Link>
        <nav aria-label="Các mục chính">
          {TABS.map((tab) => (
            <Link key={tab.key} to={tab.to} aria-current={section === tab.key ? 'page' : undefined}>
              <Icon name={tab.icon} />
              <span>{tab.label}</span>
            </Link>
          ))}
        </nav>
        <QuickLookup />
        <ThemeButton />
        <Link to="/cai-dat" className="icon-btn" aria-label="Cài đặt" title="Cài đặt" aria-current={section === 'cai-dat' ? 'page' : undefined}>
          <Icon name="gear" />
          <SyncDot />
        </Link>
      </header>
      <main id="noi-dung" ref={main} tabIndex={-1}>
        {children}
      </main>
      <Toaster />
    </>
  );
}

function QuickLookup() {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focus = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', focus);
    return () => document.removeEventListener('keydown', focus);
  }, []);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = input.current!.value.trim();
    if (text) lookupFrom(input.current!, text);
  };
  return (
    <form className="quick" role="search" onSubmit={submit}>
      <Icon name="search" />
      <input ref={input} type="search" placeholder="Tra từ" aria-label="Tra một từ hoặc cụm từ tiếng Anh" enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellCheck={false} />
      <kbd aria-hidden="true">/</kbd>
    </form>
  );
}

function ThemeButton() {
  const { device } = useData();
  const dark = isDark(device.theme);
  const label = dark ? 'Bật đèn (giao diện sáng)' : 'Tắt đèn (giao diện tối)';
  return (
    <button type="button" className={`icon-btn lamp${dark ? '' : ' lamp-on'}`} aria-label={label} title={label} onClick={() => void setDevice(db, { theme: dark ? 'light' : 'dark' })}>
      <Icon name="lamp" />
    </button>
  );
}

function SyncDot() {
  const state = useSync();
  if (state.phase !== 'failed') return null;
  return <span className="sync-alert" title={`Chưa đồng bộ được: ${state.message}`} />;
}
