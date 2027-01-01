import { BRAND } from '@lexiflow/core';
import { lazy, type ReactNode, Suspense, useEffect } from 'react';
import { DataProvider, useData } from './app/data.tsx';
import { applySea } from './app/hour.ts';
import { Link, useRoute } from './app/router.tsx';
import { Shell } from './app/Shell.tsx';
import { LibraryPage } from './pages/library/LibraryPage.tsx';
import { ReviewPage } from './pages/review/ReviewPage.tsx';
import { TodayPage } from './pages/today/TodayPage.tsx';
import { sea } from './sea/index.ts';
import { Guard } from './ui/Guard.tsx';

const GraphPage = lazy(() => import('./pages/graph/GraphPage.tsx'));
const PlacementPage = lazy(() => import('./pages/placement/PlacementPage.tsx'));
const ReaderHome = lazy(() => import('./pages/reader/ReaderHome.tsx'));
const ReaderPage = lazy(() => import('./pages/reader/ReaderPage.tsx'));
const RecapPage = lazy(() => import('./pages/recap/RecapPage.tsx'));
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage.tsx'));
const TutorPage = lazy(() => import('./pages/tutor/TutorPage.tsx'));

export function App() {
  return (
    <DataProvider>
      <SeaSettings />
      <Shell>
        <Suspense fallback={<Waiting />}>
          <Pages />
        </Suspense>
      </Shell>
    </DataProvider>
  );
}

function Pages() {
  const { parts, query } = useRoute();
  const [section = '', id] = parts;
  const [title, page]: [string, ReactNode] = (() => {
    switch (section) {
      case '':
        return ['Hôm nay', <TodayPage />];
      case 'kho':
        return ['Kho từ', <LibraryPage selected={id} />];
      case 'on':
        return ['Ôn', <ReviewPage key={query.toString()} />];
      case 'doc':
        return ['Đọc', id ? <ReaderPage key={id} id={id} /> : <ReaderHome />];
      case 'ban-do':
        return ['Bản đồ từ', <GraphPage />];
      case 'gia-su':
        return ['Gia sư', <TutorPage tab={id} />];
      case 'thang':
        return ['Tháng của bạn', <RecapPage month={id} />];
      case 'do-von-tu':
        return ['Đo vốn từ', <PlacementPage />];
      case 'cai-dat':
        return ['Cài đặt', <SettingsPage />];
      default:
        return ['Không tìm thấy', <NotFound />];
    }
  })();
  useEffect(() => {
    document.title = `${title} | ${BRAND.name}`;
  }, [title]);
  const { ready } = useData();
  // Trong kho thì đổi từ chỉ đổi khung chi tiết, danh sách đứng yên.
  return ready ? <Guard key={section === 'kho' ? section : parts.join('/')}>{page}</Guard> : <Waiting />;
}

export function Waiting() {
  return (
    <div className="page waiting" role="status" aria-label="Đang mở kho từ">
      <i style={{ width: '38%', height: 38 }} />
      <i style={{ width: '92%' }} />
      <i style={{ width: '81%' }} />
      <i style={{ width: '64%' }} />
    </div>
  );
}

function NotFound() {
  return (
    <div className="page">
      <h1>Không có trang này</h1>
      <p className="lede">Đường dẫn có thể đã cũ hoặc gõ thiếu.</p>
      <p>
        <Link to="/">Về trang Hôm nay</Link>
      </p>
    </div>
  );
}

/** Đưa cài đặt của máy và số từ trong kho xuống cảnh biển. */
function SeaSettings() {
  const { ready, now, words, device } = useData();
  const { hour, motion } = device;
  // Theo giờ thật thì trời đổi theo từng phút, còn chọn giờ cố định thì thôi.
  const minute = hour === null ? now : 0;
  useEffect(() => {
    if (ready) applySea({ hour, motion });
  }, [ready, hour, motion, minute]);
  useEffect(() => {
    if (!ready) return;
    sea.boat.name = `${BRAND.name.toUpperCase()} ${String(words.length).padStart(4, '0')}`;
    sea.wake();
  }, [ready, words.length]);
  return null;
}
