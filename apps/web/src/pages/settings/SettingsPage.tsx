import { BRAND } from '@lexiflow/core';
import { type ReactNode, useEffect } from 'react';
import { useRoute } from '../../app/router.tsx';
import { IN_EXTENSION } from '../../app/services.ts';
import { AboutSection } from './AboutSection.tsx';
import { AiSection } from './AiSection.tsx';
import { DataSection } from './DataSection.tsx';
import { ExtensionSection } from './ExtensionSection.tsx';
import { LookSection } from './LookSection.tsx';
import { LookupSection } from './LookupSection.tsx';
import './settings.css';
import { StudySection } from './StudySection.tsx';
import { SyncSection } from './SyncSection.tsx';

export default function SettingsPage() {
  const { query } = useRoute();
  const target = query.get('muc') ?? (query.has('ma') ? 'dong-bo' : '');
  useEffect(() => {
    if (target) document.getElementById(target)?.scrollIntoView({ block: 'start' });
  }, [target]);
  return (
    <div className="page settings">
      <h1>Cài đặt</h1>
      <Section id="hoc" title="Học" about="Đi theo tài khoản, đổi ở máy này thì máy kia cũng đổi.">
        <StudySection />
      </Section>
      <Section id="dich" title="Tra từ và dịch" about="Riêng cho máy này.">
        <LookupSection />
      </Section>
      <Section id="giao-dien" title="Giao diện">
        <LookSection />
      </Section>
      <Section id="dong-bo" title="Đồng bộ" about="Mực dùng được trọn vẹn trên một máy mà không cần máy chủ. Đồng bộ là để mang kho từ sang máy khác.">
        <SyncSection code={query.get('ma') ?? ''} />
      </Section>
      <Section id="ai" title="AI" about="Từ điển, lịch ôn và gỡ bài đều chạy trên máy bạn. AI chỉ thêm phần giải thích sâu, truyện và gia sư.">
        <AiSection />
      </Section>
      <Section id="tien-ich" title={IN_EXTENSION ? 'Trên các trang web' : 'Tiện ích cho Chrome'} about="Tra và lưu từ ngay trên trang đang đọc.">
        <ExtensionSection />
      </Section>
      <Section id="du-lieu" title="Dữ liệu" about="Mọi thứ nằm trong trình duyệt của bạn. Xoá dữ liệu trình duyệt là mất, nên thỉnh thoảng tải một bản sao lưu.">
        <DataSection />
      </Section>
      <Section id="ve-muc" title={`Về ${BRAND.name}`}>
        <AboutSection />
      </Section>
    </div>
  );
}

function Section({ id, title, about, children }: { id: string; title: string; about?: string; children: ReactNode }) {
  return (
    <section id={id} className="setting">
      <div>
        <h2>{title}</h2>
        {about && <p className="soft">{about}</p>}
      </div>
      <div className="setting-body">{children}</div>
    </section>
  );
}
