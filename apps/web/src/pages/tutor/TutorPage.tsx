import { useAi } from '../../app/data.tsx';
import { Link } from '../../app/router.tsx';
import { useShot } from '../../sea/index.ts';
import { ChatTab } from './ChatTab.tsx';
import { SentenceTab } from './SentenceTab.tsx';
import { StoryTab } from './StoryTab.tsx';
import './tutor.css';

const TABS = [
  { id: '', to: '/gia-su', label: 'Đọc truyện' },
  { id: 'dat-cau', to: '/gia-su/dat-cau', label: 'Đặt câu' },
  { id: 'tro-chuyen', to: '/gia-su/tro-chuyen', label: 'Trò chuyện' },
] as const;

export default function TutorPage({ tab = '' }: { tab?: string | undefined }) {
  useShot('tutor');
  const hasAi = useAi();
  if (hasAi === null) return null;
  return (
    <div className="page tutor">
      <header className="tutor-head">
        <h1>Gia sư</h1>
        <nav className="tabs" aria-label="Các cách luyện">
          {TABS.map((t) => (
            <Link key={t.id} to={t.to} {...(t.id === tab ? { 'aria-current': 'page' as const } : {})}>
              {t.label}
            </Link>
          ))}
        </nav>
      </header>
      {tab === 'dat-cau' ? <SentenceTab ai={hasAi} /> : tab === 'tro-chuyen' ? <ChatTab ai={hasAi} /> : <StoryTab ai={hasAi} />}
    </div>
  );
}
