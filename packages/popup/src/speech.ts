type Voice = Pick<SpeechSynthesisVoice, 'lang' | 'localService'>;

/** Các giọng đọc của trình duyệt. Lần đầu hỏi, Chrome còn đang nạp nên trả về danh sách rỗng: chờ một nhịp. */
export function voices(): Promise<SpeechSynthesisVoice[]> {
  const ready = speechSynthesis.getVoices();
  if (ready.length) return Promise.resolve(ready);
  return new Promise((done) => {
    const finish = () => done(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', finish, { once: true });
    setTimeout(finish, 500);
  });
}

/**
 * Đúng giọng Anh hay Mỹ đã chọn là trước hết, rồi mới tới có sẵn trong máy.
 * Giọng không có trong máy (`localService` là false) thì trình duyệt gửi chữ cần đọc tới Google hoặc Microsoft.
 */
export function pickVoice<V extends Voice>(list: readonly V[], accent: string): V | undefined {
  const english = list.filter((v) => /^en([-_]|$)/i.test(v.lang));
  const exact = english.filter((v) => v.lang.replace('_', '-') === accent);
  const local = (group: readonly V[]) => group.find((v) => v.localService);
  return local(exact) ?? exact[0] ?? local(english) ?? english[0];
}

export async function speak(text: string, accent: string): Promise<void> {
  const voice = pickVoice(await voices(), accent);
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = accent;
  utterance.rate = 0.92;
  if (voice) utterance.voice = voice;
  speechSynthesis.speak(utterance);
}
