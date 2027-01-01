import { BANDS, buildPlacement, type CefrLevel, type PlacementItem, type PlacementResult, scorePlacement } from '@lexiflow/core';
import { completeWord, setPreferences } from '@lexiflow/store';
import { type MouseEvent, useState } from 'react';
import { lookupFrom } from '../../app/popup.ts';
import { Link } from '../../app/router.tsx';
import { db, dictionary, library } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';
import { sea, useShot } from '../../sea/index.ts';
import { useLemmas } from '../reader/useReading.ts';
import './placement.css';

const LEVELS: readonly (readonly [number, CefrLevel])[] = [[1000, 'A1'], [2000, 'A2'], [3250, 'B1'], [5000, 'B2'], [8000, 'C1']];
const levelOf = (size: number): CefrLevel => LEVELS.find(([below]) => size < below)?.[1] ?? 'C2';

export default function PlacementPage() {
  const { lemmas, failed, retry } = useLemmas();
  const [items, setItems] = useState<PlacementItem[] | null>(null);
  const [known, setKnown] = useState<ReadonlySet<string>>(new Set());
  const [result, setResult] = useState<PlacementResult | null>(null);
  // Bấm "Bắt đầu" là lặn xuống giữa đám bong bóng, xong thì ngoi lên lại.
  useShot(items && !result ? 'deep' : 'recap');
  const start = () => {
    setKnown(new Set());
    setResult(null);
    setItems(buildPlacement(lemmas!));
    scrollTo(0, 0);
  };
  const finish = async () => {
    const r = scorePlacement(items!, known);
    if (r.reliable) await setPreferences(db, { vocabularySize: r.vocabularySize, level: levelOf(r.vocabularySize), placementAt: Date.now() });
    setResult(r);
    scrollTo(0, 0);
  };
  const toggle = (word: string, e: MouseEvent) => {
    const { left, top, width } = e.currentTarget.getBoundingClientRect();
    if (!known.has(word) && sea.moving) sea.bubbles.puff(left + width / 2, top + 10, 9);
    setKnown((old) => (old.has(word) ? new Set([...old].filter((w) => w !== word)) : new Set(old).add(word)));
  };

  if (result && items) return <Result result={result} items={items} known={known} onAgain={start} />;
  if (!items) {
    return (
      <div className="page page-narrow placement stack">
        <h1>Đo vốn từ</h1>
        <p className="lede">Bạn sẽ thấy 50 từ. Bấm vào những từ bạn biết nghĩa, bỏ qua từ còn lại. Có 10 từ bịa trộn lẫn để biết ai bấm bừa, nên không chắc thì đừng bấm.</p>
        <p className="lede">Nhờ con số này, Mực tính được một bài đọc có vừa sức bạn không và nên học trước từ nào.</p>
        <div className="row">
          <button type="button" className="btn btn-main btn-big" disabled={!lemmas} onClick={start}>
            Bắt đầu
          </button>
          {failed && (
            <p className="error" role="alert">
              Chưa tải được danh sách từ.{' '}
              <button type="button" className="link" onClick={() => void retry()}>
                Thử lại
              </button>
            </p>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="page placement placement-dive">
      <h1>Bấm vào từ bạn biết nghĩa</h1>
      <ul className="placement-words en" lang="en">
        {items.map(({ word }) => (
          <li key={word}>
            <button type="button" aria-pressed={known.has(word)} onClick={(e) => toggle(word, e)}>
              {word}
            </button>
          </li>
        ))}
      </ul>
      <div className="panel placement-done">
        <span role="status">
          Đã bấm <b>{known.size}</b> từ
        </span>
        <button type="button" className="btn btn-main" onClick={() => void finish()}>
          Xem kết quả
        </button>
      </div>
    </div>
  );
}

function Result({ result, items, known, onAgain }: { result: PlacementResult; items: readonly PlacementItem[]; known: ReadonlySet<string>; onAgain(): void }) {
  const { vocabularySize, reliable } = result;
  const fooled = items.filter((i) => i.band < 0 && known.has(i.word)).map((i) => i.word);
  return (
    <div className="page page-narrow placement stack">
      {reliable ? (
        <>
          <h1>Bạn biết khoảng {vocabularySize.toLocaleString('vi')} từ gốc</h1>
          <p className="lede">
            Cỡ {levelOf(vocabularySize)} theo ước lượng từ tần suất, không thay cho chứng chỉ. Một từ gốc tính cả họ biến thể của nó: biết “run” là biết cả “runs” và “ran”.
          </p>
          {fooled.length > 0 && (
            <p className="soft">
              Từ bịa bạn đã bấm: <span className="en" lang="en">{fooled.join(', ')}</span>. Phần đoán này đã được trừ ra.
            </p>
          )}
        </>
      ) : (
        <>
          <h1>Kết quả này chưa dùng được</h1>
          <p className="lede">Bạn bấm vào {fooled.length} trong 10 từ bịa, nên Mực giữ nguyên con số cũ. Làm lại và chỉ bấm khi thật sự nói được nghĩa.</p>
        </>
      )}
      <div className="row">
        <Link to="/doc" className={`btn btn-big ${reliable ? 'btn-main' : ''}`}>
          Xem bài nào vừa sức
        </Link>
        <button type="button" className={`btn btn-big ${reliable ? '' : 'btn-main'}`} onClick={onAgain}>
          Đo lại
        </button>
      </div>
      {reliable && <Met items={items} known={known} />}
    </div>
  );
}

const LESSON = 10;

/** Chính những từ vừa gặp, xếp từ hay gặp tới hiếm. Từ bỏ qua mà hay gặp là từ đáng học nhất. */
function Met({ items, known }: { items: readonly PlacementItem[]; known: ReadonlySet<string> }) {
  const [saved, setSaved] = useState(false);
  const missed = BANDS.flatMap((_, band) => items.filter((i) => i.band === band && !known.has(i.word))).slice(0, LESSON);
  const saveMissed = async () => {
    setSaved(true);
    const added: string[] = [];
    for (const { word } of missed) {
      const row = { term: word, meaning: '', pos: '' as const, note: '', tags: [], topic: '', sentence: '', translation: '', title: '', url: '' };
      const { word: entry, created } = await library.save(await completeWord(row, dictionary));
      if (created) added.push(entry.id);
    }
    toast(`Đã lưu ${added.length} từ vào kho.`, { label: 'Hoàn tác', run: () => (void library.remove(added), setSaved(false)) });
  };
  return (
    <section className="panel section">
      <h2>Từ vừa gặp, xếp từ hay gặp tới hiếm</h2>
      <dl className="placement-bands">
        {BANDS.map(([from, to], band) => (
          <div key={from}>
            <dt className="soft num">
              hạng {from.toLocaleString('vi')} tới {to.toLocaleString('vi')}
            </dt>
            <dd className="en" lang="en">
              {items.filter((i) => i.band === band).map(({ word }) => (
                <button key={word} type="button" className={known.has(word) ? 'is-known' : ''} onClick={(e) => lookupFrom(e.currentTarget, word)}>
                  {word}
                </button>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="origin">Ô vàng là từ bạn đã bấm. Bấm vào từ nào cũng xem được nghĩa.</p>
      {missed.length > 0 && (
        <p className="placement-save">
          <button type="button" className="btn" disabled={saved} onClick={() => void saveMissed()}>
            {saved ? 'Đã lưu, từ sẽ có trong lượt ôn tới' : `Lưu ${missed.length} từ chưa biết hay gặp nhất`}
          </button>
        </p>
      )}
    </section>
  );
}
