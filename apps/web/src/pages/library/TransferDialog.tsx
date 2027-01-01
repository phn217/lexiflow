import { dayKey, type ImportedWord, readWordList, toAnki, toCsv } from '@lexiflow/core';
import { type Backup, completeWord, exportBackup, importBackup, importWords, isBackup, type SaveInput } from '@lexiflow/store';
import { useState } from 'react';
import type { WordView } from '../../app/data.tsx';
import { db, dictionary, library } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';
import { Dialog } from '../../ui/Dialog.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { downloadFile } from '../../ui/download.ts';

type Loaded = { kind: 'words'; rows: ImportedWord[] } | { kind: 'backup'; data: Backup } | null;

export function TransferDialog({ words, filtered, onClose }: { words: readonly WordView[]; filtered: readonly WordView[]; onClose(): void }) {
  return (
    <Dialog title="Nhập, xuất" onClose={onClose}>
      <ImportPart onDone={onClose} />
      {words.length > 0 && <ExportPart words={words} filtered={filtered} />}
    </Dialog>
  );
}

function ImportPart({ onDone }: { onDone(): void }) {
  const [loaded, setLoaded] = useState<Loaded>(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<string | null>(null);

  const read = (text: string) => {
    setError('');
    if (text.trimStart().startsWith('{')) {
      try {
        const data: unknown = JSON.parse(text);
        if (isBackup(data)) return setLoaded({ kind: 'backup', data });
      } catch {
        // Rơi xuống thông báo bên dưới.
      }
      setLoaded(null);
      return setError('Tệp JSON này không phải bản sao lưu của Mực.');
    }
    const rows = readWordList(text);
    setLoaded(rows.length ? { kind: 'words', rows } : null);
    if (text.trim() && !rows.length) setError('Không thấy từ tiếng Anh nào. Mỗi dòng cần một từ, rồi tới nghĩa, cách nhau bằng dấu phẩy hoặc tab.');
  };

  const start = async () => {
    if (!loaded) return;
    try {
      if (loaded.kind === 'backup') {
        setProgress('Đang khôi phục…');
        const { words } = await importBackup(library, loaded.data);
        toast(`Đã khôi phục ${words} từ cùng lịch sử ôn.`);
      } else {
        let done = 0;
        const rows: SaveInput[] = [];
        for (const row of loaded.rows) {
          setProgress(`Đang tra từ điển ${++done}/${loaded.rows.length}`);
          rows.push(await completeWord(row, dictionary));
        }
        setProgress('Đang lưu…');
        const { created, existing } = await importWords(library, rows);
        toast(`Đã thêm ${created} từ${existing ? `, ${existing} từ có sẵn được giữ nguyên` : ''}.`);
      }
      onDone();
    } catch (e) {
      setProgress(null);
      setError(`Chưa nhập được: ${(e as Error).message}`);
    }
  };

  const empty = loaded?.kind === 'words' ? loaded.rows.filter((r) => !r.meaning).length : 0;
  return (
    <section className="stack">
      <p className="soft">Nhận tệp CSV hoặc TSV từ Excel, Google Sheets, Quizlet, Anki, và bản sao lưu JSON của Mực. Từ đã có trong kho không bị ghi đè.</p>
      <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => (e.preventDefault(), void e.dataTransfer.files[0]?.text().then(read))}>
        <Icon name="upload" />
        <span>Chọn tệp hoặc thả tệp vào đây</span>
        <input type="file" className="sr-only" accept=".csv,.tsv,.txt,.json" onChange={(e) => void e.target.files?.[0]?.text().then(read)} />
      </label>
      <label className="field">
        <span>Hoặc dán danh sách</span>
        <textarea className="input" rows={3} placeholder={'thorough, kỹ lưỡng\ncarry out, tiến hành'} onChange={(e) => read(e.target.value)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {loaded && (
        <div className="notice stack">
          {loaded.kind === 'backup' ? (
            <p>
              Bản sao lưu ngày {new Date(loaded.data.exportedAt).toLocaleDateString('vi')}, có {loaded.data.tables.words.length} từ và {loaded.data.tables.reviews?.length ?? 0} lượt ôn.
            </p>
          ) : (
            <p>
              Đọc được {loaded.rows.length} từ: <span className="en">{loaded.rows.slice(0, 5).map((r) => r.term).join(', ')}{loaded.rows.length > 5 && '…'}</span>
              {empty > 0 && ` ${empty} từ chưa có nghĩa, Mực sẽ tra giúp.`}
            </p>
          )}
          <button type="button" className="btn btn-main" disabled={progress !== null} onClick={() => void start()}>
            {progress ?? (loaded.kind === 'backup' ? 'Khôi phục' : `Nhập ${loaded.rows.length} từ`)}
          </button>
        </div>
      )}
    </section>
  );
}

function ExportPart({ words, filtered }: { words: readonly WordView[]; filtered: readonly WordView[] }) {
  const partial = filtered.length > 0 && filtered.length < words.length;
  const [onlyFiltered, setOnlyFiltered] = useState(partial);
  const scope = onlyFiltered && partial ? filtered : words;
  const contexts = new Map(scope.map((w) => [w.id, w.contexts]));
  const stamp = dayKey(Date.now());
  return (
    <section className="stack export">
      <h3>Xuất</h3>
      {partial && (
        <label className="check">
          <input type="checkbox" checked={onlyFiltered} onChange={(e) => setOnlyFiltered(e.target.checked)} />
          <span>Chỉ {filtered.length} từ đang lọc</span>
        </label>
      )}
      <div className="row">
        <button type="button" className="btn" onClick={() => downloadFile(`muc-${stamp}.csv`, toCsv(scope, contexts), 'text/csv')}>
          CSV cho Excel
        </button>
        <button type="button" className="btn" onClick={() => downloadFile(`muc-anki-${stamp}.txt`, toAnki(scope, contexts), 'text/plain')}>
          Thẻ cho Anki
        </button>
        <button type="button" className="btn" onClick={() => void exportBackup(db).then((b) => downloadFile(`muc-sao-luu-${stamp}.json`, JSON.stringify(b), 'application/json'))}>
          Bản sao lưu đầy đủ
        </button>
      </div>
      <p className="origin">Bản sao lưu giữ cả lịch sử ôn, dùng để chuyển máy mà không cần máy chủ.</p>
    </section>
  );
}
