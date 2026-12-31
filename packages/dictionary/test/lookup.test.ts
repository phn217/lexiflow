import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { arpabetToIpa } from '../build/cmudict.ts';
import { cleanGloss, cleanPhrase } from '../build/parse.ts';
import { Dictionary, type DictionarySource } from '../src/index.ts';

const data = join(import.meta.dirname, '..', 'data');
const source: DictionarySource = {
  shard: async (key) => (existsSync(join(data, `${key}.json`)) ? JSON.parse(readFileSync(join(data, `${key}.json`), 'utf8')) : {}),
  lemmas: async () => readFileSync(join(data, 'lemmas.txt'), 'utf8'),
};
const dictionary = new Dictionary(source);
const look = async (sentence: string, word: string) => (await dictionary.lookup({ text: word, sentence, offset: sentence.indexOf(word) })).matches;

describe('tra từ trên dữ liệu thật', () => {
  it.each([
    ['She gave up smoking.', 'gave', 'give up'],
    ['She gave up smoking.', 'up', 'give up'],
    ['He turned the offer down.', 'turned', 'turn down'],
    ['The results were ambiguous.', 'ambiguous', 'ambiguous'],
    ['Two hypotheses were tested.', 'hypotheses', 'hypothesis'],
    ['Children were running around.', 'Children', 'child'],
    ['I am looking forward to your visit.', 'looking', 'look forward to'],
    ['It is an interesting building.', 'building', 'building'],
    ['The bank raised interest rates.', 'bank', 'bank'],
    ['We added a table.', 'added', 'add'],
  ])('%s [%s] → %s', async (sentence, word, expected) => expect((await look(sentence, word))[0]?.entry.term).toBe(expected));

  it('nghĩa thường gặp đứng đầu', async () => {
    const first = async (w: string) => (await dictionary.entry(w))!.senses[0]!.gloss;
    expect(await first('bank')).toContain('ngân hàng');
    expect(await first('issue')).toBe('vấn đề');
    expect(await first('spring')).toContain('mùa xuân');
    expect(await first('table')).toBe('cái bàn');
  });
  it('dạng so sánh hơn dẫn về tính từ gốc, còn number, corner vẫn là từ riêng', async () => {
    const first = async (text: string, sentence = '') => (await dictionary.lookup({ text, sentence, offset: Math.max(0, sentence.indexOf(text)) })).matches.map((m) => m.entry.term);
    for (const [form, base] of [['larger', 'large'], ['bigger', 'big'], ['older', 'old'], ['stronger', 'strong'], ['cheaper', 'cheap'], ['subtler', 'subtle'], ['cuter', 'cute'], ['paler', 'pale'], ['denser', 'dense']] as const) expect((await first(form))[0]).toBe(base);
    for (const word of ['number', 'corner', 'summer', 'teacher', 'letter']) expect(await first(word)).toEqual([word]);
    expect(await first('thinner', 'The ice is thinner than it looks.')).toEqual(['thin', 'thinner']);
    expect((await first('thinner', 'Mix the paint with thinner.'))[0]).toBe('thinner');
  });
  it('không còn nghĩa cổ đứng đầu ở từ rất thông dụng', async () => {
    const first = async (w: string) => (await dictionary.entry(w))!.senses[0]!.gloss;
    expect(await first('say')).toContain('nói');
    expect(await first('than')).toContain('hơn');
    expect(await first('tabloid')).toContain('báo');
    expect(await first('honor')).toContain('danh dự');
    expect(await first('john')).toBe('tên người');
  });
  it('vẫn cho xem từ đơn bên cạnh cụm', async () => expect((await look('She gave up.', 'gave')).map((m) => m.entry.term)).toContain('give'));
  it('chọn cả cụm đã chia', async () => expect((await dictionary.lookup({ text: 'carried out' })).matches[0]?.entry.term).toBe('carry out'));
  it('từ không có thật thì trả về rỗng', async () => {
    expect((await dictionary.lookup({ text: 'qqxzzv' })).matches).toEqual([]);
    expect((await dictionary.lookup({ text: 'constructor' })).matches[0]?.entry.senses.length ?? 1).toBeGreaterThan(0);
    expect(await dictionary.entry('__proto__')).toBeNull();
    expect((await dictionary.lookup({ text: '  … ' })).matches).toEqual([]);
  });
  it('mọi từ gốc trong bảng tần suất đều tra được', async () => {
    const lemmas = await dictionary.lemmas();
    expect(lemmas.words.length).toBeGreaterThan(19_000);
    for (const w of lemmas.words.filter((_, i) => i % 97 === 0)) expect(await dictionary.entry(w), w).not.toBeNull();
  });
});

describe('dựng dữ liệu', () => {
  it('phiên âm đặt dấu trọng âm đúng âm tiết', () => {
    expect(arpabetToIpa('IH0 F EH1 M ER0 AH0 L')).toBe('/ɪˈfɛmɚəl/');
    expect(arpabetToIpa('K AE1 T')).toBe('/kæt/');
    expect(arpabetToIpa('IH0 N S T R AH1 K SH AH0 N')).toBe('/ɪnˈstrʌkʃən/');
  });
  it('làm sạch nghĩa và cụm', () => {
    expect(cleanGloss('  Bờ (sông, hồ... ) .')).toBe('bờ (sông, hồ...)');
    expect(cleanGloss('.')).toBe('');
    expect(cleanGloss('Thiên đường ((nghĩa đen) & (nghĩa bóng))')).toBe('thiên đường (nghĩa đen và nghĩa bóng)');
    expect(cleanGloss('Không đắt: nice clothes at affordable prices.')).toBe('không đắt');
    expect(cleanGloss('[[|]] Lập dị')).toBe('lập dị');
    expect(cleanGloss("Sự cho phép[pə'mit].")).toBe('sự cho phép');
    expect(cleanGloss('Không thể sai. https://example.org/a_b')).toBe('không thể sai');
    expect(cleanGloss('Uây khyếm mẹ')).toBe('');
    expect(cleanPhrase('to bank on (upon) somebody')).toBe('bank on somebody');
    expect(cleanPhrase('bank')).toBe('');
  });
});
