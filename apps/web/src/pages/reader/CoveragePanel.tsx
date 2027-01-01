import { type Coverage, COVERAGE_EASY, COVERAGE_HARD, coverageCurve, type GapWord, wordId, wordsToReach } from '@lexiflow/core';
import type { LookupMatch } from '@lexiflow/dictionary';
import { useEffect, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { Link, wordPath } from '../../app/router.tsx';
import { dictionary, library } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';
import { useSeaSize } from '../../sea/index.ts';
import { knownPercent, StatusMark } from '../../ui/words.tsx';
import { CoverageCurve } from './CoverageCurve.tsx';
import { TideGauge } from './TideGauge.tsx';

const LIST = 8;
const MOST = 60;

/** Mức nên tới tiếp theo, và phải học trước mấy từ thì tới; null nếu học hết từ lạ cũng chưa tới. */
function nextGoal(coverage: Coverage): { target: number; needed: number | null } {
  const target = coverage.ratio < COVERAGE_HARD ? COVERAGE_HARD : COVERAGE_EASY;
  return { target, needed: wordsToReach(coverage, target) };
}

/** Những từ học trước thì lợi nhất, cũng là những từ được chấm chân trong bài. */
export function firstGaps(coverage: Coverage): GapWord[] {
  return coverage.gaps.slice(0, Math.min(LIST, Math.max(nextGoal(coverage).needed ?? LIST, 3)));
}

/** "Gỡ bài": biết bao nhiêu phần bài này, và học trước từ nào thì lợi nhất. */
export function CoveragePanel({ coverage, title, source }: { coverage: Coverage; title: string; source: string }) {
  const { preferences } = useData();
  const { phone } = useSeaSize();
  const [all, setAll] = useState(false);
  // Trên điện thoại khung này nằm trước bài, nên chỉ nêu ba từ đầu cho bài khỏi bị đẩy xuống quá sâu.
  const shown = all ? coverage.gaps.slice(0, MOST) : firstGaps(coverage).slice(0, phone ? 3 : LIST);
  const matches = useMatches(shown);
  const studying = coverage.gaps.reduce((sum, g) => sum + (g.studying ? g.count : 0), 0);
  const ahead = (coverage.known + studying) / coverage.running;

  const input = (gap: GapWord, match: LookupMatch | undefined) => ({
    term: gap.lemma, surface: gap.surface, sentence: gap.sentence, title, url: source,
    meaning: match?.senses[0]?.gloss ?? '', pos: match?.senses[0]?.pos ?? '', ipa: match?.entry.ipa ?? '', cefr: match?.entry.cefr ?? gap.level, cefrEstimated: match?.entry.cefrEstimated ?? true,
  } as const);
  const saveAll = async (gaps: GapWord[]) => {
    await library.saveAll(gaps.map((gap) => input(gap, matches.get(gap.lemma))));
    const ids = gaps.map((g) => wordId(g.lemma));
    toast(`Đã lưu ${gaps.length} từ, kèm câu trong bài.`, { label: 'Hoàn tác', run: () => void library.remove(ids) });
  };
  const markKnown = async (gap: GapWord) => {
    const { word, created } = await library.save(input(gap, matches.get(gap.lemma)));
    await library.update(word.id, { known: true });
    toast(`Mực sẽ coi “${gap.lemma}” là từ bạn đã biết.`, { label: 'Hoàn tác', run: () => void (created ? library.remove([word.id]) : library.update(word.id, { known: false })) });
  };
  const unsaved = shown.filter((g) => !g.studying);

  return (
    <>
      <div className="tide">
        <TideGauge level={coverage.ratio} ahead={ahead} />
        <h2>
          <span className="sr-only">Bạn biết khoảng</span> {knownPercent(coverage.ratio)} <span className="sr-only">số chữ</span>
        </h2>
      </div>
      <div className="coverage">
        <p className="coverage-advice">{advice(coverage, ahead)}</p>
        {!preferences.placementAt && (
          <p className="soft">
            Đang đoán theo vốn từ 3.000. <Link to="/do-von-tu">Đo lại trong 1 phút</Link>
          </p>
        )}
        {shown.length > 0 && (
          <>
            <ul className="gaps">
              {shown.map((gap) => (
                <li key={gap.lemma}>
                  <p>
                    <b className="en" lang="en">{gap.lemma}</b> <span className="soft">{[gap.level, gap.count > 1 && `${gap.count} lần`].filter(Boolean).join(', ')}</span>
                  </p>
                  <p className="soft">{matches.get(gap.lemma)?.senses[0]?.gloss ?? (matches.has(gap.lemma) ? 'chưa có trong từ điển' : '…')}</p>
                  {gap.studying ? (
                    <Link to={wordPath(wordId(gap.lemma))}>
                      <StatusMark status="learning">đã lưu</StatusMark>
                    </Link>
                  ) : (
                    <span className="gap-actions">
                      <button type="button" onClick={() => void saveAll([gap])}>
                        Lưu
                      </button>
                      <button type="button" onClick={() => void markKnown(gap)}>
                        Biết rồi
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <div className="row">
              {unsaved.length > 1 && (
                <button type="button" className="btn btn-small btn-main" onClick={() => void saveAll(unsaved)}>
                  Lưu cả {unsaved.length} từ
                </button>
              )}
              {coverage.gaps.length > shown.length && (
                <button type="button" className="link" onClick={() => setAll(true)}>
                  Xem đủ {Math.min(MOST, coverage.gaps.length)} từ lạ
                </button>
              )}
            </div>
            {coverage.gaps.length > 2 && <CoverageCurve curve={coverageCurve(coverage, 30)} gaps={coverage.gaps} />}
          </>
        )}
      </div>
    </>
  );
}

function advice(coverage: Coverage, ahead: number): string {
  const { target, needed } = nextGoal(coverage);
  if (coverage.ratio >= COVERAGE_EASY) return 'Tới bến rồi, đọc thôi. Gặp từ lạ thì bấm vào nó.';
  if (coverage.ratio < COVERAGE_HARD && ahead >= COVERAGE_HARD) return `Học xong mấy từ đã lưu là lên ${knownPercent(ahead)}, đủ để đọc trôi.`;
  if (needed === null || needed > 40) return `Bài này nặng so với vốn từ hiện tại, cỡ ${coverage.level}. Học trước vài từ dưới đây rồi đọc từng đoạn, hoặc chọn bài dễ hơn.`;
  return target === COVERAGE_HARD
    ? `Học trước ${needed} từ là lên 95%, mức đọc được mà không phải dừng liên tục.`
    : `Đọc trôi rồi. Học thêm ${needed} từ là lên 98%, gần như không cần tra nữa.`;
}

/** Nghĩa của từng từ trong đúng câu của bài, tra dần để danh sách hiện ngay. */
function useMatches(gaps: readonly GapWord[]): ReadonlyMap<string, LookupMatch | undefined> {
  const [found, setFound] = useState<ReadonlyMap<string, LookupMatch | undefined>>(new Map());
  const key = gaps.map((g) => g.lemma).join(' ');
  useEffect(() => {
    let current = true;
    void Promise.all(
      gaps.map(async (g) => {
        const { matches } = await dictionary.lookup({ text: g.surface, sentence: g.sentence, offset: Math.max(0, g.sentence.toLowerCase().indexOf(g.surface.toLowerCase())) });
        return [g.lemma, matches.find((m) => m.entry.term === g.lemma) ?? matches[0]] as const;
      }),
    ).then((rows) => current && setFound(new Map(rows)));
    return () => {
      current = false;
    };
  }, [key]);
  return found;
}
