import { buildGraph, EDGE_LABEL, type EdgeKind, type GraphEdge, normalizeTerm } from '@lexiflow/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useData, type WordView } from '../../app/data.tsx';
import { Link, wordPath } from '../../app/router.tsx';
import { db } from '../../app/services.ts';
import { CompareDialog } from '../../ui/CompareDialog.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { inkLevel, posLabel, SpeakButton, StatusMark } from '../../ui/words.tsx';
import './graph.css';
import { EDGE_STYLE, WordMap } from './WordMap.ts';

const KINDS: readonly EdgeKind[] = ['confused', 'family', 'synonym', 'source', 'topic'];
const MAX_WORDS = 400;
/** "Nằm trong cụm" đi chung nút lọc với "cùng họ từ" vì đều là quan hệ về mặt chữ. */
const filterOf = (kind: EdgeKind): EdgeKind => (kind === 'contains' ? 'family' : kind);
const FILTER_LABEL: Partial<Record<EdgeKind, string>> = { family: 'Cùng họ, cùng cụm' };

export default function GraphPage() {
  const { words, byId, device } = useData();
  const reviews = useLiveQuery(() => db.reviews.filter((r) => !r.deleted).toArray());
  const contexts = useMemo(() => words.flatMap((w) => w.contexts), [words]);
  const edges = useMemo(() => (reviews ? buildGraph(words, contexts, reviews) : null), [words, contexts, reviews]);
  const [hidden, setHidden] = useState<ReadonlySet<EdgeKind>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [comparing, setComparing] = useState<WordView | null>(null);

  const visible = useMemo(() => {
    const kept = (edges ?? []).filter((e) => !hidden.has(filterOf(e.kind)));
    const degree = new Map<string, number>();
    for (const e of kept) for (const id of [e.a, e.b]) degree.set(id, (degree.get(id) ?? 0) + e.weight);
    const ids = new Set([...degree].sort((a, b) => b[1] - a[1]).slice(0, MAX_WORDS).map(([id]) => id));
    return { ids, edges: kept.filter((e) => ids.has(e.a) && ids.has(e.b)), linked: degree.size };
  }, [edges, hidden]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const map = useRef<WordMap | null>(null);
  useEffect(() => {
    if (!canvas.current) return;
    map.current = new WordMap(canvas.current, setSelected);
    const recolor = () => map.current?.recolor();
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    scheme.addEventListener('change', recolor);
    return () => (scheme.removeEventListener('change', recolor), map.current?.destroy());
  }, [edges !== null && edges.length > 0]);
  // Chỉ xếp lại bản đồ khi tập từ hoặc quan hệ đổi, không phải mỗi phút khi mực phai thêm một chút.
  const shape = useMemo(() => `${[...visible.ids].join()}|${visible.edges.length}`, [visible]);
  useEffect(() => {
    map.current?.setData([...visible.ids].flatMap((id) => (byId.has(id) ? [{ id, term: byId.get(id)!.term, ink: inkLevel(byId.get(id)!.strength) }] : [])), visible.edges);
  }, [shape]);
  useEffect(() => map.current?.recolor(), [device.theme]);
  useEffect(() => map.current?.select(selected), [selected, shape]);

  if (!edges) return null;
  if (!edges.length) {
    return (
      <div className="page stack">
        <h1>Bản đồ từ</h1>
        <p className="lede">Bản đồ hiện ra khi bạn có vài từ dính dáng tới nhau: cùng họ, dễ nhầm, cùng một bài đọc.</p>
        <p>
          <Link to="/doc" className="btn btn-ink">
            Mở một bài để nhặt từ
          </Link>
        </p>
      </div>
    );
  }
  const pick = (id: string) => (setSelected(id), map.current?.select(id, true));
  const toggle = (kind: EdgeKind) => setHidden((old) => (old.has(kind) ? new Set([...old].filter((k) => k !== kind)) : new Set(old).add(kind)));
  const word = selected ? byId.get(selected) : undefined;
  const loose = words.filter((w) => w.kind !== 'sentence').length - visible.linked;

  return (
    <div className="page graph">
      <header className="graph-head">
        <h1>Bản đồ từ</h1>
        <div className="graph-filters" role="group" aria-label="Loại liên hệ đang hiện">
          {KINDS.map((kind) => {
            const count = edges.filter((e) => filterOf(e.kind) === kind).length;
            const { color, width, dash } = EDGE_STYLE[kind];
            if (!count) return null;
            return (
              <button key={kind} type="button" aria-pressed={!hidden.has(kind)} onClick={() => toggle(kind)}>
                <svg width="26" height="10" aria-hidden="true">
                  <line x1="1" x2="25" y1="5" y2="5" style={{ stroke: `var(${color})` }} strokeWidth={Math.max(1.2, width)} strokeDasharray={dash.join(' ')} />
                </svg>
                {FILTER_LABEL[kind] ?? EDGE_LABEL[kind]} <span className="num soft">{count}</span>
              </button>
            );
          })}
        </div>
      </header>
      <div className="graph-main">
        <div className="graph-canvas">
          <canvas ref={canvas} role="img" aria-label={`Bản đồ ${visible.ids.size} từ và ${visible.edges.length} liên hệ. Dùng ô tìm và danh sách bên cạnh để xem bằng bàn phím.`} />
          <div className="graph-zoom">
            <button type="button" className="icon-btn" aria-label="Phóng to" onClick={() => map.current?.zoomBy(1.3)}>
              <Icon name="plus" />
            </button>
            <button type="button" className="icon-btn" aria-label="Thu nhỏ" onClick={() => map.current?.zoomBy(1 / 1.3)}>
              <Icon name="minus" />
            </button>
            <button type="button" className="btn btn-small" onClick={() => map.current?.fit()}>
              Thấy hết
            </button>
          </div>
        </div>
        <aside className="graph-side" aria-label="Từ đang chọn">
          <Finder words={words} ids={visible.ids} onPick={pick} />
          {word ? (
            <Neighbours word={word} edges={edges} byId={byId} onPick={pick} onCompare={setComparing} />
          ) : (
            <p className="soft">Bấm một từ để xem nó dính tới những từ nào. Chữ càng nhạt là càng sắp quên.</p>
          )}
          <p className="origin">
            {visible.linked > MAX_WORDS && `Đang hiện ${MAX_WORDS} từ nhiều liên hệ nhất. `}
            {loose > 0 && `${loose} từ chưa dính với từ nào nên không có trên bản đồ.`}
          </p>
        </aside>
      </div>
      <details className="graph-table">
        <summary>Xem dạng bảng</summary>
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
      </details>
      {word && comparing && <CompareDialog a={word} b={comparing} onClose={() => setComparing(null)} />}
    </div>
  );
}

function Finder({ words, ids, onPick }: { words: readonly WordView[]; ids: ReadonlySet<string>; onPick(id: string): void }) {
  const [text, setText] = useState('');
  const key = normalizeTerm(text);
  const found = key ? words.filter((w) => ids.has(w.id) && w.term.toLowerCase().includes(key)).sort((a, b) => a.term.length - b.term.length).slice(0, 6) : [];
  return (
    <form
      className="graph-find"
      onSubmit={(e) => {
        e.preventDefault();
        if (found[0]) (onPick(found[0].id), setText(''));
      }}
    >
      <input className="input" type="search" value={text} placeholder="Tìm trên bản đồ" aria-label="Tìm từ trên bản đồ" onChange={(e) => setText(e.target.value)} />
      {key && (
        <ul>
          {found.map((w) => (
            <li key={w.id}>
              <button type="button" className="en" lang="en" onClick={() => (onPick(w.id), setText(''))}>
                {w.term}
              </button>
            </li>
          ))}
          {!found.length && <li className="soft">Không có từ này trên bản đồ</li>}
        </ul>
      )}
    </form>
  );
}

const ORDER: readonly EdgeKind[] = ['confused', 'family', 'contains', 'synonym', 'source', 'topic'];

function Neighbours({ word, edges, byId, onPick, onCompare }: { word: WordView; edges: readonly GraphEdge[]; byId: ReadonlyMap<string, WordView>; onPick(id: string): void; onCompare(w: WordView): void }) {
  const near = edges.filter((e) => e.a === word.id || e.b === word.id).map((e) => ({ kind: e.kind, other: byId.get(e.a === word.id ? e.b : e.a) }));
  return (
    <div className="graph-word">
      <h2 className="en" lang="en">
        {word.term} <SpeakButton text={word.term} />
      </h2>
      <p>
        {word.meaning || 'Chưa ghi nghĩa'} <span className="soft">{posLabel(word)}</span>
      </p>
      <p>
        <StatusMark status={word.status} /> <Link to={wordPath(word.id)}>Mở trong kho</Link>
      </p>
      <dl>
        {ORDER.map((kind) => {
          const list = near.flatMap((n) => (n.kind === kind && n.other ? [n.other] : []));
          return (
            list.length > 0 && (
              <div key={kind}>
                <dt>{EDGE_LABEL[kind]}</dt>
                <dd>
                  {list.map((w) => (
                    <span key={w.id}>
                      <button type="button" className="link en" lang="en" onClick={() => onPick(w.id)}>
                        {w.term}
                      </button>
                      {kind === 'confused' && (
                        <button type="button" className="btn btn-small" onClick={() => onCompare(w)}>
                          So sánh
                        </button>
                      )}
                    </span>
                  ))}
                </dd>
              </div>
            )
          );
        })}
      </dl>
    </div>
  );
}
