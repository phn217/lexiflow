import { buildGraph, EDGE_LABEL, type EdgeKind } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { Link } from '../../app/router.tsx';
import { db } from '../../app/services.ts';
import { useSeaSize, useShot } from '../../sea/index.ts';
import { clamp, randomFrom } from '../../sea/waves.ts';
import { CompareDialog } from '../../ui/CompareDialog.tsx';
import { Dialog } from '../../ui/Dialog.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { squidOf } from '../../ui/Squid.tsx';
import './graph.css';
import { CORDS, type MapWord, NetMap } from './NetMap.ts';
import { Finder, MixedPairs, Neighbours } from './NetSide.tsx';

const KINDS: readonly EdgeKind[] = ['confused', 'family', 'synonym', 'source', 'topic'];
const MAX_WORDS = 400;
/** "Nằm trong cụm" đi chung nút lọc với "cùng họ từ" vì đều là quan hệ về mặt chữ. */
const filterOf = (kind: EdgeKind): EdgeKind => (kind === 'contains' ? 'family' : kind);
const FILTER_LABEL: Partial<Record<EdgeKind, string>> = { family: 'Cùng họ, cùng cụm' };

/** Từ chưa ôn thì chưa có độ sâu, nên thả lửng ở khoảng giữa. */
function mapWord(word: WordView): MapWord {
  const { skin, seed } = squidOf(word);
  return { id: word.id, term: word.term, skin, seed, depth: word.card ? clamp((1 - word.strength) / 0.55, 0, 1) : 0.25 + randomFrom(seed)() * 0.4 };
}

export default function GraphPage() {
  useShot('net');
  const { words, byId } = useData();
  const { w, h, phone } = useSeaSize();
  const reviews = useLiveQuery(() => db.reviews.filter((r) => !r.deleted).toArray());
  const contexts = useMemo(() => words.flatMap((word) => word.contexts), [words]);
  const edges = useMemo(() => (reviews ? buildGraph(words, contexts, reviews) : null), [words, contexts, reviews]);
  const [hidden, setHidden] = useState<ReadonlySet<EdgeKind>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [comparing, setComparing] = useState<[WordView, WordView] | null>(null);
  const [asTable, setAsTable] = useState(false);

  const visible = useMemo(() => {
    const kept = (edges ?? []).filter((e) => !hidden.has(filterOf(e.kind)));
    const degree = new Map<string, number>();
    for (const e of kept) for (const id of [e.a, e.b]) degree.set(id, (degree.get(id) ?? 0) + e.weight);
    const ids = new Set([...degree].sort((a, b) => b[1] - a[1]).slice(0, MAX_WORDS).map(([id]) => id));
    return { ids, edges: kept.filter((e) => ids.has(e.a) && ids.has(e.b)), linked: degree.size };
  }, [edges, hidden]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const head = useRef<HTMLElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const map = useRef<NetMap | null>(null);
  /** Tìm bằng ô chữ thì đưa từ vào giữa, còn bấm thẳng vào con mực thì lưới đứng yên. */
  const bringToCenter = useRef(false);
  const ready = edges !== null && edges.length > 0;
  useLayoutEffect(() => {
    if (!canvas.current) return;
    map.current = new NetMap(canvas.current, setSelected);
    return () => map.current?.destroy();
  }, [ready]);
  useLayoutEffect(() => {
    if (!ready) return;
    const side = dock.current!.getBoundingClientRect();
    map.current!.setRoom({ top: head.current!.getBoundingClientRect().bottom + 8, right: phone ? 12 : w - side.left + 12, bottom: phone ? h - side.top + 10 : 34, left: phone ? 12 : 34 });
  }, [ready, w, h, phone, selected]);
  // Chỉ xếp lại lưới khi tập từ hoặc quan hệ đổi, không phải mỗi phút khi các từ chìm thêm một chút.
  const shape = useMemo(() => `${[...visible.ids].join()}|${visible.edges.length}`, [visible]);
  useLayoutEffect(() => {
    map.current?.setData([...visible.ids].flatMap((id) => (byId.has(id) ? [mapWord(byId.get(id)!)] : [])), visible.edges);
  }, [ready, shape]);
  useEffect(() => {
    map.current?.select(selected, bringToCenter.current);
    bringToCenter.current = false;
  }, [selected, shape]);

  if (!edges) return null;
  if (!ready) {
    return (
      <div className="page stack">
        <h1>Bản đồ từ</h1>
        <p className="lede">Lưới sẽ giăng ra khi bạn có vài từ dính dáng tới nhau: cùng họ, dễ nhầm, hoặc cùng một bài đọc.</p>
        <p>
          <Link to="/doc" className="btn btn-main">
            Mở một bài để nhặt từ
          </Link>
        </p>
      </div>
    );
  }
  const pick = (id: string) => {
    bringToCenter.current = true;
    if (id === selected) map.current?.select(id, true);
    setSelected(id);
  };
  const toggle = (kind: EdgeKind) => setHidden((old) => (old.has(kind) ? new Set([...old].filter((k) => k !== kind)) : new Set(old).add(kind)));
  const word = selected ? byId.get(selected) : undefined;
  const loose = words.filter((v) => v.kind !== 'sentence').length - new Set(edges.flatMap((e) => [e.a, e.b])).size;

  return (
    <div className="net">
      <canvas ref={canvas} className="net-canvas" role="img" aria-label={`Lưới ${visible.ids.size} từ và ${visible.edges.length} liên hệ. Dùng ô tìm và danh sách bên cạnh để xem bằng bàn phím.`} />
      <header ref={head} className="net-head">
        <h1>Bản đồ từ</h1>
        <div className="net-cords" role="group" aria-label="Loại liên hệ đang hiện">
          {KINDS.map((kind) => {
            const count = edges.filter((e) => filterOf(e.kind) === kind).length;
            const { color, width, dash } = CORDS[kind];
            if (!count) return null;
            return (
              <button key={kind} type="button" aria-pressed={!hidden.has(kind)} onClick={() => toggle(kind)}>
                <svg width="30" height="14" aria-hidden="true">
                  <path d="M2 4q13 9 26 0" fill="none" stroke={color} strokeWidth={Math.max(1.6, width)} strokeDasharray={dash.join(' ')} strokeLinecap="round" />
                </svg>
                {FILTER_LABEL[kind] ?? EDGE_LABEL[kind]} <b className="num">{count}</b>
              </button>
            );
          })}
        </div>
      </header>
      <div ref={dock} className="net-dock">
        <div className="net-zoom" role="group" aria-label="Phóng to thu nhỏ">
          <button type="button" className="icon-btn" aria-label="Phóng to" onClick={() => map.current?.zoomBy(1.4)}>
            <Icon name="plus" />
          </button>
          <button type="button" className="icon-btn" aria-label="Thu nhỏ" onClick={() => map.current?.zoomBy(1 / 1.4)}>
            <Icon name="minus" />
          </button>
          <button type="button" onClick={() => map.current?.fit()}>
            Thấy hết
          </button>
          <button type="button" onClick={() => setAsTable(true)}>
            Xem dạng bảng
          </button>
        </div>
        <aside className="panel net-side" aria-label="Từ đang chọn">
          <Finder words={words} ids={visible.ids} onPick={pick} />
          {word ? (
            <Neighbours key={word.id} word={word} edges={edges} byId={byId} onPick={pick} onCompare={(other) => setComparing([word, other])} onClose={() => setSelected(null)} />
          ) : (
            <div className="net-idle">
              <p>Bấm một con mực để xem nó dính tới những từ nào. Con nào nằm càng sâu, càng bạc màu là từ càng sắp quên.</p>
              <MixedPairs edges={edges} byId={byId} onCompare={(a, b) => setComparing([a, b])} />
              <p className="origin">
                {visible.linked > MAX_WORDS && `Đang hiện ${MAX_WORDS} từ nhiều liên hệ nhất. `}
                {loose > 0 && `${loose} từ chưa dính với từ nào nên không có trong lưới.`}
              </p>
            </div>
          )}
        </aside>
      </div>
      {comparing && <CompareDialog a={comparing[0]} b={comparing[1]} onClose={() => setComparing(null)} />}
      {asTable && (
        <Dialog title="Từ nào dính với từ nào" onClose={() => setAsTable(false)}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Từ</th>
                <th>Liên hệ</th>
                <th>Từ</th>
              </tr>
            </thead>
            <tbody>
              {visible.edges.filter((e) => e.kind !== 'topic').slice(0, 300).map((e) => (
                <tr key={`${e.a} ${e.b}`}>
                  <td className="en">{byId.get(e.a)?.term}</td>
                  <td>{EDGE_LABEL[e.kind]}</td>
                  <td className="en">{byId.get(e.b)?.term}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Dialog>
      )}
    </div>
  );
}
