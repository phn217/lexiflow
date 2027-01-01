import type { ChatInput } from '@lexiflow/core/ai.ts';
import { getLocal, setLocal } from '@lexiflow/store';
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../../app/data.tsx';
import { Link } from '../../app/router.tsx';
import { ai, db } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { Readable } from '../../ui/Readable.tsx';
import { Tutor } from './Tutor.tsx';

type Message = ChatInput['messages'][number];
const KEY = 'chat';
/** Máy chủ nhận tối đa 40 tin, nên chỉ gửi phần gần nhất; bản đầy đủ vẫn nằm trên máy. */
const SENT = 30;

export function ChatTab({ ai: hasAi }: { ai: boolean }) {
  const { words, preferences } = useData();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => void getLocal<Message[]>(db, KEY, []).then(setMessages), []);
  useEffect(() => () => abort.current?.abort(), []);
  // Chrome mới trả về một Promise ở đây; để lọt ra ngoài thì React tưởng là hàm dọn dẹp và làm sập trang.
  useEffect(() => void end.current?.scrollIntoView({ block: 'nearest' }), [messages, reply]);

  // Gia sư biết bạn đang học từ nào để hỏi lại đúng từ đó.
  const learner = useMemo(() => {
    const focus = words.filter((w) => w.kind !== 'sentence' && !w.known && w.status !== 'mastered').sort((a, b) => a.strength - b.strength).slice(0, 25);
    return { level: preferences.level, words: focus.map((w) => ({ term: w.term.slice(0, 120), meaning: w.meaning.slice(0, 300) })) };
  }, [words, preferences.level]);

  if (!hasAi) {
    return (
      <>
        <Tutor>Trò chuyện cần AI, và máy này chưa nối với máy chủ nào có AI.</Tutor>
        <div className="panel stack">
          <p>Nối xong, gia sư biết bạn đang học từ nào để hỏi lại đúng những từ đó. Trong lúc chờ, bạn vẫn đặt câu và ôn tập được bình thường.</p>
          <div className="row">
            <Link to="/cai-dat" query={{ muc: 'ai' }} className="btn btn-main">
              Nối AI
            </Link>
            <Link to="/gia-su/dat-cau" className="btn">
              Tập đặt câu
            </Link>
          </div>
        </div>
      </>
    );
  }
  if (!messages) return null;

  const store = (next: Message[]) => (setMessages(next), void setLocal(db, KEY, next.slice(-200)));
  const send = async (content: string) => {
    if (!content.trim() || reply !== null) return;
    const asked: Message[] = [...messages, { role: 'user', content: content.trim().slice(0, 4000) }];
    store(asked);
    setText('');
    setError('');
    setReply('');
    const control = (abort.current = new AbortController());
    let answer = '';
    try {
      const recent = asked.slice(-SENT);
      // Tin đầu gửi đi phải là của người học.
      await ai.chat({ messages: recent.slice(recent.findIndex((m) => m.role === 'user')), learner }, (part) => setReply((answer += part)), control.signal);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message);
    }
    if (answer) store([...asked, { role: 'assistant', content: answer.slice(0, 4000) }]);
    else if (!control.signal.aborted) {
      // Chưa có chữ nào về: trả câu hỏi lại ô nhập để gửi lại được ngay.
      store(messages);
      setText(content);
    }
    setReply(null);
  };
  const clear = () => {
    const old = messages;
    store([]);
    toast('Đã xoá cuộc trò chuyện.', { label: 'Hoàn tác', run: () => store(old) });
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send(text);
    }
  };
  const first = learner.words.slice(0, 2).map((w) => w.term);
  const openers = [
    ...(learner.words.length >= 3 ? ['Hỏi mình 3 từ mình sắp quên, từng từ một'] : []),
    ...(first.length === 2 ? [`Khi nào dùng ${first[0]}, khi nào dùng ${first[1]}?`] : []),
    'Nói chuyện với mình bằng tiếng Anh về một ngày bình thường và sửa lỗi cho mình',
  ];
  const fresh = !messages.length && reply === null;
  return (
    <>
      <Tutor mood={reply !== null ? 'busy' : error ? 'sorry' : 'ready'}>
        {fresh
          ? `Hỏi bằng tiếng Việt hay tiếng Anh đều được. Mình biết ${learner.words.length} từ bạn đang học.`
          : reply === ''
            ? 'Để mình nghĩ một chút.'
            : 'Bôi đen một từ tiếng Anh trong câu trả lời để tra và lưu.'}
      </Tutor>
      <div className="panel chat">
        {fresh && (
          <ul className="chat-openers">
            {openers.map((o) => (
              <li key={o}>
                <button type="button" onClick={() => void send(o)}>
                  {o}
                </button>
              </li>
            ))}
          </ul>
        )}
        <Readable className="chat-log" version={messages.length} tap={false}>
          {messages.map((m, i) => (
            <Bubble key={i} role={m.role} content={m.content} />
          ))}
          {reply !== null && <Bubble role="assistant" content={reply} waiting={!reply} />}
        </Readable>
        <div ref={end} />
        {error && <p className="error" role="alert">{error}</p>}
        <form
          className="chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            void send(text);
          }}
        >
          <textarea className="input" rows={1} maxLength={4000} value={text} placeholder="Nhắn cho gia sư" aria-label="Nhắn cho gia sư" onChange={(e) => setText(e.target.value)} onKeyDown={onKey} />
          {reply === null ? (
            <button type="submit" className="btn btn-main" aria-label="Gửi" disabled={!text.trim()}>
              <Icon name="send" />
            </button>
          ) : (
            <button type="button" className="btn" aria-label="Dừng trả lời" onClick={() => abort.current?.abort()}>
              <Icon name="stop" />
            </button>
          )}
        </form>
      </div>
      <p className="origin row chat-note">
        AI có thể sai, nên từ nào quan trọng thì tra lại.
        {messages.length > 0 && reply === null && (
          <button type="button" className="link" onClick={clear}>
            Xoá cuộc trò chuyện
          </button>
        )}
      </p>
    </>
  );
}

function Bubble({ role, content, waiting = false }: Message & { waiting?: boolean }) {
  return (
    <div className={`bubble bubble-${role}`}>
      <span className="sr-only">{role === 'user' ? 'Bạn:' : 'Gia sư:'}</span>
      {waiting ? <p className="soft">Đang nghĩ…</p> : content.split(/\n+/).filter(Boolean).map((line, i) => <p key={i}>{line}</p>)}
    </div>
  );
}
