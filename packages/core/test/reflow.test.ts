import { describe, expect, it } from 'vitest';
import { joinPages, linesOf, markParagraphs, type PdfRun, type PlacedLine, reflow, subtitleText } from '../src/text/reflow.ts';

describe('nối dòng PDF', () => {
  const lines = [
    'Reading in a second language is slow at first, and that is per-',
    'fectly normal. Most readers stop because they meet too many un-',
    'known words at once, and the thread of the text is lost.',
    'A better plan is to learn the few words that repeat before you',
    'start.',
    'Then the page opens up.',
  ];
  it('ghép từ bị gạch nối và tách đoạn ở dòng kết ngắn', () => {
    const text = reflow(lines);
    expect(text).toContain('perfectly normal');
    expect(text).toContain('unknown words');
    expect(text.split('\n\n')).toEqual([expect.stringMatching(/before you start\.$/), 'Then the page opens up.']);
  });
  it('bỏ số trang và tiêu đề lặp ở đầu mỗi trang', () => {
    const page = (n: number) => ['Journal of Quiet Reading', `Sentence number ${n} carries the argument forward without any help.`, String(n)];
    const text = joinPages([page(1), page(2), page(3), page(4)]);
    expect(text).not.toContain('Journal');
    expect(text).toContain('Sentence number 3');
    expect(text).not.toMatch(/(^|\s)4$/);
  });
});

describe('nhận ra đoạn văn từ cách trình bày của PDF', () => {
  const at = (text: string, y: number, x = 50, size = 10): PlacedLine => ({ text, x, y, size });
  it('khoảng cách rộng hơn bình thường là sang đoạn mới, tiêu đề đứng riêng', () => {
    expect(markParagraphs([at('A title', 219, 50, 16), at('on two lines', 200, 50, 16), at('One line', 180), at('goes on', 168), at('here.', 156), at('Another one', 138), at('begins.', 126)])).toEqual(['A title', 'on two lines', '', 'One line', 'goes on', 'here.', '', 'Another one', 'begins.']);
  });
  it('dòng đầu thụt vào là đoạn mới', () => {
    expect(markParagraphs([at('end of a', 180), at('paragraph that fills the line', 168), at('Indented start', 156, 65), at('and its second line', 144)])).toEqual(['end of a', 'paragraph that fills the line', '', 'Indented start', 'and its second line']);
  });
  it('sang cột bên phải thì câu vẫn chạy tiếp', () => {
    expect(markParagraphs([at('left one', 180), at('left two', 168), at('right one', 180, 300), at('right two', 168, 300)])).toEqual(['left one', 'left two', 'right one', 'right two']);
  });
});

describe('ghép mẩu chữ PDF thành dòng', () => {
  const run = (text: string, size = 11, y = 500, endsLine = false): PdfRun => ({ text, x: 20, y, size, endsLine });
  const texts = (...runs: PdfRun[]) => linesOf(runs).map((l) => l.text);
  it('bỏ số chú thích bám sau từ hoặc sau dấu câu', () => {
    expect(texts(run('notice words again.'), run('1', 7.9, 504), run(' ', 7.9, 504), run('Several studies'), run('[2,3]', 7.9, 504), run(' ', 7.9, 504), run('agree', 11, 500, true))).toEqual(['notice words again. Several studies agree']);
    expect(texts(run('than expected.', 11, 500, true), run('[1]', 7.9, 480, true), run('Next line', 11, 460, true))).toEqual(['than expected.', 'Next line']);
  });
  it('giữ chỉ số hoá học, đơn vị và số mũ', () => {
    expect(texts(run('H'), run('2', 9, 497), run('O over 5 km'), run('2', 7.9, 504), run(' and 10'), run('6', 7.9, 504, true))).toEqual(['H2O over 5 km2 and 106']);
  });
});

describe('phụ đề', () => {
  it('chỉ giữ lời thoại', () => {
    const srt = '1\n00:00:01,000 --> 00:00:02,000\n<i>Where have you been?</i>\n\n2\n00:00:03,000 --> 00:00:05,000\nI missed\nthe last bus.\n';
    expect(subtitleText(srt)).toBe('Where have you been? I missed the last bus.');
  });
  it('bỏ phần đầu của tệp VTT', () => expect(subtitleText('WEBVTT\n\n00:01.000 --> 00:02.000\nHello there.')).toBe('Hello there.'));
});
