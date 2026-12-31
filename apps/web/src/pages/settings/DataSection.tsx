import { dayKey } from '@lexiflow/core';
import { exportBackup, getConnection } from '@lexiflow/store';
import { useEffect, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { dictionaryIsOffline, downloadDictionary } from '../../app/offline.ts';
import { Link } from '../../app/router.tsx';
import { db, IN_EXTENSION } from '../../app/services.ts';
import { Dialog } from '../../ui/Dialog.tsx';
import { downloadFile } from '../../ui/download.ts';
import { useAsync } from '../../ui/useAsync.ts';

const backup = async () => downloadFile(`muc-sao-luu-${dayKey(Date.now())}.json`, JSON.stringify(await exportBackup(db)), 'application/json');

export function DataSection() {
  const { words } = useData();
  const [erasing, setErasing] = useState(false);
  return (
    <div className="stack">
      {!IN_EXTENSION && <OfflineDictionary />}
      <div className="row">
        <button type="button" className="btn" disabled={!words.length} onClick={() => void backup()}>
          Tải bản sao lưu
        </button>
        <Link to="/kho" query={{ nhap: '1' }} className="btn">
          Nhập từ tệp
        </Link>
      </div>
      <p>
        <button type="button" className="link" onClick={() => setErasing(true)}>
          Xoá sạch dữ liệu trên máy này
        </button>
      </p>
      {erasing && <EraseDialog count={words.length} onClose={() => setErasing(false)} />}
    </div>
  );
}

function EraseDialog({ count, onClose }: { count: number; onClose(): void }) {
  const [synced, setSynced] = useState(false);
  useEffect(() => void getConnection(db).then((c) => setSynced(c !== null)), []);
  const erase = async () => {
    await db.delete();
    localStorage.clear();
    location.hash = '/';
    location.reload();
  };
  return (
    <Dialog title="Xoá sạch dữ liệu trên máy này?" onClose={onClose}>
      <div className="stack">
        <p>
          {count} từ, lịch sử ôn và các bài đọc sẽ mất khỏi trình duyệt này, không lấy lại được. {synced ? 'Bản trên máy chủ vẫn còn, máy này chỉ bị ngắt ra.' : 'Bạn chưa bật đồng bộ nên không có bản nào khác.'}
        </p>
        <div className="row">
          <button type="button" className="btn" disabled={!count} onClick={() => void backup()}>
            Tải bản sao lưu trước
          </button>
          <button type="button" className="btn btn-danger" onClick={() => void erase()}>
            Xoá sạch
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Thôi
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function OfflineDictionary() {
  const [offline, setOffline] = useState<boolean | null>(null);
  const [progress, setProgress] = useState(0);
  const { state, run } = useAsync(async () => {
    await downloadDictionary(setProgress);
    setOffline(true);
  });
  useEffect(() => void dictionaryIsOffline().then(setOffline), []);
  if (offline === null || !('caches' in globalThis)) return null;
  if (offline) return <p>Từ điển đã nằm sẵn trên máy, mất mạng vẫn tra được.</p>;
  return (
    <div className="stack">
      <p>Tra từ nào thì phần từ điển quanh từ đó tự lưu lại. Muốn tra mọi từ khi mất mạng thì tải cả bộ, khoảng 11 MB.</p>
      <div>
        <button type="button" className="btn" disabled={state.step === 'loading'} onClick={() => void run()}>
          {state.step === 'loading' ? `Đang tải ${Math.round(progress * 100)}%` : 'Tải cả từ điển'}
        </button>
      </div>
      {state.step === 'failed' && <p className="error" role="alert">Tải dở thì bị ngắt. Bấm lại để tải tiếp phần còn thiếu.</p>}
    </div>
  );
}
