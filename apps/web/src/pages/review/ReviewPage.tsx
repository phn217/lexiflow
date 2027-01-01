import { formatInterval } from '@lexiflow/core';
import { useEffect, useMemo, useRef } from 'react';
import { useData } from '../../app/data.tsx';
import { Link, navigate, useRoute } from '../../app/router.tsx';
import { useShot } from '../../sea/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Beads } from './Beads.tsx';
import { Choice } from './Choice.tsx';
import { Finish } from './Finish.tsx';
import { Flashcard } from './Flashcard.tsx';
import './review.css';
import { Summary } from './Summary.tsx';
import { Cloze, TypeIt } from './Typed.tsx';
import { useHero } from './useHero.ts';
import { type ModeChoice, type Session, useSession } from './useSession.ts';

const MODES: Record<ModeChoice, string> = { mix: 'Trộn các dạng', flashcard: 'Lật thẻ', choice: 'Chọn nghĩa', cloze: 'Điền vào câu', type: 'Gõ từ' };
const EXERCISE = { flashcard: Flashcard, choice: Choice, cloze: Cloze, type: TypeIt };

export function ReviewPage() {
  const { query } = useRoute();
  const { words } = useData();
  const ids = useMemo(() => query.get('tu')?.split('|').filter(Boolean) ?? null, [query]);
  const session = useSession(ids);
  const { step, turn, done, ready } = session;
  useShot(ready && !step ? 'done' : 'review');

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input,select,textarea');
      if (e.key === 'Escape' && !typing) navigate('/');
      if (e.key.toLowerCase() === 'z' && !typing && !e.ctrlKey && !e.metaKey) void session.undo();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  });

  if (!ready) return null;
  const Exercise = step && EXERCISE[step.exercise.mode];
  return (
    <div className="review">
      <header className="review-bar">
        <Link to="/" className="btn btn-sky" title="Dừng ôn (Esc)">
          Lên bờ
        </Link>
        <Beads session={session} />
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
        <button type="button" className="btn btn-sky review-undo" disabled={!done.length} aria-label="Lấy lại lần chấm vừa rồi" title="Lấy lại (Z)" onClick={() => void session.undo()}>
          <Icon name="undo" />
          <span>Lấy lại</span>
        </button>
      </header>
      {Exercise ? (
        <>
          <Perch session={session} />
          <Exercise key={`${turn} ${step.exercise.mode}`} session={session} />
        </>
      ) : done.length ? (
        <Summary session={session} />
      ) : (
        <Nothing empty={words.length === 0} />
      )}
    </div>
  );
}

/** Khung trống chừa cho con mực bơi lên; nó được vẽ trong cảnh biển phía sau. */
function Perch({ session }: { session: Session }) {
  const perch = useRef<HTMLDivElement>(null);
  useHero(session, perch);
  const last = session.done.at(-1);
  // Bài có đáp án đã báo lịch hẹn trong khung kết quả rồi.
  const graded = last && session.step?.exercise.mode === 'flashcard';
  return (
    <div ref={perch} className="perch">
      <p role="status">{graded && <b key={last.reviewId}>{last.grade === 1 ? 'Lát nữa gặp lại' : `Hẹn ${formatInterval(last.due - Date.now())} nữa`}</b>}</p>
    </div>
  );
}

function Nothing({ empty }: { empty: boolean }) {
  return (
    <Finish
      title={empty ? 'Chưa có từ nào để ôn' : 'Biển lặng, hết từ ôn'}
      lede={empty ? 'Lưu vài từ khi đọc, rồi quay lại đây.' : 'Mực sẽ gọi bạn khi có từ bắt đầu chìm. Đang rảnh thì đọc một bài là hợp nhất.'}
      actions={
        <>
          <Link to="/doc" className="btn btn-main">
            Đọc một bài
          </Link>
          <Link to="/" className="btn btn-sky">
            Về trang Hôm nay
          </Link>
        </>
      }
    />
  );
}
