import type { z } from 'zod';
import { ApiError } from '../errors.ts';

export interface Question<T> {
  /** Việc phải làm và luật phải theo. */
  system: string;
  /** Chữ của người dùng, đã bọc thẻ. */
  material: string;
  schema: z.ZodType<T>;
  effort: 'low' | 'medium';
}
export interface Conversation {
  system: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
}

/** Mọi nhà cung cấp AI đều gói vào hai việc này, nên đổi nhà cung cấp không phải sửa chỗ nào khác. */
export interface AiProvider {
  readonly name: string;
  readonly model: string;
  /** Trả lời đúng khuôn. Ném UnusableAnswer khi mô hình trả lời hỏng, để nơi gọi thử lại. */
  answer<T>(question: Question<T>, signal: AbortSignal): Promise<T>;
  /** Trò chuyện, chữ ra tới đâu trả tới đó. */
  chat(conversation: Conversation, signal: AbortSignal): AsyncIterable<string>;
}

export class UnusableAnswer extends Error {}

export const refused = () => new ApiError(422, 'ai_refused', 'AI từ chối trả lời nội dung này. Thử với câu khác.');
export const overloaded = () => new ApiError(503, 'ai_busy', 'AI đang quá tải. Thử lại sau ít phút.');
export const misconfigured = () => new ApiError(502, 'ai_setup', 'Máy chủ gọi AI không được: khoá, tên mô hình hoặc số dư có vấn đề. Báo cho người dựng máy chủ.');
