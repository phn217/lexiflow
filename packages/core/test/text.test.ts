import { describe, expect, it } from 'vitest';
import { contextId, kindOf, normalizeTerm, wordId } from '../src/ids.ts';
import { lemmatize } from '../src/text/lemma.ts';
import { findPhrase } from '../src/text/phrases.ts';
import { glossOverlap, guessPos, rankSenses } from '../src/text/sense.ts';
import { sentenceAt, splitSentences, tokenize } from '../src/text/tokenize.ts';

const words = new Set(
  'find run hope hop study make give interest interesting box watch analyze category stop agree bus use argue change begin big happy leave leaf building build plan create die dance judge solve move handle tackle value rely focus travel occur refer offer visit red ambiguous class analysis cal call ad add instal install control cookie cooky movie calorie calory party'.split(' '),
);
const lexicon = { has: (w: string) => words.has(w), isHeadword: (w: string) => w === 'interesting' || w === 'building' };

describe('đưa từ về dạng gốc', () => {
  it.each([
    ['running', 'run'], ['hoping', 'hope'], ['hopping', 'hop'], ['studies', 'study'], ['studied', 'study'], ['making', 'make'],
    ['gave', 'give'], ['boxes', 'box'], ['watches', 'watch'], ['analyzed', 'analyze'], ['categories', 'category'], ['stopped', 'stop'],
    ['agreed', 'agree'], ['uses', 'use'], ['arguing', 'argue'], ['changed', 'change'], ['bigger', 'big'], ['happiest', 'happy'],
    ['interesting', 'interesting'], ['building', 'building'], ['creating', 'create'], ['dying', 'die'], ['dancing', 'dance'],
    ['judged', 'judge'], ['solved', 'solve'], ['handled', 'handle'], ['tackling', 'tackle'], ['valued', 'value'], ['relies', 'rely'],
    ['focused', 'focus'], ['travelled', 'travel'], ['occurred', 'occur'], ['referred', 'refer'], ['offered', 'offer'],
    ['visited', 'visit'], ['ambiguous', 'ambiguous'], ['class', 'class'], ['analyses', 'analysis'], ["study's", 'study'],
    ['calling', 'call'], ['added', 'add'], ['installed', 'install'], ['controlled', 'control'], ['found', 'find'],
    ['cookies', 'cookie'], ['calories', 'calorie'], ['movies', 'movie'], ['parties', 'party'],
  ])('%s → %s', (form, base) => expect(lemmatize(form, lexicon)).toBe(base));
});

describe('nhận cụm từ', () => {
  const at = (text: string, word: string) => {
    const tokens = tokenize(text);
    return { tokens, index: tokens.findIndex((t) => t.text === word), text };
  };
  const find = (text: string, word: string, phrases: string[]) => {
    const s = at(text, word);
    return findPhrase(s.tokens, s.index, phrases, text)?.phrase ?? null;
  };

  it('nhận cụm động từ đã chia', () => expect(find('She gave up smoking last year.', 'gave', ['give in', 'give up'])).toBe('give up'));
  it('nhận cụm bị tách bởi tân ngữ', () => expect(find('He turned the offer down.', 'turned', ['turn down'])).toBe('turn down'));
  it('nhận cụm khi bấm vào tiểu từ', () => expect(find('She gave up smoking.', 'up', ['give up'])).toBe('give up'));
  it('bấm vào tân ngữ xen giữa thì tra tân ngữ, không tra cụm', () => expect(find('He turned the offer down.', 'offer', ['turn down'])).toBeNull());
  it('không nối qua dấu phẩy', () => expect(find('When it turned, down fell the rain.', 'turned', ['turn down'])).toBeNull());
  it('điền được chỗ trống one\'s', () => expect(find('I made up my mind.', 'made', ["make up one's mind", 'make up'])).toBe("make up one's mind"));
  it('ưu tiên cụm dài nhất', () => expect(find('We look forward to it.', 'look', ['look for', 'look forward to'])).toBe('look forward to'));
  it.each([
    ['She put the coat on and left.', 'put', 'put on'], ['They rely heavily on imports.', 'rely', 'rely on'], ['Turn it off.', 'off', 'turn off'],
    ['Take all these costs into account.', 'Take', 'take into account'], ['Let us get it over with.', 'get', 'get over with'],
    ['It cost me an arm and a leg.', 'arm', 'cost an arm and a leg'], ['I put it down to luck.', 'put', 'put down to'],
  ])('%s → chữ chen giữa là tân ngữ hoặc trạng từ của cụm', (text, word, phrase) => expect(find(text, word, [phrase])).toBe(phrase));
  it.each([
    ['She put the coat on the chair.', 'put', 'put on'], ['Call him on Monday.', 'Call', 'call on'], ['We go home on Friday.', 'go', 'go on'],
    ['He used a knife to open it.', 'used', 'used to'], ['The good people at home.', 'good', 'good at'], ['I read all the books over there.', 'all', 'all over'],
  ])('%s → chỉ là giới từ, không phải cụm', (text, word, phrase) => expect(find(text, word, [phrase])).toBeNull());
  it('không bịa cụm', () => expect(find('Give me the book.', 'Give', ['give up'])).toBeNull());
});

describe('câu và ngữ cảnh', () => {
  it('không cắt câu sau chữ viết tắt', () =>
    expect(splitSentences('Dr. Smith et al. agreed. Fig. 2 shows it.')).toEqual(['Dr. Smith et al. agreed.', 'Fig. 2 shows it.']));
  it('lấy đúng câu và vị trí từ', () => {
    const text = 'First one.  The  results were ambiguous. Last.';
    const r = sentenceAt(text, text.indexOf('ambiguous'));
    expect(r.sentence).toBe('The results were ambiguous.');
    expect(r.sentence.slice(r.offset)).toBe('ambiguous.');
  });
  it('cắt gọn câu quá dài quanh từ được chọn', () => {
    const text = `${'word '.repeat(300)}target ${'more '.repeat(300)}`;
    const r = sentenceAt(text, text.indexOf('target'), 200);
    expect(r.sentence).toContain('target');
    expect(r.sentence.length).toBeLessThan(260);
  });
});

describe('chọn nghĩa theo ngữ cảnh', () => {
  const senses = [
    { pos: 'noun', gloss: 'Đê, gờ, ụ (đất, đá).' },
    { pos: 'noun', gloss: 'Bờ (sông, hồ).' },
    { pos: 'noun', gloss: 'Nhà ngân hàng.' },
    { pos: 'verb', gloss: 'Gửi tiền vào ngân hàng.' },
  ] as const;
  it('đẩy nghĩa có trong bản dịch cả câu lên đầu', () =>
    expect(rankSenses(senses, { pos: 'noun', translation: 'Cô ấy làm việc tại một ngân hàng.' })[0]!.sense.gloss).toBe('Nhà ngân hàng.'));
  it('giữ thứ tự từ điển khi không có gợi ý', () => expect(rankSenses(senses, {}).map((s) => s.index)).toEqual([0, 1, 2, 3]));
  it('đoán từ loại từ hàng xóm', () => {
    const pos = (text: string, word: string) => {
      const t = tokenize(text);
      return guessPos(t, t.findIndex((x) => x.text === word));
    };
    expect(pos('They bank on it', 'bank')).toBe('verb');
    expect(pos('the bank of the river', 'bank')).toBe('noun');
    expect(pos('a fragile balance', 'fragile')).toBe('adj');
    expect(pos('It had a profound effect on me.', 'profound')).toBe('adj');
    expect(pos('The drought forced them to leave.', 'drought')).toBe('noun');
    expect(pos('She spoke fluently', 'fluently')).toBe('adv');
  });
  it('bỏ số chú thích dính ở cuối câu mà vị trí từ không lệch', () => {
    const text = 'It fell.[1] The town[2], once dry, became far more resilient than expected.[13][note 4] Then it rained.';
    const got = sentenceAt(text, text.indexOf('resilient'));
    expect(got.sentence).toBe('The town, once dry, became far more resilient than expected.');
    expect(got.sentence.slice(got.offset)).toMatch(/^resilient/);
  });
  it('không khớp bằng từ đệm', () => expect(glossOverlap('Của.', 'Cuốn sách của tôi')).toBe(0));
});

describe('định danh', () => {
  it('cùng một từ luôn ra cùng id', () => expect(wordId(' “Give  Up” ')).toBe(wordId('give up')));
  it('chuẩn hoá dấu nháy cong', () => expect(normalizeTerm('one’s')).toBe("one's"));
  it('cùng câu khác khoảng trắng là cùng ngữ cảnh', () => expect(contextId('a', 'X  y.')).toBe(contextId('a', 'x y.')));
  it('phân loại từ, cụm, câu', () => {
    expect(kindOf('ephemeral')).toBe('word');
    expect(kindOf('break the ice')).toBe('phrase');
    expect(kindOf('She gave up because the results were not clear.')).toBe('sentence');
  });
});
