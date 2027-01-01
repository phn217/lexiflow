import { buildQueue } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { library } from '../../app/services.ts';

const SECONDS_PER_WORD = 13;

export interface Plan {
  /** Mọi từ của lượt ôn hôm nay: tới hẹn trước, rồi tới từ mới trong hạn mức. */
  queue: WordView[];
  /** Từ đang chìm, quên nhiều nhất đứng đầu. */
  sinking: WordView[];
  fresh: WordView[];
  /** Từ chưa tới hẹn, gần hẹn nhất đứng đầu. */
  later: WordView[];
  minutes: number;
}

/** Hôm nay có những từ nào phải kéo lên. */
export function usePlan(): Plan {
  const { words, byId, cards, now, preferences } = useData();
  const learnedToday = useLiveQuery(() => library.learnedToday(), [now], 0);
  return useMemo(() => {
    const queue = buildQueue(words, cards, now, preferences.dailyNew - learnedToday).map((id) => byId.get(id)!);
    return {
      queue,
      sinking: words.filter((w) => w.status === 'fading').sort((a, b) => a.strength - b.strength),
      fresh: queue.filter((w) => w.status === 'new'),
      later: words.filter((w) => w.card?.lastReview && !w.known && w.card.due > now).sort((a, b) => a.card!.due - b.card!.due),
      minutes: Math.max(1, Math.round((queue.length * SECONDS_PER_WORD) / 60)),
    };
  }, [words, byId, cards, now, preferences.dailyNew, learnedToday]);
}
