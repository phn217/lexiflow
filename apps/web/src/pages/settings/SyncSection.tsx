import {
  claimPairing, type Connection, createAccount, createPairing, deleteAccount, disconnect, listDevices, normalizeServerUrl, recoverAccount, revokeDevice, serverInfo,
} from '@lexiflow/store';
import { type FormEvent, useEffect, useState } from 'react';
import { renderSVG } from 'uqr';
import { useConnection, useData } from '../../app/data.tsx';
import { navigate } from '../../app/router.tsx';
import { db, IN_EXTENSION } from '../../app/services.ts';
import { sync, useSync } from '../../app/sync.ts';
import { toast } from '../../app/toast.tsx';
import { Dialog } from '../../ui/Dialog.tsx';
import { downloadFile } from '../../ui/download.ts';
import { useAsync } from '../../ui/useAsync.ts';
import { sinceText } from '../../ui/words.tsx';

/** Tên gợi nhớ để nhận ra máy trong danh sách; không gửi mã định danh nào của máy. */
function deviceName(): string {
  const ua = navigator.userAgent;
  const system = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Linux';
  return `${IN_EXTENSION ? 'Tiện ích Chrome' : 'Bản web'} trên ${system}`;
}

export function SyncSection({ code }: { code: string }) {
  const connection = useConnection();
  const [recoveryKey, setRecoveryKey] = useState('');
  if (connection === undefined) return null;
  return (
    <>
      {connection ? <Connected connection={connection} /> : <Connect code={code} onCreated={setRecoveryKey} />}
      {recoveryKey && <RecoveryKey value={recoveryKey} onClose={() => setRecoveryKey('')} />}
    </>
  );
}

type Way = 'new' | 'code' | 'key';

function Connect({ code, onCreated }: { code: string; onCreated(key: string): void }) {
  const [server, setServer] = useState(import.meta.env.VITE_SERVER_URL ?? '');
  const [known, setKnown] = useState(false);
  const [probing, setProbing] = useState(!IN_EXTENSION);
  const [way, setWay] = useState<Way>(code ? 'code' : 'new');
  const [secret, setSecret] = useState(code);
  const [invite, setInvite] = useState('');
  const [needsInvite, setNeedsInvite] = useState(false);

  // Bản web chạy chung với máy chủ thì tự nhận ra địa chỉ, người dùng khỏi phải điền.
  useEffect(() => {
    if (IN_EXTENSION) return;
    void serverInfo(location.origin).then(() => (setServer(location.origin), setKnown(true)), () => undefined).finally(() => setProbing(false));
  }, []);

  const { state, run } = useAsync(async () => {
    const url = normalizeServerUrl(server);
    const { signup } = await serverInfo(url);
    if (way === 'new') {
      if (signup === 'invite' && !invite.trim()) {
        setNeedsInvite(true);
        throw new Error('Máy chủ này cần mã mời. Xin mã của người dựng máy chủ rồi điền vào ô “Mã mời”.');
      }
      onCreated((await createAccount(db, url, deviceName(), invite.trim())).recoveryKey);
    } else if (way === 'code') await claimPairing(db, url, secret.replace(/[\s-]/g, '').toUpperCase(), deviceName());
    else await recoverAccount(db, url, secret.trim(), deviceName());
    if (code) navigate('/cai-dat', {}, { replace: true });
    void sync();
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run();
  };
  const ways: [Way, string][] = [['new', 'Bật đồng bộ lần đầu'], ['code', 'Tôi có mã từ máy khác'], ['key', 'Tôi có khoá khôi phục']];
  return (
    <form className="stack" onSubmit={submit}>
      <fieldset className="choices">
        <legend className="sr-only">Cách kết nối</legend>
        {ways.map(([value, label]) => (
          <label key={value} className="check">
            <input type="radio" name="way" checked={way === value} onChange={() => (setWay(value), setSecret(''))} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      {way !== 'new' && (
        <label className="field">
          <span>{way === 'code' ? 'Mã 8 ký tự' : 'Khoá khôi phục'}</span>
          <input className="input code-input" value={secret} required autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => setSecret(e.target.value)} />
          {way === 'code' && <small>Trên máy đã nối, mở Cài đặt rồi bấm “Thêm máy khác”.</small>}
        </label>
      )}
      <label className="field" hidden={known || probing}>
        <span>Địa chỉ máy chủ</span>
        <input className="input" value={server} required inputMode="url" placeholder="https://ten-cua-ban.workers.dev" onChange={(e) => setServer(e.target.value)} />
        <small>Tự dựng miễn phí trên Cloudflare trong vài phút, README có hướng dẫn từng bước.</small>
      </label>
      {way === 'new' && needsInvite && (
        <label className="field">
          <span>Mã mời</span>
          <input className="input" value={invite} required autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => setInvite(e.target.value)} />
        </label>
      )}
      {way === 'new' && <p className="soft">Không cần email hay mật khẩu. Bạn nhận một khoá khôi phục, giữ nó như chìa khoá nhà.</p>}
      {state.step === 'failed' && <p className="error" role="alert">{state.message}</p>}
      <div>
        <button type="submit" className="btn btn-main" disabled={probing || state.step === 'loading'}>
          {state.step === 'loading' ? 'Đang nối…' : way === 'new' ? 'Bật đồng bộ' : 'Nối máy này'}
        </button>
      </div>
    </form>
  );
}

function RecoveryKey({ value, onClose }: { value: string; onClose(): void }) {
  const [kept, setKept] = useState(false);
  return (
    <Dialog title="Cất khoá khôi phục này" onClose={() => kept && onClose()}>
      <div className="stack">
        <p>Mất hết máy mà còn khoá này thì vẫn lấy lại được kho từ. Mực không lưu khoá và không gửi lại được, nên chỉ hiện một lần.</p>
        <output className="recovery-key">{value}</output>
        <div className="row">
          <button type="button" className="btn btn-main" onClick={() => void navigator.clipboard.writeText(value).then(() => (setKept(true), toast('Đã chép khoá.')))}>
            Chép khoá
          </button>
          <button type="button" className="btn" onClick={() => (downloadFile('muc-khoa-khoi-phuc.txt', `Khoá khôi phục Mực\n${value}\n`, 'text/plain'), setKept(true))}>
            Tải thành tệp
          </button>
        </div>
        <label className="check">
          <input type="checkbox" checked={kept} onChange={(e) => setKept(e.target.checked)} />
          <span>Tôi đã cất khoá ở chỗ an toàn</span>
        </label>
        <div>
          <button type="button" className="btn" disabled={!kept} onClick={onClose}>
            Xong
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function Connected({ connection }: { connection: Connection }) {
  const state = useSync();
  const { now } = useData();
  const [asking, setAsking] = useState<'pair' | 'delete' | null>(null);
  return (
    <div className="stack">
      <p role="status">
        {state.phase === 'running' && 'Đang đồng bộ…'}
        {state.phase === 'done' && `Đã đồng bộ, ${sinceText(state.at, now)}.`}
        {state.phase === 'off' && 'Đã nối, chờ lượt đồng bộ đầu tiên.'}
        {state.phase === 'failed' && <span className="error">{state.message}</span>}{' '}
        <span className="soft">{new URL(connection.url).host}</span>
      </p>
      <div className="row">
        <button type="button" className="btn btn-main" onClick={() => setAsking('pair')}>
          Thêm máy khác
        </button>
        <button type="button" className="btn" disabled={state.phase === 'running'} onClick={() => void sync()}>
          Đồng bộ ngay
        </button>
      </div>
      <Devices connection={connection} />
      <p className="row">
        <button type="button" className="link" onClick={() => void disconnect(db).then(() => toast('Đã ngắt máy này. Từ trên máy vẫn còn nguyên.'))}>
          Ngắt máy này
        </button>
        <button type="button" className="link" onClick={() => setAsking('delete')}>
          Xoá tài khoản trên máy chủ
        </button>
      </p>
      {asking === 'pair' && <PairDialog connection={connection} onClose={() => setAsking(null)} />}
      {asking === 'delete' && <DeleteDialog onClose={() => setAsking(null)} />}
    </div>
  );
}

function PairDialog({ connection, onClose }: { connection: Connection; onClose(): void }) {
  const { state, run } = useAsync(() => createPairing(connection));
  useEffect(() => void run(), [run]);
  const link = state.step === 'done' ? `${connection.url}/#/cai-dat?ma=${state.value.code}` : '';
  return (
    <Dialog title="Thêm máy khác" onClose={onClose}>
      {state.step === 'loading' && <p role="status">Đang xin mã…</p>}
      {state.step === 'failed' && <p className="error" role="alert">{state.message}</p>}
      {state.step === 'done' && (
        <div className="stack pair">
          <p>Dùng điện thoại quét mã này, hoặc mở Cài đặt ở máy kia và gõ mã bên dưới.</p>
          <div className="pair-qr" role="img" aria-label="Mã QR mở trang ghép máy" dangerouslySetInnerHTML={{ __html: renderSVG(link, { border: 2 }) }} />
          <output className="pair-code">{state.value.code.replace(/(.{4})/, '$1 ')}</output>
          <p className="soft">Mã dùng một lần, hết hạn sau 10 phút.</p>
        </div>
      )}
    </Dialog>
  );
}

function Devices({ connection }: { connection: Connection }) {
  const { now } = useData();
  const { state, run } = useAsync(() => listDevices(connection));
  useEffect(() => void run(), [run]);
  if (state.step !== 'done') return null;
  return (
    <ul className="devices" aria-label="Các máy đã nối">
      {state.value.map((d) => (
        <li key={d.id}>
          <span>
            {d.name} <span className="soft">{d.current ? 'máy này' : `dùng ${sinceText(d.lastSeen, now)}`}</span>
          </span>
          {!d.current && (
            <button type="button" className="link" onClick={() => void revokeDevice(connection, d.id).then(() => (toast(`Đã ngắt ${d.name}.`), run()), (e: Error) => toast(e.message))}>
              Ngắt
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function DeleteDialog({ onClose }: { onClose(): void }) {
  const { state, run } = useAsync(async () => {
    await deleteAccount(db);
    toast('Đã xoá tài khoản trên máy chủ. Từ trên máy này vẫn còn.');
    onClose();
  });
  return (
    <Dialog title="Xoá tài khoản trên máy chủ?" onClose={onClose}>
      <div className="stack">
        <p>Bản sao kho từ trên máy chủ bị xoá hẳn, mọi máy ngừng đồng bộ và khoá khôi phục hết tác dụng. Từ đang có trên từng máy vẫn giữ nguyên.</p>
        {state.step === 'failed' && <p className="error" role="alert">{state.message}</p>}
        <div className="row">
          <button type="button" className="btn btn-danger" disabled={state.step === 'loading'} onClick={() => void run()}>
            Xoá tài khoản
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Giữ lại
          </button>
        </div>
      </div>
    </Dialog>
  );
}
