import { POS_LABEL } from '@lexiflow/core';
import type { LookupMatch } from '@lexiflow/dictionary';
import { type FormEvent, useEffect, useState } from 'react';
import { navigate, wordPath } from '../../app/router.tsx';
import { dictionary, library } from '../../app/services.ts';
import { toast } from '../../app/toast.tsx';
import { Dialog } from '../../ui/Dialog.tsx';

/** Thêm từ bằng tay; gõ từ xong là từ điển gợi ý nghĩa, có câu thì gợi ý sát hơn. */
export function AddWordDialog({ onClose }: { onClose(): void }) {
  const [term, setTerm] = useState('');
  const [sentence, setSentence] = useState('');
  const [meaning, setMeaning] = useState('');
  const [match, setMatch] = useState<LookupMatch | null>(null);

  useEffect(() => {
    if (!term.trim()) return setMatch(null);
    let current = true;
    const timer = setTimeout(async () => {
      const at = sentence.toLowerCase().indexOf(term.trim().toLowerCase());
      const { matches } = await dictionary.lookup({ text: term, sentence, offset: Math.max(0, at) });
      if (current) setMatch(matches[0] ?? null);
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [term, sentence]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const entry = match?.entry;
    const { word, created } = await library.save({
      term: entry && entry.term === term.trim().toLowerCase() ? entry.term : term,
      meaning: meaning || match?.senses[0]?.gloss || '',
      pos: match?.senses.find((s) => s.gloss === meaning)?.pos ?? match?.senses[0]?.pos ?? '',
      ipa: entry?.ipa ?? '', cefr: entry?.cefr ?? '', cefrEstimated: entry?.cefrEstimated ?? false,
      sentence, surface: match?.surface ?? term, title: 'Tự thêm',
    });
    toast(created ? `Đã lưu “${word.term}”.` : `“${word.term}” có sẵn trong kho, đã mở ra.`);
    onClose();
    navigate(wordPath(word.id));
  };

  return (
    <Dialog title="Thêm từ" onClose={onClose}>
      <form className="stack" onSubmit={(e) => void submit(e)}>
        <label className="field">
          <span>Từ hoặc cụm từ tiếng Anh</span>
          <input className="input en" lang="en" autoFocus required maxLength={300} value={term} onChange={(e) => setTerm(e.target.value)} autoCapitalize="none" />
        </label>
        <label className="field">
          <span>Câu bạn gặp từ này</span>
          <textarea className="input en" lang="en" maxLength={1000} value={sentence} onChange={(e) => setSentence(e.target.value)} />
          <small>Không bắt buộc, nhưng có câu thì gợi ý nghĩa đúng hơn và ôn cũng dễ nhớ hơn.</small>
        </label>
        <label className="field">
          <span>Nghĩa</span>
          <input className="input" value={meaning} placeholder={match?.senses[0]?.gloss ?? ''} required={!match} maxLength={300} onChange={(e) => setMeaning(e.target.value)} />
        </label>
        {match && (
          <div className="suggestions" role="group" aria-label="Gợi ý từ từ điển">
            {match.senses.slice(0, 6).map((s) => (
              <button key={s.pos + s.gloss} type="button" aria-pressed={meaning === s.gloss} onClick={() => setMeaning(s.gloss)}>
                {s.gloss} <span className="soft">{POS_LABEL[s.pos]}</span>
              </button>
            ))}
          </div>
        )}
        {term.trim() && !match && <p className="soft">Từ điển offline không có mục này, bạn tự ghi nghĩa giúp nhé.</p>}
        <div className="row">
          <button type="submit" className="btn btn-main">
            Lưu từ
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Thôi
          </button>
        </div>
      </form>
    </Dialog>
  );
}
