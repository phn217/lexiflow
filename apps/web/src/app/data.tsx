import { type LearningStatus, type MemoryCard, recall, statusOf, type Word, type WordContext } from '@lexiflow/core';
import { aiAvailable, DEFAULT_DEVICE, DEFAULT_PREFERENCES, type DeviceSettings, getConnection, getDevice, getPreferences, type Preferences } from '@lexiflow/store';
import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, type ReactNode, use, useEffect, useMemo, useState } from 'react';
import { db } from './services.ts';

export interface WordView extends Word {
  card: MemoryCard | undefined;
  status: LearningStatus;
  /** Còn nhớ mấy phần, 0..1. Từ chưa ôn hoặc đã biết sẵn thì coi như nhớ trọn. */
  strength: number;
  contexts: WordContext[];
}

interface AppData {
  ready: boolean;
  now: number;
  words: WordView[];
  byId: ReadonlyMap<string, WordView>;
  cards: ReadonlyMap<string, MemoryCard>;
  preferences: Preferences;
  device: DeviceSettings;
}

const Data = createContext<AppData | null>(null);
const EMPTY: never[] = [];

/** Giữ kho từ trong bộ nhớ và tự cập nhật mỗi khi dữ liệu đổi, kể cả khi extension lưu từ ở thẻ khác. */
export function DataProvider({ children }: { children: ReactNode }) {
  const rows = useLiveQuery(() => db.words.filter((w) => !w.deleted).toArray());
  const cardRows = useLiveQuery(() => db.cards.toArray());
  const contextRows = useLiveQuery(() => db.contexts.filter((c) => !c.deleted).toArray());
  const preferences = useLiveQuery(() => getPreferences(db));
  const device = useLiveQuery(() => getDevice(db));
  const now = useMinute();

  const cards = useMemo(() => new Map((cardRows ?? EMPTY).map((c: MemoryCard) => [c.id, c])), [cardRows]);
  const contexts = useMemo(() => {
    const map = new Map<string, WordContext[]>();
    for (const c of contextRows ?? EMPTY) (map.get(c.wordId) ?? map.set(c.wordId, []).get(c.wordId)!).push(c);
    for (const list of map.values()) list.sort((a, b) => b.createdAt - a.createdAt);
    return map;
  }, [contextRows]);
  const words = useMemo(
    () =>
      (rows ?? EMPTY).map((w: Word): WordView => {
        const card = cards.get(w.id);
        return { ...w, card, status: statusOf(card, w.known, now), strength: card && !w.known ? recall(card, now) : 1, contexts: contexts.get(w.id) ?? EMPTY };
      }),
    [rows, cards, contexts, now],
  );
  const value = useMemo<AppData>(
    () => ({
      ready: rows !== undefined && cardRows !== undefined && contextRows !== undefined && preferences !== undefined && device !== undefined,
      now, words, cards,
      byId: new Map(words.map((w) => [w.id, w])),
      preferences: preferences ?? DEFAULT_PREFERENCES,
      device: device ?? DEFAULT_DEVICE,
    }),
    [rows, cardRows, contextRows, preferences, device, now, words, cards],
  );
  return <Data value={value}>{children}</Data>;
}

export function useData(): AppData {
  const data = use(Data);
  if (!data) throw new Error('useData phải nằm trong DataProvider');
  return data;
}

/** Giờ hiện tại, nhích mỗi phút và khi quay lại thẻ, để từ nào đang chìm luôn đúng. */
function useMinute(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => document.hidden || setNow(Date.now());
    const timer = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => (clearInterval(timer), document.removeEventListener('visibilitychange', tick));
  }, []);
  return now;
}

export function useConnection() {
  return useLiveQuery(() => getConnection(db));
}

/** null khi còn chưa biết. */
export function useAi(): boolean | null {
  const connection = useConnection();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let current = true;
    if (connection !== undefined) void aiAvailable(db).then((v) => current && setEnabled(v));
    return () => {
      current = false;
    };
  }, [connection]);
  return enabled;
}
