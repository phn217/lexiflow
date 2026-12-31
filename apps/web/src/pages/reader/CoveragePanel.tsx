import { type Coverage, COVERAGE_EASY, COVERAGE_HARD, coverageCurve, type GapWord, wordId, wordsToReach } from '@lexiflow/core';
import type { LookupMatch } from '@lexiflow/dictionary';
import { useEffect, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { Link, wordPath } from '../../app/router.tsx';
import { dictionary, library } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';
import { knownPercent, StatusMark } from '../../ui/words.tsx';
import { CoverageCurve } from './CoverageCurve.tsx';

const LIST = 8;

/** "Gỡ bài": biết bao nhiêu phần bài này, và học trước từ nào thì lợi nhất. */
export function CoveragePanel({ coverage, title, source }: { coverage: Coverage; title: string; source: string }) {
  const { preferences } = useData();
  const target = coverage.ratio < COVERAGE_HARD ? COVERAGE_HARD : COVERAGE_EASY;
  const needed = wordsToReach(coverage, target);
  const [all, setAll] = useState(false);
  const shown = coverage.gaps.slice(0, all ? 60 : Math.min(LIST, Math.max(needed ?? LIST, 3)));
  const matches = useMatches(shown);

  const input = (gap: GapWord, match: LookupMatch | undefined) => ({
    term: gap.lemma, surface: gap.surface, sentence: gap.sentence, title, url: source,
    meaning: match?.senses[0]?.gloss ?? '', pos: match?.senses[0]?.pos ?? '', ipa: match?.entry.ipa ?? '', cefr: match?.entry.cefr ?? gap.level, cefrEstimated: match?.entry.cefrEstimated ?? true,
  } as const);
  const saveAll = async (gaps: GapWord[]) => {
    for (const gap of gaps) await library.save(input(gap, matches.get(gap.lemma)));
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
    <div className="coverage">
      <h2>Bạn biết khoảng {knownPercent(coverage.ratio)} số chữ</h2>
      <p>{advice(coverage, target, needed)}</p>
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
                    <button type="button" className="link" onClick={() => void saveAll([gap])}>
                      Lưu
                    </button>
                    <button type="button" className="link" onClick={() => void markKnown(gap)}>
                      Biết rồi
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
          <div className="row">
            {unsaved.length > 1 && (
              <button type="button" className="btn btn-small btn-ink" onClick={() => void saveAll(unsaved)}>
                Lưu cả {unsaved.length} từ
              </button>
            )}
            {coverage.gaps.length > shown.length && (
              <button type="button" className="link" onClick={() => setAll(true)}>
                Xem đủ {Math.min(60, coverage.gaps.length)} từ lạ
              </button>
            )}
          </div>
          {coverage.gaps.length > 2 && <CoverageCurve curve={coverageCurve(coverage, 30)} gaps={coverage.gaps} />}
        </>
      )}
    </div>
  );
}

function advice(coverage: Coverage, target: number, needed: number | null): string {
  if (coverage.ratio >= COVERAGE_EASY) return 'Vừa sức. Cứ đọc, gặp từ lạ thì bấm vào nó.';
  if (needed === null || needed > 40) return `Bài này nặng so với vốn từ hiện tại, cỡ ${coverage.level}. Học trước vài từ dưới đây rồi đọc từng đoạn, hoặc chọn bài dễ hơn.`;
  return target === COVERAGE_HARD
    ? `Học trước ${needed} từ là lên 95%, mức đọc được mà không phải dừng liên tục.`
    : `Đọc được rồi. Học thêm ${needed} từ là lên 98%, gần như không cần tra nữa.`;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return found;
}
