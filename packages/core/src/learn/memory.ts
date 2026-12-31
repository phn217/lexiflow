import { type Card, createEmptyCard, default_w, fsrs, type Grade as FsrsGrade, State } from 'ts-fsrs';
import type { Grade, LearningStatus, MemoryCard, Review } from '../types.ts';

/** Ôn lại khi xác suất nhớ tụt xuống mức này. */
export const TARGET_RETENTION = 0.9;
/** Độ bền từ 21 ngày trở lên thì coi là đã nhớ chắc. */
export const MASTERED_STABILITY = 21;
/** Quá hẹn chừng này thì từ mới học dở cũng tính là đang phai, không còn là "lát nữa hỏi lại". */
const SAME_SITTING = 6 * 3_600_000;

// Tắt fuzz để hai thiết bị có cùng lịch sử ôn luôn tính ra cùng một lịch.
const scheduler = fsrs({ request_retention: TARGET_RETENTION, enable_fuzz: false });

const DECAY = default_w[20]!;
const FORGETTING = 0.9 ** (-1 / DECAY) - 1;

export function newCard(id: string, now: number): MemoryCard {
  return fromFsrs(id, createEmptyCard(new Date(now)));
}

function fromFsrs(id: string, c: Card): MemoryCard {
  return {
    id,
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    state: c.state,
    reps: c.reps,
    lapses: c.lapses,
    learningSteps: c.learning_steps,
    scheduledDays: c.scheduled_days,
    lastReview: c.last_review ? c.last_review.getTime() : 0,
  };
}

function toFsrs(c: MemoryCard): Card {
  return {
    due: new Date(c.due),
    stability: c.stability,
    difficulty: c.difficulty,
    state: c.state,
    reps: c.reps,
    lapses: c.lapses,
    learning_steps: c.learningSteps,
    scheduled_days: c.scheduledDays,
    ...(c.lastReview ? { last_review: new Date(c.lastReview) } : {}),
  } as Card;
}

export function rate(card: MemoryCard, grade: Grade, now: number): MemoryCard {
  return fromFsrs(card.id, scheduler.next(toFsrs(card), new Date(Math.max(now, card.lastReview)), grade as unknown as FsrsGrade).card);
}

/**
 * Dựng lại trạng thái nhớ từ lịch sử ôn. Lịch sử chỉ có thêm chứ không sửa,
 * nên ôn trên hai máy cùng lúc rồi gộp lại vẫn đúng, không máy nào đè máy nào.
 */
export function replay(id: string, createdAt: number, reviews: readonly Pick<Review, 'id' | 'at' | 'grade'>[]): MemoryCard {
  const ordered = [...reviews].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  return ordered.reduce((card, r) => rate(card, r.grade, r.at), newCard(id, createdAt));
}

/** Xác suất còn nhớ ngay lúc này, 0..1. Từ chưa ôn lần nào trả về 0. */
export function recall(card: MemoryCard, now: number): number {
  if (!card.lastReview) return 0;
  // Đúng công thức quên của FSRS-6, nhưng tính cả phần lẻ của ngày để mực phai đều chứ không tụt từng nấc lúc nửa đêm.
  const days = Math.max(0, now - card.lastReview) / 86_400_000;
  return (1 + (FORGETTING * days) / card.stability) ** -DECAY;
}

export function isDue(card: MemoryCard, now: number): boolean {
  return card.due <= now;
}

export function statusOf(card: MemoryCard | undefined, known: boolean, now: number): LearningStatus {
  if (known) return 'known';
  if (!card || !card.lastReview) return 'new';
  if (isDue(card, now) && (card.state === State.Review || now - card.due > SAME_SITTING)) return 'fading';
  if (card.state === State.Review && card.stability >= MASTERED_STABILITY) return 'mastered';
  return 'learning';
}

/** Khoảng cách tới lần ôn kế tiếp nếu chọn từng mức, để ghi ngay trên nút bấm. */
export function previewIntervals(card: MemoryCard, now: number): Record<Grade, number> {
  const at = (g: Grade) => rate(card, g, now).due - now;
  return { 1: at(1), 2: at(2), 3: at(3), 4: at(4) };
}

export function formatInterval(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} giờ`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} ngày`;
  const months = Math.round(days / 30);
  return months < 12 ? `${months} tháng` : `${(days / 365).toFixed(1).replace('.0', '').replace('.', ',')} năm`;
}
