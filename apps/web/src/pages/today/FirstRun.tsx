import { useEffect, useMemo } from 'react';
import { useData } from '../../app/data.tsx';
import { setPage } from '../../app/popup.ts';
import { Link } from '../../app/router.tsx';
import { IN_EXTENSION } from '../../app/services.ts';
import { type Role, useActors, useSeaSize, useShot } from '../../sea/index.ts';
import { SHOTS } from '../../sea/shots.ts';
import { Readable } from '../../ui/Readable.tsx';
import { squidOf } from '../../ui/Squid.tsx';
import { TranslatorStep } from '../settings/DeviceTranslator.tsx';
import { ExtensionAccess } from '../settings/ExtensionAccess.tsx';
import { aroundLure, lureOf } from './layout.ts';
import './today.css';

const SAMPLE =
  'Most people give up on a difficult article long before they run out of interest. The trick is not to look up every unfamiliar word, but to notice the few that keep coming back, and let them sink in.';

/** Lần đầu mở: không giới thiệu bằng lời, cho bấm thử ngay vào một đoạn văn thật. */
export function FirstRun() {
  const { words } = useData();
  useShot('first');
  useActors(useCaught());
  useEffect(() => setPage({ title: 'Đoạn đọc thử', url: '' }), []);
  return (
    <div className="page first-run">
      <div className="headline">
        <h1>Bấm vào một từ bạn chưa chắc nghĩa</h1>
      </div>
      <div className="panel first-paper">
        <Readable className="first-text">
          <p>{SAMPLE}</p>
        </Readable>
        <p className="first-hint" role="status">
          {words.length === 0 ? (
            'Mực đọc cả câu để chọn nghĩa. Thử bấm vào “up” hoặc “sink” xem nó có nhận ra cả cụm không.'
          ) : (
            <>
              Đã có {words.length} từ trong kho, kèm đúng câu bạn gặp. <Link to="/on">Ôn thử luôn</Link>
            </>
          )}
        </p>
      </div>

      <h2>Để Mực hiểu bạn hơn</h2>
      <ul className="first-steps">
        <li>
          <Link to="/do-von-tu">Đo vốn từ trong 1 phút</Link>
          <span>Từ đó Mực biết một bài có vừa sức không và nên học trước từ nào.</span>
        </li>
        {IN_EXTENSION ? (
          <li>
            <ExtensionAccess />
          </li>
        ) : (
          <li>
            <Link to="/cai-dat" query={{ muc: 'tien-ich' }}>Cài tiện ích cho Chrome</Link>
            <span>Bấm đúp vào từ trên bất kỳ trang web nào là tra và lưu được, khỏi chuyển thẻ.</span>
          </li>
        )}
        <TranslatorStep />
        <li>
          <Link to="/doc">Mở một bài của bạn</Link>
          <span>Dán văn bản hoặc chọn tệp PDF. Tệp chỉ nằm trên máy này.</span>
        </li>
        <li>
          <Link to="/kho" query={{ nhap: 1 }}>Mang từ cũ vào</Link>
          <span>Nhập danh sách từ Excel, Google Sheets, Anki hoặc Quizlet.</span>
        </li>
      </ul>
    </div>
  );
}

/** Từ vừa lưu hoá thành con mực, bơi tới que sáng ở cuối dây câu. */
function useCaught(): Role[] {
  const { words } = useData();
  const { w, h } = useSeaSize();
  return useMemo(() => {
    const lure = lureOf(SHOTS.first({ w, h }));
    const caught = words.toSorted((a, b) => a.createdAt - b.createdAt).slice(0, 8);
    return caught.map((word, i) => ({ ...squidOf(word), key: word.id, size: w < 760 ? 38 : 46, delay: 0.2, show: true, home: aroundLure(lure, i, Math.max(3, caught.length)) }));
  }, [words, w, h]);
}
