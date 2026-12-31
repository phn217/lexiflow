import { ApiError } from '../errors.ts';
import { type AiProvider, UnusableAnswer } from './contract.ts';
import type { Task } from './tasks.ts';

/** Mô hình thỉnh thoảng trả lời sai khuôn; hỏi lại một lần là gần như luôn được. */
export async function ask<I, O>(provider: AiProvider, task: Task<I, O>, input: I, signal: AbortSignal): Promise<O> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const answer = await provider.answer({ system: task.system, material: task.material(input), schema: task.output, effort: task.effort }, signal);
      const checked = task.check ? task.check(answer, input) : answer;
      if (checked) return checked;
    } catch (error) {
      if (!(error instanceof UnusableAnswer)) throw error;
      console.warn('AI trả lời sai khuôn:', error.message);
    }
  }
  throw new ApiError(502, 'ai_unusable', 'AI trả lời không dùng được. Bấm thử lại một lần nữa.');
}
