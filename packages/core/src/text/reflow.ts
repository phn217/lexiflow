/** Nối các dòng bị ngắt cứng của PDF thành đoạn văn đọc được. Dòng trống là hết đoạn. */
export function reflow(lines: readonly string[]): string {
  const widths = lines.map((l) => l.trim().length).filter((n) => n > 20).sort((a, b) => a - b);
  const usual = widths[Math.floor(widths.length * 0.7)] ?? 80;
  const paragraphs: string[] = [];
  let current = '';
  const flush = () => {
    if (current.trim()) paragraphs.push(current.trim());
    current = '';
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) {
      flush();
      continue;
    }
    // "exam-" cuối dòng, "ple" đầu dòng sau: một từ bị gạch nối vì hết chỗ.
    if (/[a-z]-$/.test(current) && /^[a-z]/.test(line)) current = current.slice(0, -1) + line;
    else current += (current ? ' ' : '') + line;
    // Dòng kết câu mà ngắn hẳn so với các dòng khác là dòng cuối của đoạn.
    if (/[.!?…]["”’)\]]*$/.test(line) && line.length < usual * 0.8) flush();
  }
  flush();
  return paragraphs.join('\n\n');
}

/** Một dòng chữ trong PDF, kèm chỗ đứng của nó. Trục y của PDF hướng lên trên. */
export interface PlacedLine {
  text: string;
  x: number;
  y: number;
  /** Cỡ chữ. */
  size: number;
}

/** Một mẩu chữ như PDF lưu. Một dòng thường gồm nhiều mẩu. */
export interface PdfRun extends PlacedLine {
  endsLine: boolean;
}

const NOTE_MARK = /^\s*[[(]?[\d*†‡§][\d\s,;–*†‡§-]*[\])]?\s*$/;
/** Chữ mà số chú thích hay bám vào. "km²" và "10⁶" không nằm trong số này nên được giữ nguyên. */
const NOTED = /([a-z]{3}|[.,;:!?”’")])$/i;

/** Ghép các mẩu thành dòng và bỏ số chú thích nhỏ ở vai chữ, vì "learners¹" thì tra không ra. */
export function linesOf(runs: readonly PdfRun[]): PlacedLine[] {
  const lines: PlacedLine[] = [];
  let line: PlacedLine | null = null;
  for (const run of runs) {
    const before = line ?? lines.at(-1);
    const small = !!before && run.size < before.size * 0.88 && NOTE_MARK.test(run.text);
    if (small && (!line || (run.y > line.y && NOTED.test(line.text)))) {
      // Bỏ qua, nhưng dấu hết dòng của mẩu này vẫn có giá trị.
    } else if (line) {
      line.text += run.text;
      if (run.text.trim()) line.size = Math.max(line.size, run.size);
    } else if (run.text.trim()) lines.push((line = { text: run.text, x: run.x, y: run.y, size: run.size }));
    if (run.endsLine) line = null;
  }
  return lines;
}

/**
 * Chèn dòng trống vào chỗ hết đoạn, dựa vào cách trình bày: khoảng cách dòng rộng hơn bình thường,
 * đổi cỡ chữ (tiêu đề), hoặc dòng đầu thụt vào như sách và bài báo khoa học.
 */
export function markParagraphs(lines: readonly PlacedLine[]): string[] {
  // Tính theo cỡ chữ, vì tiêu đề hai dòng có khoảng cách rộng hơn thân bài mà vẫn là một đoạn.
  const gap = (before: PlacedLine, line: PlacedLine) => (before.y - line.y) / Math.max(before.size, line.size);
  const gaps = lines.slice(1).map((l, i) => gap(lines[i]!, l)).filter((g) => g > 0).sort((a, b) => a - b);
  const usual = gaps[Math.floor(gaps.length / 2)] ?? 0;
  const out: string[] = [];
  lines.forEach((line, i) => {
    const before = lines[i - 1];
    const after = lines[i + 1];
    if (before) {
      const apart = usual > 0 && gap(before, line) > usual * 1.3;
      const resized = Math.abs(before.size - line.size) > Math.min(before.size, line.size) * 0.08;
      const indented = !!after && line.x > before.x + line.size * 0.6 && line.x > after.x + line.size * 0.6 && Math.abs(before.x - after.x) < 2;
      if (apart || resized || indented) out.push('');
    }
    out.push(line.text);
  });
  return out;
}

/** Bỏ số trang và dòng đầu/chân trang lặp đi lặp lại rồi mới nối các trang. */
export function joinPages(pages: readonly (readonly string[])[]): string {
  const seen = new Map<string, number>();
  const key = (line: string) => line.replace(/\d+/g, '#').trim().toLowerCase();
  for (const page of pages) for (const k of new Set([...page.slice(0, 2), ...page.slice(-2)].map(key))) seen.set(k, (seen.get(k) ?? 0) + 1);
  // Tiêu đề chạy trang gần như không bao giờ kết thúc bằng dấu chấm câu, còn câu văn thì có.
  const furniture = (line: string) =>
    /^[\s\d|–—-]*$/.test(line) || (pages.length >= 3 && !/[.!?]["”’)]*\s*$/.test(line) && (seen.get(key(line)) ?? 0) >= Math.max(3, pages.length * 0.4));
  const kept: string[] = [];
  for (const page of pages) {
    let start = 0;
    let end = page.length;
    while (start < end && start < 3 && furniture(page[start]!)) start++;
    while (end > start && page.length - end < 4 && furniture(page[end - 1]!)) end--;
    kept.push(...page.slice(start, end));
  }
  return reflow(kept);
}

/** Phụ đề .srt hoặc .vtt: bỏ số thứ tự, mốc giờ, thẻ định dạng; giữ lời thoại theo cụm. */
export function subtitleText(source: string): string {
  const said: string[] = [];
  for (const block of source.replace(/\r/g, '').split(/\n{2,}/)) {
    const lines = block.split('\n').filter((l) => l.trim() && !/^\d+$/.test(l.trim()) && !l.includes('-->') && !/^(WEBVTT|NOTE|STYLE)/.test(l));
    const text = lines.join(' ').replace(/<[^>]+>|\{[^}]+\}/g, '').replace(/\s+/g, ' ').trim();
    if (text && text !== said.at(-1)) said.push(text);
  }
  // Gộp vài câu thoại thành một đoạn để không phải cuộn mỏi tay.
  const paragraphs: string[] = [];
  let current = '';
  for (const line of said) {
    current += (current ? ' ' : '') + line;
    if (current.length > 320 && /[.!?]["”]?$/.test(current)) paragraphs.push(current), (current = '');
  }
  if (current) paragraphs.push(current);
  return paragraphs.join('\n\n');
}
