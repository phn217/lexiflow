/** Khung bên cạnh lưới: tìm một từ, xem nó dính tới những từ nào, mở phần so sánh. Dùng được trọn vẹn bằng bàn phím. */
import { EDGE_LABEL, type EdgeKind, type GraphEdge, normalizeTerm } from '@lexiflow/core';
import { useState } from 'react';
import type { WordView } from '../../app/data.tsx';
import { Link, wordPath } from '../../app/router.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { SquidIcon, squidOf } from '../../ui/Squid.tsx';
import { posLabel, SpeakButton, StatusMark } from '../../ui/words.tsx';

type Words = ReadonlyMap<string, WordView>;
const ORDER: readonly EdgeKind[] = ['confused', 'family', 'contains', 'synonym', 'source', 'topic'];
const MAX_PAIRS = 5;

export function Finder({ words, ids, onPick }: { words: readonly WordView[]; ids: ReadonlySet<string>; onPick(id: string): void }) {
  const [text, setText] = useState('');
  const key = normalizeTerm(text);
  const found = key ? words.filter((w) => ids.has(w.id) && w.term.toLowerCase().includes(key)).sort((a, b) => a.term.length - b.term.length).slice(0, 6) : [];
  return (
    <form
      className="net-find"
      onSubmit={(e) => {
        e.preventDefault();
        if (found[0]) (onPick(found[0].id), setText(''));
      }}
    >
      <Icon name="search" />
      <input className="input" type="search" value={text} placeholder="Tìm trong lưới" aria-label="Tìm từ trên bản đồ" autoCapitalize="none" autoComplete="off" onChange={(e) => setText(e.target.value)} />
      {key && (
        <ul>
          {found.map((w) => (
            <li key={w.id}>
              <button type="button" className="en" lang="en" onClick={() => (onPick(w.id), setText(''))}>
                <SquidIcon {...squidOf(w)} size={26} /> {w.term}
              </button>
            </li>
          ))}
          {!found.length && <li className="soft">Không có từ này trong lưới</li>}
        </ul>
      )}
    </form>
  );
}

/** Những cặp hay lẫn nhất, để so sánh được ngay mà chưa cần chọn từ nào. */
export function MixedPairs({ edges, byId, onCompare }: { edges: readonly GraphEdge[]; byId: Words; onCompare(a: WordView, b: WordView): void }) {
  const pairs = edges
    .filter((e) => e.kind === 'confused')
    .sort((x, y) => y.weight - x.weight)
    .flatMap((e) => (byId.has(e.a) && byId.has(e.b) ? [[byId.get(e.a)!, byId.get(e.b)!] as const] : []))
    .slice(0, MAX_PAIRS);
  if (!pairs.length) return null;
  return (
    <section className="net-pairs">
      <h2>Cặp dễ nhầm</h2>
      <ul>
        {pairs.map(([a, b]) => (
          <li key={`${a.id} ${b.id}`}>
            <button type="button" className="en" lang="en" onClick={() => onCompare(a, b)}>
              <SquidIcon {...squidOf(a)} size={30} />
              <span>
                {a.term} <i lang="vi">và</i> {b.term}
              </span>
              <SquidIcon {...squidOf(b)} size={30} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface NeighboursProps {
  word: WordView;
  edges: readonly GraphEdge[];
  byId: Words;
  onPick(id: string): void;
  onCompare(other: WordView): void;
  onClose(): void;
}
export function Neighbours({ word, edges, byId, onPick, onCompare, onClose }: NeighboursProps) {
  const near = edges.filter((e) => e.a === word.id || e.b === word.id).map((e) => ({ kind: e.kind, other: byId.get(e.a === word.id ? e.b : e.a) }));
  return (
    <div className="net-word">
      <header>
        <h2 className="en" lang="en">
          {word.term}
        </h2>
        <SpeakButton text={word.term} />
        <button type="button" className="icon-btn" aria-label="Bỏ chọn từ này" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      <p>
        {word.meaning || 'Chưa ghi nghĩa'} <span className="soft">{posLabel(word)}</span>
      </p>
      <p className="net-word-status">
        <StatusMark status={word.status} /> <Link to={wordPath(word.id)}>Mở trong kho</Link>
      </p>
      <dl>
        {ORDER.map((kind) => {
          const list = near.flatMap((n) => (n.kind === kind && n.other ? [n.other] : []));
          return (
            list.length > 0 && (
              <div key={kind}>
                <dt>{EDGE_LABEL[kind]}</dt>
                {list.map((w) => (
                  <dd key={w.id}>
                    <button type="button" className="net-near en" lang="en" onClick={() => onPick(w.id)}>
                      <SquidIcon {...squidOf(w)} size={30} /> {w.term}
                    </button>
                    {kind === 'confused' && (
                      <button type="button" className="btn btn-small" onClick={() => onCompare(w)}>
                        So sánh
                      </button>
                    )}
                  </dd>
                ))}
              </div>
            )
          );
        })}
      </dl>
    </div>
  );
}
