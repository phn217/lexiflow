import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { Link, navigate, useRoute, wordPath } from '../../app/router.tsx';
import { useSeaSize, useShot } from '../../sea/index.ts';
import { Guard } from '../../ui/Guard.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { AddWordDialog } from './AddWordDialog.tsx';
import { BulkBar } from './BulkBar.tsx';
import { FilterBar } from './FilterBar.tsx';
import { DEFAULT_SORT, filterWords, type LibraryFilter, readFilter, writeFilter } from './filter.ts';
import './library.css';
import { TransferDialog } from './TransferDialog.tsx';
import { WordList } from './WordList.tsx';
import { WordPanel } from './WordPanel.tsx';

const NONE: ReadonlySet<string> = new Set();

/** Kho từ: cuộn xuống là lặn xuống. Từ nhớ chắc ở gần mặt nước, từ sắp quên nằm dưới sâu. */
export function LibraryPage({ selected }: { selected: string | undefined }) {
  const { words, byId } = useData();
  const { query } = useRoute();
  const { phone } = useSeaSize();
  useShot('library');
  const filter = useMemo(() => readFilter(query), [query]);
  const deferred = useDeferredValue(filter);
  const shown = useMemo(() => filterWords(words, deferred), [words, deferred]);
  const [picked, setPicked] = useState(NONE);
  const [picking, setPicking] = useState(false);
  const [dialog, setDialog] = useState<'add' | 'transfer' | null>(null);

  // Chỗ khác dẫn tới đây để nhập từ. Mở hộp rồi bỏ dấu đó khỏi địa chỉ, để tải lại trang không mở lần nữa.
  useEffect(() => {
    if (!query.has('nhap')) return;
    setDialog('transfer');
    navigate('/kho', {}, { replace: true });
  }, [query]);

  const change = (patch: Partial<LibraryFilter>) => navigate(selected ? wordPath(selected) : '/kho', writeFilter({ ...filter, ...patch }), { replace: true });
  const toggle = useCallback((id: string) => setPicked((old) => (old.has(id) ? new Set([...old].filter((x) => x !== id)) : new Set(old).add(id))), []);
  const unpick = () => (setPicked(NONE), setPicking(false));
  const chosen = useMemo(() => shown.filter((w) => picked.has(w.id)), [shown, picked]);
  const active = Object.keys(writeFilter({ ...filter, sort: DEFAULT_SORT })).length > 0;
  // Màn rộng lúc nào cũng có một từ mở sẵn bên cạnh. Điện thoại thì đợi bấm vào từ mới kéo khung lên.
  const open = selected ? byId.get(selected) : phone ? undefined : shown[0];

  return (
    <div className={`page library${open || selected ? '' : ' is-bare'}`}>
      <div className="library-list">
        <header className="page-head">
          <h1>Kho từ</h1>
          <div className="row">
            <button type="button" className="btn" onClick={() => setDialog('transfer')}>
              Nhập, xuất
            </button>
            <button type="button" className="btn btn-main" onClick={() => setDialog('add')}>
              <Icon name="plus" /> Thêm từ
            </button>
          </div>
        </header>

        {words.length === 0 ? (
          <Empty onAdd={() => setDialog('add')} onImport={() => setDialog('transfer')} />
        ) : (
          <>
            <FilterBar words={words} filter={filter} onChange={change} />
            <p className="library-count" role="status">
              {shown.length === words.length ? `${words.length} từ` : `${shown.length} trong ${words.length} từ`}
              {active && (
                <button type="button" className="link" onClick={() => navigate('/kho', {}, { replace: true })}>
                  Bỏ lọc
                </button>
              )}
              {shown.length > 0 && (
                <button type="button" className="link" onClick={() => (chosen.length === shown.length ? unpick() : setPicked(new Set(shown.map((w) => w.id))))}>
                  {chosen.length === shown.length ? 'Bỏ chọn' : 'Chọn cả'}
                </button>
              )}
              {shown.length > 0 && chosen.length === 0 && (
                <button type="button" className="link" aria-pressed={picking} onClick={() => setPicking(!picking)}>
                  {picking ? 'Thôi chọn' : 'Chọn từng từ'}
                </button>
              )}
            </p>
            {shown.length ? (
              <WordList words={shown} filter={filter} picked={picked} picking={picking || chosen.length > 0} onToggle={toggle} current={open?.id} />
            ) : (
              <p className="library-none">
                Không có từ nào khớp. {filter.search ? 'Thử tìm bằng nghĩa tiếng Việt, gõ không dấu cũng được.' : 'Bỏ bớt một điều kiện lọc xem sao.'}
              </p>
            )}
          </>
        )}
      </div>

      {(open || selected) && (
        <>
          {selected && phone && <Link to="/kho" query={writeFilter(filter)} className="library-scrim" aria-hidden="true" tabIndex={-1} />}
          <aside className={`panel word-panel${selected ? ' is-open' : ''}`} aria-label="Chi tiết từ">
            <Guard key={open?.id}>{open ? <WordPanel word={open} closeQuery={writeFilter(filter)} /> : <Missing />}</Guard>
          </aside>
        </>
      )}
      {chosen.length > 0 && <BulkBar words={chosen} onDone={unpick} />}
      {dialog === 'add' && <AddWordDialog onClose={() => setDialog(null)} />}
      {dialog === 'transfer' && <TransferDialog words={words} filtered={shown} onClose={() => setDialog(null)} />}
    </div>
  );
}

function Missing() {
  return (
    <div className="word-body">
      <p>Từ này không còn trong kho.</p>
      <p>
        <Link to="/kho">Đóng</Link>
      </p>
    </div>
  );
}

function Empty({ onAdd, onImport }: { onAdd(): void; onImport(): void }) {
  return (
    <div className="stack">
      <p className="lede">Kho còn trống. Từ bạn lưu khi đọc sẽ nằm ở đây, kèm câu gốc và đường dẫn về bài đó.</p>
      <div className="row">
        <Link to="/doc" className="btn btn-main">
          Đọc thử một bài
        </Link>
        <button type="button" className="btn" onClick={onImport}>
          Nhập danh sách có sẵn
        </button>
        <button type="button" className="btn" onClick={onAdd}>
          Tự thêm một từ
        </button>
      </div>
    </div>
  );
}
