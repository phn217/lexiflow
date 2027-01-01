import { BRAND } from '@lexiflow/core';
import { type ReactNode, useEffect, useState } from 'react';
import { useRoute } from '../../app/router.tsx';
import { IN_EXTENSION } from '../../app/services.ts';
import { sea, useShot } from '../../sea/index.ts';
import { AboutSection } from './AboutSection.tsx';
import { AiSection } from './AiSection.tsx';
import { DataSection } from './DataSection.tsx';
import { ExtensionSection } from './ExtensionSection.tsx';
import { LookSection } from './LookSection.tsx';
import { LookupSection } from './LookupSection.tsx';
import './settings.css';
import { StudySection } from './StudySection.tsx';
import { SyncSection } from './SyncSection.tsx';

interface Section {
  id: string;
  title: string;
  about?: string;
  body: ReactNode;
}

export default function SettingsPage() {
  useShot('deep');
  const { query } = useRoute();
  const code = query.get('ma') ?? '';
  const target = query.get('muc') ?? (code ? 'dong-bo' : '');
  useEffect(() => {
    if (target) document.getElementById(target)?.scrollIntoView({ block: 'start' });
  }, [target]);
  const sections: Section[] = [
    { id: 'hoc', title: 'Học', about: 'Đi theo tài khoản, đổi ở máy này thì máy kia cũng đổi.', body: <StudySection /> },
    { id: 'dich', title: 'Tra từ và dịch', about: 'Riêng cho máy này.', body: <LookupSection /> },
    { id: 'giao-dien', title: 'Giao diện', about: 'Giờ nào thì biển màu ấy. Kéo thẳng mặt trời ở trang Hôm nay cũng được.', body: <LookSection /> },
    { id: 'dong-bo', title: 'Đồng bộ', about: 'Mực dùng được trọn vẹn trên một máy mà không cần máy chủ. Đồng bộ là để mang kho từ sang máy khác.', body: <SyncSection code={code} /> },
    { id: 'ai', title: 'AI', about: 'Từ điển, lịch ôn và gỡ bài đều chạy trên máy bạn. AI chỉ thêm phần giải thích sâu, truyện và gia sư.', body: <AiSection /> },
    { id: 'tien-ich', title: IN_EXTENSION ? 'Trên các trang web' : 'Tiện ích cho Chrome', about: 'Tra và lưu từ ngay trên trang đang đọc.', body: <ExtensionSection /> },
    { id: 'du-lieu', title: 'Dữ liệu', about: 'Mọi thứ nằm trong trình duyệt của bạn. Xoá dữ liệu trình duyệt là mất, nên thỉnh thoảng tải một bản sao lưu.', body: <DataSection /> },
    { id: 've-muc', title: `Về ${BRAND.name}`, body: <AboutSection /> },
  ];
  return (
    <div className="page settings">
      <header className="settings-head">
        <h1>Cài đặt</h1>
        <Contents sections={sections} />
      </header>
      <div className="settings-list">
        {sections.map(({ id, title, about, body }) => (
          <section key={id} id={id} className="panel setting">
            <h2>{title}</h2>
            {about && <p className="soft">{about}</p>}
            <div className="setting-body">{body}</div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Mục lục đứng yên bên cạnh, mục đang đọc thì sáng lên. */
function Contents({ sections }: { sections: readonly Section[] }) {
  const [reading, setReading] = useState(sections[0]!.id);
  const ids = sections.map((s) => s.id).join();
  useEffect(() => {
    const find = () => {
      const all = ids.split(',');
      // Mục cuối ngắn nên không bao giờ lên tới đầu màn hình: cuộn hết trang thì coi như đang đọc nó.
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      const passed = all.filter((id) => document.getElementById(id)!.getBoundingClientRect().top < innerHeight * 0.3);
      setReading((atEnd ? all : passed).at(-1) ?? all[0]!);
    };
    const grown = new ResizeObserver(find);
    grown.observe(document.body);
    window.addEventListener('scroll', find, { passive: true });
    return () => {
      grown.disconnect();
      window.removeEventListener('scroll', find);
    };
  }, [ids]);
  const jump = (id: string) => document.getElementById(id)!.scrollIntoView({ block: 'start', behavior: sea.moving ? 'smooth' : 'instant' });
  return (
    <nav aria-label="Các mục cài đặt">
      {sections.map(({ id, title }) => (
        <button key={id} type="button" aria-current={reading === id || undefined} onClick={() => jump(id)}>
          {title}
        </button>
      ))}
    </nav>
  );
}
