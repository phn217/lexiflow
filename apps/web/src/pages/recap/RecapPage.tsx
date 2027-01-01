import { dayKey, type MonthRecap, monthRecap, topicLabel } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { Link, wordPath } from '../../app/router.tsx';
import { db } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';
import { dayAt, realHour } from '../../sea/day.ts';
import { useShot } from '../../sea/index.ts';
import { downloadFile } from '../../ui/download.ts';
import { Icon } from '../../ui/Icon.tsx';
import { squidOf } from '../../ui/Squid.tsx';
import { percent } from '../../ui/words.tsx';
import { drawPoster, POSTER } from './poster.ts';
import './recap.css';

const shift = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return dayKey(new Date(y, m - 1 + by, 15).getTime()).slice(0, 7);
};
const nameOf = (month: string) => `tháng ${Number(month.slice(5))}`;

export default function RecapPage({ month: asked }: { month?: string | undefined }) {
  useShot('recap');
  const { words, byId, cards, now, device } = useData();
  const current = dayKey(now).slice(0, 7);
  const month = asked && /^\d{4}-\d{2}$/.test(asked) && asked <= current ? asked : current;
  const reviews = useLiveQuery(() => db.reviews.filter((r) => !r.deleted).toArray());
  const encounters = useLiveQuery(() => db.encounters.filter((e) => !e.deleted).toArray());
  const contexts = useMemo(() => words.flatMap((w) => w.contexts), [words]);
  const recap = useMemo(() => reviews && encounters && monthRecap(month, { words, contexts, reviews, encounters, cards }, now), [month, words, contexts, reviews, encounters, cards]);
  const learned = useMemo(() => words.filter((w) => w.kind !== 'sentence' && dayKey(w.createdAt).startsWith(month)), [words, month]);
  if (!recap) return null;
  const empty = !recap.saved && !recap.reviews && !recap.encounters;
  return (
    <div className="page recap">
      <header className="recap-head">
        <h1>
          {nameOf(month).replace('t', 'T')}
          <span className="soft"> {month.slice(0, 4)}</span>
        </h1>
        <nav aria-label="Chọn tháng">
          <Link to={`/thang/${shift(month, -1)}`} className="icon-btn" aria-label={`Xem ${nameOf(shift(month, -1))}`}>
            <Icon name="prev" />
          </Link>
          {month < current && (
            <Link to={`/thang/${shift(month, 1)}`} className="icon-btn" aria-label={`Xem ${nameOf(shift(month, 1))}`}>
              <Icon name="next" />
            </Link>
          )}
        </nav>
      </header>
      {empty ? (
        <p className="lede">
          {month === current ? 'Tháng này chưa có gì để kể. ' : 'Tháng đó bạn chưa dùng Mực. '}
          <Link to="/doc">Mở một bài để đọc</Link>
        </p>
      ) : (
        <div className="recap-main">
          <Statement recap={recap} current={month === current} word={(id) => byId.get(id)?.term} />
          <Poster month={month} recap={recap} words={learned} hour={device.hour} />
        </div>
      )}
    </div>
  );
}

const n = (value: number) => <b>{value.toLocaleString('vi')}</b>;

/** Kể bằng câu văn thay vì bảng số: con số nào cũng đi kèm việc bạn đã làm. */
function Statement({ recap: r, current, word }: { recap: MonthRecap; current: boolean; word(id: string): string | undefined }) {
  const hardest = r.hardest && word(r.hardest.id);
  const met = r.mostMet && word(r.mostMet.id);
  return (
    <div className="recap-story">
      <p>
        {r.saved > 0 ? <>Bạn nhặt {n(r.saved)} từ{r.sources > 0 && <> ở {n(r.sources)} trang</>}</> : 'Bạn không lưu từ mới nào'}
        {r.reviews > 0 && <>, ôn {n(r.reviews)} lượt trong {n(r.studyDays)} ngày</>}.
      </p>
      {r.accuracy !== null && <p>Gặp lại từ cũ, bạn nhớ được <b>{percent(r.accuracy)}</b>.</p>}
      {current && r.mastered > 0 && <p>Tới giờ có {n(r.mastered)} từ đã nhớ chắc.</p>}
      {r.topTopic && <p>Chủ đề bạn đọc nhiều nhất là {topicLabel(r.topTopic).toLowerCase()}{r.topSource && <>, phần lớn ở {r.topSource}</>}.</p>}
      {hardest && (
        <p>
          Từ lì nhất là{' '}
          <Link to={wordPath(r.hardest!.id)} className="en" lang="en">
            {hardest}
          </Link>
          , quên {n(r.hardest!.misses)} lần.
        </p>
      )}
      {met && r.mostMet!.count > 1 && (
        <p>
          Đi đâu cũng gặp{' '}
          <Link to={wordPath(r.mostMet!.id)} className="en" lang="en">
            {met}
          </Link>
          : {n(r.mostMet!.count)} lần khi đọc.
        </p>
      )}
    </div>
  );
}

function Poster({ month, recap, words, hour }: { month: string; recap: MonthRecap; words: readonly WordView[]; hour: number | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const shoal = words.map((w) => ({ term: w.term, strength: w.strength, ...squidOf(w) }));
    void drawPoster(canvas.current!, { month, recap, words: shoal, day: dayAt(hour ?? realHour()) });
  }, [month, words, recap, hour]);
  const image = () => new Promise<Blob>((resolve, reject) => canvas.current!.toBlob((b) => (b ? resolve(b) : reject(new Error('Không tạo được ảnh.'))), 'image/png'));
  const save = async () => downloadFile(`muc-${month}.png`, await image());
  const share = async () => {
    const file = new File([await image()], `muc-${month}.png`, { type: 'image/png' });
    if (!navigator.canShare?.({ files: [file] })) return save();
    await navigator.share({ files: [file] }).catch((e: Error) => e.name === 'AbortError' || toast('Không mở được bảng chia sẻ. Thử tải ảnh về.'));
  };
  const canShare = typeof navigator.canShare === 'function' && matchMedia('(pointer: coarse)').matches;
  return (
    <figure className="recap-poster">
      <canvas ref={canvas} width={POSTER.width} height={POSTER.height} role="img" aria-label={`Ảnh tổng kết ${nameOf(month)}: các từ đã lưu và vài con số`} />
      <figcaption className="row">
        <button type="button" className="btn btn-main" onClick={() => void (canShare ? share() : save())}>
          <Icon name={canShare ? 'share' : 'download'} /> {canShare ? 'Chia sẻ ảnh' : 'Tải ảnh về'}
        </button>
        <span className="soft">Ảnh chỉ có từ và vài con số, không có trang bạn đã đọc. Đổi giờ trên biển thì trời trong ảnh đổi theo.</span>
      </figcaption>
    </figure>
  );
}
