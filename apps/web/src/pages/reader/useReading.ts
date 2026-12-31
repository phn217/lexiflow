import { analyzeText, type Coverage, type KnownModel, normalizeTerm } from '@lexiflow/core';
import { useEffect, useMemo } from 'react';
import { useData } from '../../app/data.tsx';
import { lemmaIndex } from '../../app/services.ts';
import { useAsync } from '../../ui/useAsync.ts';

/** Danh sách từ gốc phổ biến, tải một lần cho cả phiên. */
export function useLemmas() {
  const { state, run } = useAsync(lemmaIndex);
  useEffect(() => void run(), [run]);
  return { lemmas: state.step === 'done' ? state.value : null, failed: state.step === 'failed', retry: run };
}

/** Người học biết những từ nào. Giữ nguyên đối tượng khi nội dung không đổi, để khỏi phân tích lại cả bài mỗi phút. */
export function useKnownModel(): KnownModel {
  const { words, preferences } = useData();
  const { vocabularySize } = preferences;
  const [known, studying] = useMemo(() => {
    const single = words.filter((w) => w.kind === 'word');
    const sure = (w: (typeof single)[number]) => w.known || w.status === 'mastered';
    const names = (list: typeof single) => list.map((w) => normalizeTerm(w.term)).sort().join('\n');
    return [names(single.filter(sure)), names(single.filter((w) => !sure(w)))];
  }, [words]);
  return useMemo(() => ({ vocabularySize, known: new Set(known.split('\n')), studying: new Set(studying.split('\n')) }), [vocabularySize, known, studying]);
}

export function useCoverage(text: string): Coverage | null {
  const { lemmas } = useLemmas();
  const model = useKnownModel();
  return useMemo(() => (lemmas && text.trim() ? analyzeText(text, lemmas, model) : null), [text, lemmas, model]);
}
