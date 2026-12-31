/**
 * Hợp đồng giữa ứng dụng và server AI. Server dùng schema để ép và kiểm tra đầu ra của mô hình;
 * phía trình duyệt chỉ lấy kiểu dữ liệu nên không phải tải zod.
 */
import { z } from 'zod';
import { GENERAL_TOPIC, TOPICS } from './library/topics.ts';

const LIMITS = { term: 120, sentence: 1200, passage: 8000 } as const;
const topicIds: [string, ...string[]] = [GENERAL_TOPIC, ...TOPICS.map((t) => t.id)];

export const explainInput = z.object({
  term: z.string().trim().min(1).max(LIMITS.term),
  sentence: z.string().trim().max(LIMITS.sentence),
});
export const explainOutput = z.object({
  meaning_vi: z.string().describe('Nghĩa tiếng Việt của mục từ ĐÚNG trong câu này, ngắn như trong từ điển'),
  sentence_vi: z.string().describe('Bản dịch tự nhiên của cả câu; chuỗi rỗng nếu không có câu'),
  why_vi: z.string().describe('1-2 câu tiếng Việt giải thích vì sao trong câu này từ mang nghĩa đó'),
  register: z.enum(['trang trọng', 'trung tính', 'thân mật', 'tiếng lóng', 'chuyên ngành']),
  lemma: z.string().describe('Dạng gốc tiếng Anh, hoặc cả cụm nếu là idiom hay phrasal verb'),
  pos: z.enum(['noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'det', 'intj', 'num', 'phrase', 'abbrev', 'name']),
  synonyms: z.array(z.object({ term: z.string(), difference_vi: z.string().describe('Khác gì so với từ đang tra, dưới 15 chữ') })).describe('0-3 từ gần nghĩa'),
  collocations: z.array(z.string()).describe('2-4 kết hợp từ hay gặp, tiếng Anh'),
  examples: z.array(z.object({ en: z.string(), vi: z.string() })).describe('Đúng 2 ví dụ mới, cùng nghĩa này'),
  structure: z.array(z.object({ text: z.string().describe('Đoạn trích nguyên văn từ câu'), role_vi: z.string().describe('Vai trò ngữ pháp, tiếng Việt') })).describe('Các phần chính của câu theo thứ tự; rỗng nếu không có câu'),
  memory_hook_vi: z.string().describe('Một mẹo nhớ ngắn, cụ thể, tiếng Việt'),
  topic: z.enum(topicIds),
});

export const storyInput = z.object({
  words: z.array(z.object({ term: z.string().max(LIMITS.term), meaning: z.string().max(300) })).min(3).max(15),
  level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
  theme: z.string().trim().max(200),
});
export const storyOutput = z.object({
  title: z.string(),
  paragraphs: z.array(z.string()).describe('4-7 đoạn tiếng Anh thuần chữ, không markdown'),
  used: z.array(z.string()).describe('Những từ trong danh sách thật sự đã dùng'),
});

export const quizInput = z.object({
  title: z.string().max(300),
  passage: z.string().trim().min(80).max(LIMITS.passage),
  level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
});
export const quizOutput = z.object({
  questions: z.array(
    z.object({
      question: z.string().describe('Câu hỏi tiếng Anh'),
      options: z.array(z.string()).describe('Đúng 4 lựa chọn tiếng Anh'),
      answer: z.number().int().describe('Vị trí đáp án đúng, 0 đến 3'),
      why_vi: z.string().describe('Giải thích ngắn bằng tiếng Việt'),
      evidence: z.string().describe('Câu trích nguyên văn từ bài làm bằng chứng'),
    }),
  ),
});

export const gradeInput = z.object({
  term: z.string().trim().min(1).max(LIMITS.term),
  meaning: z.string().max(300),
  sentence: z.string().trim().min(3).max(600),
});
export const gradeOutput = z.object({
  verdict: z.enum(['natural', 'understandable', 'wrong']).describe('natural: dùng đúng và tự nhiên; understandable: hiểu được nhưng còn lỗi; wrong: dùng sai từ'),
  corrected: z.string().describe('Câu đã sửa, giữ ý của người học; giữ nguyên nếu đã tốt'),
  feedback_vi: z.string().describe('2-3 câu nhận xét cụ thể bằng tiếng Việt, nói lỗi lớn nhất trước'),
  better: z.string().describe('Một cách diễn đạt hay hơn bằng tiếng Anh'),
});

export const compareInput = z.object({
  a: z.string().trim().min(1).max(LIMITS.term),
  b: z.string().trim().min(1).max(LIMITS.term),
});
export const compareOutput = z.object({
  summary_vi: z.string().describe('Khác nhau cốt lõi, một câu tiếng Việt'),
  a: z.object({ when_vi: z.string(), example: z.string(), example_vi: z.string() }),
  b: z.object({ when_vi: z.string(), example: z.string(), example_vi: z.string() }),
  tip_vi: z.string().describe('Mẹo để không nhầm nữa'),
  check: z.object({ sentence: z.string().describe('Câu tiếng Anh có chỗ trống ____ chỉ điền được một trong hai từ'), answer: z.enum(['a', 'b']) }),
});

export const simplifyInput = z.object({
  passage: z.string().trim().min(3).max(3000),
  level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
});
export const simplifyOutput = z.object({
  simple: z.string().describe('Viết lại bằng tiếng Anh dễ hơn, giữ đủ ý'),
  vietnamese: z.string().describe('Bản dịch tiếng Việt tự nhiên của đoạn gốc'),
});

export const chatInput = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(4000) })).min(1).max(40),
  learner: z.object({
    level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
    words: z.array(z.object({ term: z.string().max(LIMITS.term), meaning: z.string().max(300) })).max(25),
  }),
});

export type ExplainInput = z.infer<typeof explainInput>;
export type Explanation = z.infer<typeof explainOutput>;
export type StoryInput = z.infer<typeof storyInput>;
export type Story = z.infer<typeof storyOutput>;
export type QuizInput = z.infer<typeof quizInput>;
export type Quiz = z.infer<typeof quizOutput>;
export type GradeInput = z.infer<typeof gradeInput>;
export type SentenceGrade = z.infer<typeof gradeOutput>;
export type CompareInput = z.infer<typeof compareInput>;
export type Comparison = z.infer<typeof compareOutput>;
export type SimplifyInput = z.infer<typeof simplifyInput>;
export type Simplified = z.infer<typeof simplifyOutput>;
export type ChatInput = z.infer<typeof chatInput>;
