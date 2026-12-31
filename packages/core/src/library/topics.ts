import { lemmaCandidates } from '../text/lemma.ts';
import { tokenize } from '../text/tokenize.ts';

export interface Topic {
  id: string;
  label: string;
  seeds: string;
}

/** Đoán chủ đề bằng từ khoá: chạy ngay trên máy, không cần AI. Có AI thì AI gán lại chính xác hơn. */
export const TOPICS: readonly Topic[] = [
  { id: 'tech', label: 'Công nghệ', seeds: 'software computer algorithm code program data network server cloud internet app device digital database user interface robot machine model neural chip browser security cyber encryption developer api web online platform automation' },
  { id: 'science', label: 'Khoa học', seeds: 'science scientist experiment theory physics chemistry biology atom molecule cell gene evolution species laboratory particle energy quantum gravity planet star telescope space universe hypothesis bacteria virus protein' },
  { id: 'academic', label: 'Học thuật', seeds: 'research study thesis analysis evidence literature method methodology participant sample significant finding conclude conclusion framework abstract citation scholar journal paper survey empirical variable correlation dataset baseline evaluate' },
  { id: 'business', label: 'Kinh doanh', seeds: 'business company market customer sale revenue profit startup brand strategy manager employee contract product service client competitor investor marketing supply industry corporate firm merger enterprise' },
  { id: 'finance', label: 'Tài chính', seeds: 'finance bank money loan debt interest inflation currency stock bond investment tax budget economy economic economist fiscal credit asset price wage trade tariff payment income' },
  { id: 'health', label: 'Sức khoẻ', seeds: 'health doctor patient disease hospital medicine medical symptom treatment drug vaccine diet exercise sleep mental therapy surgery cancer brain heart blood infection nutrition clinical anxiety stress' },
  { id: 'society', label: 'Xã hội', seeds: 'society community culture people population family woman gender race religion immigrant poverty inequality tradition generation urban rural protest right justice welfare housing neighborhood' },
  { id: 'politics', label: 'Chính trị, luật', seeds: 'government president minister election vote party policy law court judge legal congress parliament senate campaign democracy war military treaty diplomat sanction border police crime regulation legislation' },
  { id: 'environment', label: 'Môi trường', seeds: 'climate environment carbon emission pollution forest ocean river weather temperature warming renewable solar wind waste recycle ecosystem wildlife conservation drought flood sustainable biodiversity earthquake storm' },
  { id: 'education', label: 'Giáo dục', seeds: 'school student teacher university college class classroom course lesson exam degree learn learning teach education curriculum homework campus tuition scholarship graduate professor lecture grade' },
  { id: 'arts', label: 'Văn hoá, giải trí', seeds: 'art artist music song film movie novel book author poem theater actor director gallery painting game concert album celebrity character story fiction audience dance fashion photograph museum' },
  { id: 'travel', label: 'Du lịch, ẩm thực', seeds: 'travel trip hotel flight airport tourist beach mountain island city restaurant food cook recipe dish meal coffee tea flavor kitchen passport journey guide destination train' },
  { id: 'sport', label: 'Thể thao', seeds: 'sport team player match coach league goal football soccer basketball tennis championship tournament athlete race score stadium olympic training season referee' },
  { id: 'life', label: 'Đời sống', seeds: 'home friend love feel happy sad emotion relationship dream habit morning weekend shopping clothes house room garden pet child parent conversation smile laugh angry memory lonely' },
];
export const GENERAL_TOPIC = 'general';

const LABELS = new Map([...TOPICS.map((t) => [t.id, t.label] as const), [GENERAL_TOPIC, 'Chung']]);
const SEEDS = new Map<string, string[]>();
for (const t of TOPICS) for (const seed of t.seeds.split(' ')) SEEDS.set(seed, [...(SEEDS.get(seed) ?? []), t.id]);

export function topicLabel(id: string): string {
  return LABELS.get(id) ?? id;
}

/** Tiêu đề trang nói về chủ đề rõ hơn một câu lẻ nên được tính nặng hơn. */
export function guessTopic(input: { sentence?: string; title?: string }): string {
  const score = new Map<string, number>();
  const vote = (text: string, weight: number) => {
    for (const t of tokenize(text)) {
      const topics = new Set(lemmaCandidates(t.text).flatMap((c) => SEEDS.get(c) ?? []));
      for (const id of topics) score.set(id, (score.get(id) ?? 0) + weight / topics.size);
    }
  };
  vote(input.sentence ?? '', 1);
  vote(input.title ?? '', 1.5);
  const [best] = [...score].sort((a, b) => b[1] - a[1]);
  return best && best[1] >= 1 ? best[0] : GENERAL_TOPIC;
}
