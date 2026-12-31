import { buildQueue, confusedPairs, type LearningStatus, STATUS_LABEL } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { Link, wordPath } from '../../app/router.tsx';
import { db, library } from '../../app/services.ts';
import { CompareDialog } from '../../ui/CompareDialog.tsx';
import { inkStyle, percent, StatusMark, whenText } from '../../ui/words.tsx';
import { FirstRun } from './FirstRun.tsx';
import { StudyCalendar } from './StudyCalendar.tsx';
import { TopicStrengths } from './TopicStrengths.tsx';
import './today.css';

const SECONDS_PER_WORD = 13;
const HERO_WORDS = 26;

export function TodayPage() {
  const { words } = useData();
  // Giữ màn làm quen tới khi người dùng tự rời đi, dù vừa lưu xong từ đầu tiên.
  const [firstRun] = useState(words.length === 0);
  if (firstRun) return <FirstRun />;
  return (
    <div className="page today">
      <Fading />
      <Totals />
      <div className="today-columns">
        <StudyCalendar />
        <TopicStrengths />
      </div>
      <div className="today-columns">
        <KeepReading />
        <Confusing />
      </div>
    </div>
  );
}

function Fading() {
  const { words, cards, now, preferences } = useData();
  const learnedToday = useLiveQuery(() => library.learnedToday(), [now], 0);
  const queue = useMemo(() => buildQueue(words, cards, now, preferences.dailyNew - learnedToday), [words, cards, now, preferences.dailyNew, learnedToday]);
  const fading = useMemo(() => words.filter((w) => w.status === 'fading').sort((a, b) => a.strength - b.strength), [words]);
  const byDue = useMemo(() => words.filter((w) => w.card && !w.known && w.status !== 'fading').sort((a, b) => a.card!.due - b.card!.due), [words]);
  const fresh = queue.length - words.filter((w) => w.card && !w.known && w.card.due <= now).length;
  const minutes = Math.max(1, Math.round((queue.length * SECONDS_PER_WORD) / 60));

  if (fading.length > 0) {
    return (
      <section className="hero">
        <h1>{fading.length} từ đang phai mực</h1>
        <InkWords words={fading} />
        <div className="hero-actions">
          <Link to="/on" className="btn btn-ink btn-big">
            Tô lại {queue.length} từ
          </Link>
          <span className="soft">
            khoảng {minutes} phút{fresh > 0 && `, có ${fresh} từ mới`}
          </span>
        </div>
      </section>
    );
  }
  if (queue.length > 0) {
    const list = queue.map((id) => words.find((w) => w.id === id)!).filter(Boolean);
    return (
      <section className="hero">
        <h1>{fresh === queue.length ? `${queue.length} từ mới chờ ôn lần đầu` : `${queue.length} từ cần nhắc lại`}</h1>
        <InkWords words={list} />
        <div className="hero-actions">
          <Link to="/on" className="btn btn-ink btn-big">
            Bắt đầu ôn
          </Link>
          <span className="soft">khoảng {minutes} phút</span>
        </div>
      </section>
    );
  }
  const next = byDue[0];
  return (
    <section className="hero">
      <h1>Mực còn đậm</h1>
      {next ? (
        <>
          <p className="lede">Không từ nào cần ôn lúc này. Từ sắp phai nhất là {next.term}, {whenText(next.card!.due, now)}.</p>
          <InkWords words={byDue} />
          <div className="hero-actions">
            <Link to="/on" query={{ tu: byDue.slice(0, 10).map((w) => w.id).join('|') }} className="btn">
              Ôn sớm 10 từ
            </Link>
            <Link to="/doc" className="btn">
              Đọc một bài
            </Link>
          </div>
        </>
      ) : (
        <p className="lede">Mọi từ trong kho đều là từ bạn đã biết. Đọc thêm một bài để gặp từ mới.</p>
      )}
    </section>
  );
}

/** Đoạn chữ ghép từ chính các từ của người học; từ nào sắp quên thì mực nhạt đi thật. */
function InkWords({ words }: { words: readonly WordView[] }) {
  const shown = words.slice(0, HERO_WORDS);
  return (
    <p className="ink-words en" lang="en">
      {shown.map((w) => (
        <span key={w.id}>
          <Link to={wordPath(w.id)} style={inkStyle(w.card ? w.strength : 1)} title={`${w.meaning || 'chưa ghi nghĩa'}${w.card ? `. Nhớ khoảng ${percent(w.strength)}` : ''}`}>
            {w.term}
          </Link>{' '}
        </span>
      ))}
      {words.length > shown.length && (
        <Link to="/kho" query={{ 'trang-thai': 'fading' }} className="ink-more" lang="vi">
          và {words.length - shown.length} từ nữa
        </Link>
      )}
    </p>
  );
}

const ORDER: readonly LearningStatus[] = ['mastered', 'learning', 'fading', 'new', 'known'];

function Totals() {
  const { words } = useData();
  const counts = useMemo(() => Map.groupBy(words, (w) => w.status), [words]);
  const parts = ORDER.filter((s) => counts.has(s));
  return (
    <p className="totals">
      Kho có <Link to="/kho">{words.length} từ</Link>:{' '}
      {parts.map((status, i) => (
        <span key={status}>
          <Link to="/kho" query={{ 'trang-thai': status }}>
            <b>{counts.get(status)!.length}</b> <StatusMark status={status}>{STATUS_LABEL[status].toLowerCase()}</StatusMark>
          </Link>
          {i < parts.length - 1 ? ', ' : '.'}
        </span>
      ))}
    </p>
  );
}

function KeepReading() {
  const { now } = useData();
  const docs = useLiveQuery(() => db.docs.orderBy('openedAt').reverse().limit(3).toArray());
  const month = new Date(now).getMonth() + 1;
  return (
    <section>
      <h2>Đọc tiếp</h2>
      {docs?.length ? (
        <ul className="plain-list">
          {docs.map((d) => (
            <li key={d.id}>
              <Link to={`/doc/${d.id}`}>{d.title}</Link>
              <span className="soft">{d.progress > 0.97 ? 'đọc xong' : d.progress > 0.02 ? `đọc tới ${percent(d.progress)}` : 'chưa đọc'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="soft">
          Chưa có bài nào. <Link to="/doc">Dán một bài hoặc mở tệp PDF</Link>, Mực sẽ cho biết nên học trước từ nào để đọc trôi.
        </p>
      )}
      <p className="recap-link">
        <Link to="/thang">Nhìn lại tháng {month}</Link>
      </p>
    </section>
  );
}

function Confusing() {
  const { words, byId } = useData();
  const reviews = useLiveQuery(() => db.reviews.filter((r) => !r.deleted && r.confusedWith !== '').toArray(), [], []);
  const pairs = useMemo(() => confusedPairs(words, reviews).slice(0, 4), [words, reviews]);
  const [open, setOpen] = useState<{ a: WordView; b: WordView } | null>(null);
  return (
    <section>
      <h2>Dễ nhầm</h2>
      {pairs.length ? (
        <ul className="plain-list">
          {pairs.map((p) => {
            const a = byId.get(p.a)!;
            const b = byId.get(p.b)!;
            return (
              <li key={p.a + p.b}>
                <button type="button" className="link en" lang="en" onClick={() => setOpen({ a, b })}>
                  {a.term} / {b.term}
                </button>
                <span className="soft">{p.mistakes ? `đã nhầm ${p.mistakes} lần` : 'mặt chữ gần giống'}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="soft">Chưa có cặp nào. Khi bạn chọn nhầm hoặc lưu hai từ nhìn giống nhau, chúng hiện ở đây để so sánh.</p>
      )}
      {open && <CompareDialog a={open.a} b={open.b} onClose={() => setOpen(null)} />}
    </section>
  );
}
