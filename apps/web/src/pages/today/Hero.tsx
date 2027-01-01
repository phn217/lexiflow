import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { Link, type Query } from '../../app/router.tsx';
import { useSeaSize, useShot } from '../../sea/index.ts';
import { randomFrom } from '../../sea/waves.ts';
import { squidOf } from '../../ui/Squid.tsx';
import { percent, whenText } from '../../ui/words.tsx';
import { WordBubble } from '../../ui/WordBubble.tsx';
import { Coracle } from './Coracle.tsx';
import { aroundLure, columnOf, depthOf, layoutHero } from './layout.ts';
import { type Plan, usePlan } from './plan.ts';
import { SinkingWords, type Swimmer } from './SinkingWords.tsx';

/** Thả nhiều hơn chừng này thì chỉ thấy rối, nên phần còn lại chỉ báo số. */
const MOST = 28;
const NEWER = 8;
const HINT = matchMedia('(hover: hover)').matches ? 'Rê chuột để soi nghĩa, cuộn xuống để lặn tiếp' : 'Chạm vào con mực để xem nghĩa';

/** Thước độ nhớ bên phải, từ mức nông nhất tới mức sâu nhất. */
interface Gauge {
  top: number;
  bottom: number;
  marks: number[];
  /** Vạch 90% là lúc tới lượt ôn. */
  label: string;
}

interface Stage {
  title: [string, string];
  lede: ReactNode;
  button: { label: string; to: string; query?: Query };
  swimmers: WordView[];
  newer: WordView[];
  gauge: Gauge | null;
}

export function Hero() {
  useShot('today');
  const { w, h, phone } = useSeaSize();
  const { now } = useData();
  const plan = usePlan();
  const stage = useMemo(() => stageOf(plan, now), [plan, now]);
  const { swimmers, layout, around } = useSwimmers(stage, w, h);
  const [lit, setLit] = useState<WordView | null>(null);
  const [open, setOpen] = useState<{ word: WordView; anchor: HTMLElement } | null>(null);
  const show = useCallback((word: WordView, anchor: HTMLElement) => setOpen({ word, anchor }), []);
  const close = useCallback(() => setOpen(null), []);

  const { title, lede, button, newer, gauge } = stage;
  const column = columnOf({ w, h });
  const at = (recall: number) => depthOf(column, depthIn(gauge!, recall));
  const pinned = open?.word ?? lit;
  return (
    <section className="hero" style={{ height: layout.height }}>
      <div className="headline">
        <h1>
          <span>{title[0]}</span> <span>{title[1]}</span>
        </h1>
        <p>{lede}</p>
      </div>
      <Coracle {...button} />
      {gauge && (
        <div className="gauge" aria-hidden="true" style={{ top: `calc(var(--sea) + ${at(gauge.marks[0]!)}px)`, height: at(gauge.marks.at(-1)!) - at(gauge.marks[0]!) }}>
          {gauge.marks.map((mark) => (
            <b key={mark} style={{ top: at(mark) - at(gauge.marks[0]!) }}>
              {mark === 0.9 && !phone ? gauge.label : percent(mark)}
            </b>
          ))}
          {pinned?.card && <i style={{ top: at(pinned.strength) - at(gauge.marks[0]!) }}>{percent(pinned.strength)}</i>}
        </div>
      )}
      {newer.length > 0 && !phone && (
        <p className="newer" style={{ left: layout.lure.x, top: `calc(var(--sea) + ${layout.lure.y + 84}px)` }}>
          <b>{plan.fresh.length}</b> từ mới
        </p>
      )}
      <p className="hint" style={{ bottom: layout.hintBottom }}>
        {around > 0 && (
          <Link to="/kho" query={gauge?.top === TOP ? { 'trang-thai': 'fading' } : {}}>
            Còn {around} từ nữa quanh đây
          </Link>
        )}
        <span>{HINT}</span>
      </p>
      <SinkingWords swimmers={swimmers} reading={open?.word.id ?? null} onLit={setLit} onOpen={show} />
      {open && <WordBubble word={open.word} anchor={open.anchor} onClose={close} />}
    </section>
  );
}

const TOP = 0.93;
const depthIn = ({ top, bottom }: Gauge, recall: number) => Math.min(1, Math.max(0, (top - recall) / (top - bottom)));

function stageOf({ queue, sinking, fresh, later, minutes }: Plan, now: number): Stage {
  if (sinking.length) {
    // Bỏ học lâu ngày thì có từ chỉ còn nhớ 20%, thước phải kéo dài theo.
    const least = Math.min(0.5, Math.floor(sinking[0]!.strength * 10) / 10);
    const step = least < 0.3 ? 0.2 : 0.1;
    const marks = Array.from({ length: Math.round((0.9 - least) / step) + 1 }, (_, i) => Math.round((0.9 - i * step) * 10) / 10);
    return {
      title: [`${sinking.length} từ`, 'đang chìm'],
      lede: `Kéo hết lên chừng ${minutes} phút${fresh.length ? `, có ${fresh.length} từ mới` : ''}.`,
      button: { label: `Kéo ${queue.length} từ lên`, to: '/on' },
      swimmers: sinking, newer: fresh, gauge: { top: TOP, bottom: Math.min(...marks) - 0.02, marks, label: 'nhớ 90%, tới lượt ôn' },
    };
  }
  if (queue.length) {
    const all = fresh.length === queue.length;
    return {
      title: all ? [`${fresh.length} từ mới`, 'đợi bạn học'] : [`${queue.length} từ`, 'cần nhắc lại'],
      lede: `Hết chừng ${minutes} phút.`,
      button: { label: 'Bắt đầu ôn', to: '/on' },
      swimmers: all ? fresh : queue.filter((w) => w.status !== 'new'), newer: all ? [] : fresh, gauge: null,
    };
  }
  const next = later[0];
  return {
    title: ['Biển lặng,', 'hết từ ôn'],
    lede: next ? (
      <>
        Từ chìm sớm nhất là {next.term}, {whenText(next.card!.due, now)}.{' '}
        <Link to="/on" query={{ tu: later.slice(0, 10).map((w) => w.id).join('|') }}>Ôn sớm {Math.min(10, later.length)} từ</Link>
      </>
    ) : 'Mọi từ trong kho đều là từ bạn đã biết. Đọc thêm một bài để gặp từ mới.',
    button: { label: 'Đi đọc bài', to: '/doc' },
    swimmers: later, newer: [], gauge: next ? { top: 1, bottom: 0.895, marks: [1, 0.98, 0.96, 0.94, 0.92, 0.9], label: 'nhớ 90%, tới lượt ôn' } : null,
  };
}

const measure = document.createElement('canvas').getContext('2d')!;
function widthOf(text: string, font: string): number {
  measure.font = font;
  return measure.measureText(text).width;
}

/** Chọn những con được thả ra và tìm chỗ đậu cho từng con. */
function useSwimmers({ swimmers: words, newer, gauge }: Stage, w: number, h: number) {
  const phone = w < 760;
  const fonts = useFonts('600 19px "Literata Variable"');
  return useMemo(() => {
    const shown = words.slice(0, MOST);
    const quiet = phone ? [] : newer.slice(0, NEWER);
    const lay = (hint: string) => layoutHero(
      { w, h },
      shown.map((word) => ({
        id: word.id, width: 58 + widthOf(word.term, '600 19px "Literata Variable", serif'),
        // Làm tròn để từ chìm thêm chút xíu mỗi phút không làm cả đàn đổi chỗ.
        depth: gauge ? Math.round(depthIn(gauge, word.strength) * 50) / 50 : 0.08 + randomFrom(squidOf(word).seed)() * 0.84,
      })),
      { gaugeLabel: gauge && !phone ? widthOf(gauge.label, '500 15px "Signika Variable"') : 0, newer: quiet.length, hint: widthOf(hint, '600 17px "Signika Variable"') },
    );
    let layout = lay(phone ? '' : HINT);
    const around = () => words.length - layout.spots.size;
    // Có từ bị giấu thì câu nhắc dài ra, phải xếp lại cho khỏi đè.
    if (around()) layout = lay(`Còn ${around()} từ nữa quanh đây ${phone ? '' : HINT}`);
    const cast = (word: WordView, isQuiet: boolean, i: number): Swimmer => ({
      ...squidOf(word), key: word.id, word, quiet: isQuiet, size: isQuiet ? 34 : phone ? 40 : 47, delay: isQuiet ? 1.1 + i * 0.09 : 0.25 + i * 0.05, show: true,
      home: isQuiet ? aroundLure(layout.lure, i, quiet.length) : layout.spots.get(word.id)!,
    });
    const swimmers = [...shown.filter((word) => layout.spots.has(word.id)).map((word, i) => cast(word, false, i)), ...quiet.map((word, i) => cast(word, true, i))];
    return { swimmers, layout, around: around() };
    // `fonts` đổi khi phông chữ tải xong: bề ngang của chữ lúc đó mới đúng.
  }, [words, newer, gauge, phone, w, h, fonts]);
}

function useFonts(font: string): boolean {
  const [ready, setReady] = useState(() => document.fonts.check(font));
  useEffect(() => {
    let current = true;
    void document.fonts.load(font).then(() => current && setReady(true));
    return () => {
      current = false;
    };
  }, [font]);
  return ready;
}
