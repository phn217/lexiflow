import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef } from 'react';
import { Link } from '../../app/router.tsx';
import { db } from '../../app/services.ts';
import { sea } from '../../sea/index.ts';
import { paintReef } from '../../sea/reef.ts';
import { percent } from '../../ui/words.tsx';

const progressText = (progress: number) => (progress > 0.97 ? 'đọc xong' : progress > 0.02 ? `đọc tới ${percent(progress)}` : 'chưa đọc');

/** Đáy trang Hôm nay: rạn san hô và mấy bài đang đọc dở. */
export function SeaFloor() {
  const docs = useLiveQuery(() => db.docs.orderBy('openedAt').reverse().limit(4).toArray());
  const reef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const paint = () => paintReef(reef.current!);
    paint();
    return sea.onResize(paint);
  }, []);
  const [last, ...others] = docs ?? [];
  return (
    <footer className="floor">
      <canvas ref={reef} aria-hidden="true" />
      {docs && (
        <div>
          <p>{last ? 'Bài mở gần nhất' : 'Chưa có bài đọc nào'}</p>
          <h2 {...(last ? { lang: 'en' } : {})}>{last?.title ?? 'Dán một bài hoặc mở tệp PDF'}</h2>
          <p>{last ? `Bạn ${progressText(last.progress)}.` : 'Mực sẽ cho biết nên học trước từ nào để đọc trôi.'}</p>
          <p className="floor-actions">
            <Link to={last ? `/doc/${last.id}` : '/doc'} className="btn btn-main">
              {last ? 'Đọc tiếp' : 'Mở bài đọc'}
            </Link>
            <button type="button" className="btn" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              Ngoi lên mặt nước
            </button>
          </p>
          {others.length > 0 && (
            <ul>
              {others.map((d) => (
                <li key={d.id}>
                  <Link to={`/doc/${d.id}`}>{d.title}</Link> <span className="soft">{progressText(d.progress)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </footer>
  );
}
