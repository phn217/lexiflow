import { TOPICS, topicLabel } from '@lexiflow/core';
import { type FormEvent, useState } from 'react';
import type { WordView } from '../../app/data.tsx';
import { navigate } from '../../app/router.tsx';
import { library } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';

type Ask = 'tags' | 'collections' | 'topic' | null;

/** Thanh việc hàng loạt, chỉ hiện khi đang chọn từ. */
export function BulkBar({ words, onDone }: { words: readonly WordView[]; onDone(): void }) {
  const [ask, setAsk] = useState<Ask>(null);
  const ids = words.map((w) => w.id);
  const finish = (message: string, undo?: () => void) => {
    toast(message, undo && { label: 'Hoàn tác', run: undo });
    onDone();
  };
  const restoreFields = () => {
    const before = new Map(words.map((w) => [w.id, { tags: w.tags, collections: w.collections, topic: w.topic, known: w.known }]));
    return () => void library.updateMany(ids, (w) => before.get(w.id) ?? {});
  };
  const apply = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get('value') ?? '').trim();
    if (!value || !ask) return;
    const undo = restoreFields();
    await library.updateMany(ids, (w) => (ask === 'topic' ? { topic: value } : { [ask]: [...new Set([...w[ask], value])] }));
    finish(ask === 'topic' ? `Đã chuyển ${ids.length} từ sang ${topicLabel(value)}.` : `Đã thêm “${value}” cho ${ids.length} từ.`, undo);
  };
  return (
    <div className="bulk panel" role="region" aria-label="Việc với các từ đã chọn">
      <strong>{words.length} từ đã chọn</strong>
      {ask ? (
        <form className="row" onSubmit={(e) => void apply(e)}>
          {ask === 'topic' ? (
            <select name="value" className="input" aria-label="Chủ đề mới" autoFocus>
              {TOPICS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          ) : (
            <input name="value" className="input" autoFocus required aria-label={ask === 'tags' ? 'Tên thẻ' : 'Tên bộ từ'} placeholder={ask === 'tags' ? 'Tên thẻ' : 'Tên bộ từ'} />
          )}
          <button type="submit" className="btn btn-small btn-main">
            Áp dụng
          </button>
          <button type="button" className="btn btn-small" onClick={() => setAsk(null)}>
            Thôi
          </button>
        </form>
      ) : (
        <div className="row">
          <button type="button" className="btn btn-small btn-main" onClick={() => navigate('/on', { tu: ids.slice(0, 100).join('|') })}>
            Ôn {ids.length > 100 ? '100 từ đầu' : 'các từ này'}
          </button>
          <button type="button" className="btn btn-small" onClick={() => setAsk('collections')}>
            Cho vào bộ
          </button>
          <button type="button" className="btn btn-small" onClick={() => setAsk('tags')}>
            Gắn thẻ
          </button>
          <button type="button" className="btn btn-small" onClick={() => setAsk('topic')}>
            Đổi chủ đề
          </button>
          <button
            type="button"
            className="btn btn-small"
            onClick={() => {
              const undo = restoreFields();
              void library.updateMany(ids, () => ({ known: true })).then(() => finish(`Đã đánh dấu biết sẵn ${ids.length} từ.`, undo));
            }}
          >
            Đã biết
          </button>
          <button type="button" className="btn btn-small btn-danger" onClick={() => void library.remove(ids).then(() => finish(`Đã xoá ${ids.length} từ.`, () => void library.restore(ids)))}>
            Xoá
          </button>
          <button type="button" className="link" onClick={onDone}>
            Bỏ chọn
          </button>
        </div>
      )}
    </div>
  );
}
