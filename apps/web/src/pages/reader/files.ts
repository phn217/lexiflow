import { joinPages, linesOf, markParagraphs, type PdfRun, subtitleText } from '@lexiflow/core';

export const ACCEPTED = '.pdf,.txt,.md,.srt,.vtt';
const MAX_BYTES = 40_000_000;

export interface OpenedFile {
  title: string;
  text: string;
  kind: 'pdf' | 'text';
}

/** Đọc tệp ngay trong trình duyệt, không gửi đi đâu. */
export async function openFile(file: File, onProgress: (text: string) => void): Promise<OpenedFile> {
  const title = file.name.replace(/\.[^.]+$/, '');
  if (file.size > MAX_BYTES) throw new Error('Tệp quá lớn. Chọn tệp dưới 40 MB, hoặc tách lấy phần cần đọc.');
  if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') return { title, text: await readPdf(file, onProgress), kind: 'pdf' };
  const raw = await file.text();
  const text = /\.(srt|vtt)$/i.test(file.name) ? subtitleText(raw) : raw.replace(/\r/g, '');
  if (!text.trim()) throw new Error('Tệp này không có chữ nào.');
  return { title, text, kind: 'text' };
}

async function readPdf(file: File, onProgress: (text: string) => void): Promise<string> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const pdf = await task.promise;
    const pages: string[][] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      onProgress(`Đang đọc trang ${n}/${pdf.numPages}`);
      const { items } = await (await pdf.getPage(n)).getTextContent();
      const runs = items.flatMap((item): PdfRun[] => {
        if (!('str' in item)) return [];
        const [, , skew, height, x, y] = item.transform as number[];
        return [{ text: item.str, x: x!, y: y!, size: Math.hypot(skew!, height!) || 1, endsLine: item.hasEOL }];
      });
      pages.push(markParagraphs(linesOf(runs)));
    }
    const text = joinPages(pages);
    if (text.length < 40) throw new Error('PDF này là ảnh quét nên không có chữ để đọc. Thử bản PDF mà bạn bôi đen được chữ.');
    return text;
  } catch (error) {
    if ((error as Error).name === 'PasswordException') throw new Error('PDF này đặt mật khẩu. Mở khoá rồi lưu lại một bản khác để dùng.');
    if ((error as Error).name === 'InvalidPDFException') throw new Error('Tệp này hỏng hoặc không phải PDF.');
    throw error;
  } finally {
    await task.destroy();
  }
}
