import { topicLabel, topicStrengths } from '@lexiflow/core';
import { useMemo } from 'react';
import { useData } from '../../app/data.tsx';
import { Link } from '../../app/router.tsx';
import { percent } from '../../ui/words.tsx';

/** Mức nhớ trung bình theo chủ đề: thanh càng dài thì chủ đề đó càng chắc. */
export function TopicStrengths() {
  const { words, cards, now } = useData();
  const topics = useMemo(() => topicStrengths(words, cards, now), [words, cards, now]);
  // Chắc nhất lên đầu; "chung" là phần lẫn lộn nên để cuối cho khỏi so nhầm.
  const ordered = useMemo(() => topics.toSorted((a, b) => Number(a.topic === 'general') - Number(b.topic === 'general') || (b.recall ?? -1) - (a.recall ?? -1)), [topics]);
  const ranked = ordered.filter((t) => t.recall !== null && t.topic !== 'general' && t.words >= 3);
  const best = ranked[0];
  const worst = ranked.at(-1);
  return (
    <section className="topics">
      <h2>Mạnh, yếu theo chủ đề</h2>
      <p className="soft">
        {best && worst && best !== worst
          ? `Chắc nhất là ${topicLabel(best.topic).toLowerCase()}, cần để ý ${topicLabel(worst.topic).toLowerCase()}.`
          : 'Ôn thêm vài lượt nữa thì Mực mới so được chủ đề nào chắc, chủ đề nào yếu.'}
      </p>
      <ul className="meters">
        {ordered.map((t) => (
          <li key={t.topic}>
            <Link to="/kho" query={{ 'chu-de': t.topic }}>{topicLabel(t.topic)}</Link>
            <span className="meter" role="img" aria-label={t.recall === null ? 'chưa ôn' : `nhớ ${percent(t.recall)}`} title={`${t.words} từ`}>
              {t.recall !== null && <i style={{ width: percent(t.recall) }} />}
            </span>
            <span className="num">{t.recall === null ? 'chưa ôn' : percent(t.recall)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
