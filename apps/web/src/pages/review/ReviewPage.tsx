import { useEffect, useMemo } from 'react';
import { useData } from '../../app/data.tsx';
import { Link, navigate, useRoute } from '../../app/router.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { Choice, Cloze, Flashcard, TypeIt } from './exercises.tsx';
import './review.css';
import { Summary } from './Summary.tsx';
import { type ModeChoice, type Session, useSession } from './useSession.ts';

const MODES: Record<ModeChoice, string> = { mix: 'Trộn các dạng', flashcard: 'Lật thẻ', choice: 'Chọn nghĩa', cloze: 'Điền vào câu', type: 'Gõ từ' };

export function ReviewPage() {
  const { query } = useRoute();
  const { words } = useData();
  const ids = useMemo(() => query.get('tu')?.split('|').filter(Boolean) ?? null, [query]);
  const session = useSession(ids);
  const { queue, step, done } = session;

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input,select,textarea');
      if (e.key === 'Escape' && !typing) navigate('/');
      if (e.key.toLowerCase() === 'z' && !typing && !e.ctrlKey && !e.metaKey) void session.undo();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  });

  if (!session.ready) return null;
  const total = done.length + queue.length;
  return (
    <div className="review">
      <header className="review-top">
        <Link to="/" className="icon-btn" aria-label="Dừng ôn, về trang Hôm nay" title="Dừng ôn (Esc)">
          <Icon name="close" />
        </Link>
        <div className="ink-line" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done.length} aria-label="Tiến độ lượt ôn">
          <i style={{ width: `${total ? (done.length / total) * 100 : 0}%` }} />
        </div>
        <span className="soft num review-left">{queue.length > 0 && `còn ${queue.length}`}</span>
        <button type="button" className="icon-btn" disabled={!done.length} aria-label="Hoàn tác lần chấm vừa rồi" title="Hoàn tác (Z)" onClick={() => void session.undo()}>
          <Icon name="undo" />
        </button>
        <label>
          <span className="sr-only">Dạng bài</span>
          <select className="input review-mode" value={session.mode} onChange={(e) => void session.changeMode(e.target.value as ModeChoice)}>
            {Object.entries(MODES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </header>
      <main className="review-stage">
        {step ? <Stage key={`${step.id}-${done.length - (session.answer ? 1 : 0)}-${step.exercise.mode}`} session={session} /> : done.length ? <Summary session={session} /> : <Nothing empty={words.length === 0} />}
      </main>
    </div>
  );
}

function Stage({ session }: { session: Session }) {
  switch (session.step!.exercise.mode) {
    case 'choice':
      return <Choice session={session} />;
    case 'cloze':
      return <Cloze session={session} />;
    case 'type':
      return <TypeIt session={session} />;
    default:
      return <Flashcard session={session} />;
  }
}

function Nothing({ empty }: { empty: boolean }) {
  return (
    <div className="review-nothing">
      <h1>{empty ? 'Chưa có từ nào để ôn' : 'Lúc này không có gì cần ôn'}</h1>
      <p className="lede">{empty ? 'Lưu vài từ khi đọc, rồi quay lại đây.' : 'Mực sẽ gọi bạn khi có từ bắt đầu phai. Đang rảnh thì đọc một bài là hợp nhất.'}</p>
      <div className="row">
        <Link to="/doc" className="btn btn-ink">
          Đọc một bài
        </Link>
        <Link to="/" className="btn">
          Về trang Hôm nay
        </Link>
      </div>
    </div>
  );
}
