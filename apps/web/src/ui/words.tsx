import { type LearningStatus, POS_LABEL, STATUS_LABEL } from '@lexiflow/core';
import { speak } from '@lexiflow/popup';
import type { ReactNode } from 'react';
import { useData, type WordView } from '../app/data.tsx';
import { Icon } from './Icon.tsx';

/** Mức biết của một bài. Làm tròn xuống, để 94,6% không hiện thành 95% rồi lại khuyên học thêm cho đủ 95%. */
export const knownPercent = (ratio: number): string => `${Math.floor(ratio * 100)}%`;

export function percent(ratio: number, digits = 0): string {
  return `${(ratio * 100).toFixed(digits).replace('.', ',')}%`;
}

export function StatusMark({ status, children }: { status: LearningStatus; children?: ReactNode }) {
  return <span className={`stroke stroke-${status}`}>{children ?? STATUS_LABEL[status]}</span>;
}

export function SpeakButton({ text }: { text: string }) {
  const { device } = useData();
  return (
    <button type="button" className="icon-btn" aria-label={`Nghe phát âm ${text}`} title="Nghe phát âm" onClick={() => void speak(text, device.accent)}>
      <Icon name="speak" />
    </button>
  );
}

/** Dấu cách không gãy, để "động từ" không bị xé làm hai dòng. */
export function posLabel(word: Pick<WordView, 'pos'>): string {
  return word.pos ? POS_LABEL[word.pos].replaceAll(' ', '\u00a0') : '';
}

/** Câu gốc với đúng dạng chữ đã gặp được tô vệt đèn. `brief`: chỗ chỉ đủ một dòng thì bắt đầu gần từ, để từ không bị cắt mất. */
export function Quote({ sentence, surface, brief = false }: { sentence: string; surface: string; brief?: boolean }) {
  const at = surface ? sentence.toLowerCase().indexOf(surface.toLowerCase()) : -1;
  if (at < 0) return <>{sentence}</>;
  const from = brief && at > 44 ? sentence.indexOf(' ', at - 30) + 1 : 0;
  return (
    <>
      {from > 0 && '… '}
      {sentence.slice(from, at)}
      <mark>{sentence.slice(at, at + surface.length)}</mark>
      {sentence.slice(at + surface.length)}
    </>
  );
}

const format = new Intl.RelativeTimeFormat('vi', { numeric: 'auto' });
const relative = { format: (n: number, unit: Intl.RelativeTimeFormatUnit) => format.format(n, unit).toLowerCase() };
const DAY = 86_400_000;

/** "hôm qua", "lát nữa", "3 ngày nữa", "2 tuần trước". */
export function whenText(time: number, now: number): string {
  const days = Math.round((new Date(time).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
  if (days === 0) {
    const hours = Math.round((time - now) / 3_600_000);
    if (Math.abs(hours) < 1) return time > now ? 'lát nữa' : 'vừa xong';
    return relative.format(hours, 'hour');
  }
  if (Math.abs(days) < 14) return relative.format(days, 'day');
  if (Math.abs(days) < 60) return relative.format(Math.round(days / 7), 'week');
  return Math.abs(days) < 365 ? relative.format(Math.round(days / 30), 'month') : relative.format(Math.round(days / 365), 'year');
}

/** Cho việc đã xảy ra: đồng hồ của trang thỉnh thoảng mới nhích, nên việc vừa làm xong có khi muộn hơn nó vài giây. */
export const sinceText = (time: number, now: number) => whenText(Math.min(time, now), now);
