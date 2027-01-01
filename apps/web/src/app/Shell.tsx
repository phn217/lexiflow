import { type FormEvent, type ReactNode, useEffect, useRef } from 'react';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { Wordmark } from '../ui/Logo.tsx';
import { Clock, Sun } from './Clock.tsx';
import { lookupFrom } from './popup.ts';
import { Link, useRoute } from './router.tsx';
import { useSync } from './sync.ts';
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
  // Mở một từ thì kho từ đứng yên, mở một bài thì là sang trang mới.
  const page = section === 'doc' ? parts.join('/') : section;
  useEffect(() => void window.scrollTo(0, 0), [page]);

  // Lúc ôn thì cất hết thanh điều hướng, trang ôn có thanh riêng.
  const reviewing = section === 'on';
  return (
    <>
      {!reviewing && (
        <>
          <a className="skip" href="#noi-dung" onClick={(e) => (e.preventDefault(), main.current?.focus())}>
            Tới nội dung chính
          </a>
          <header className="top">
            <div className="deck">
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
            </div>
            <QuickLookup />
            <Clock />
            <Link to="/cai-dat" className="gear" aria-label="Cài đặt" title="Cài đặt" aria-current={section === 'cai-dat' ? 'page' : undefined}>
              <Icon name="gear" />
              <SyncDot />
            </Link>
          </header>
        </>
      )}
      <Sun />
      <main id="noi-dung" key={page} ref={main} className="on-water" tabIndex={-1}>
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

function SyncDot() {
  const state = useSync();
  if (state.phase !== 'failed') return null;
  return <span className="sync-alert" title={`Chưa đồng bộ được: ${state.message}`} />;
}
