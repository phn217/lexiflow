export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export const CEFR_LEVELS: readonly CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export type PartOfSpeech =
  | 'noun' | 'verb' | 'adj' | 'adv' | 'prep' | 'conj' | 'pron' | 'det'
  | 'intj' | 'num' | 'phrase' | 'abbrev' | 'name' | 'affix';

export const POS_LABEL: Record<PartOfSpeech, string> = {
  noun: 'danh từ', verb: 'động từ', adj: 'tính từ', adv: 'trạng từ', prep: 'giới từ',
  conj: 'liên từ', pron: 'đại từ', det: 'từ hạn định', intj: 'thán từ', num: 'số từ',
  phrase: 'cụm từ', abbrev: 'viết tắt', name: 'tên riêng', affix: 'phụ tố',
};

/** Phần chung của mọi bản ghi được đồng bộ. */
export interface SyncedRow {
  id: string;
  updatedAt: number;
  deleted: 0 | 1;
  /** 1 = có thay đổi chưa gửi lên server. */
  dirty: 0 | 1;
}

export type WordKind = 'word' | 'phrase' | 'sentence';

export interface Word extends SyncedRow {
  term: string;
  kind: WordKind;
  pos: PartOfSpeech | '';
  ipa: string;
  meaning: string;
  note: string;
  cefr: CefrLevel | '';
  /** true khi cấp độ suy ra từ tần suất, không phải từ danh sách CEFR-J. */
  cefrEstimated: boolean;
  topic: string;
  tags: string[];
  collections: string[];
  /** Người học tự nói "tôi biết từ này rồi": không đưa vào lịch ôn. */
  known: boolean;
  /** Từ gần nghĩa do AI trả về, dùng để nối trong bản đồ từ. */
  synonyms: string[];
  createdAt: number;
}

export interface WordContext extends SyncedRow {
  wordId: string;
  /** Đúng dạng chữ đã gặp trong câu, ví dụ "gave up". */
  surface: string;
  sentence: string;
  translation: string;
  /** Nghĩa trong riêng câu này; có thể khác nghĩa chính của từ. */
  meaning: string;
  title: string;
  url: string;
  createdAt: number;
}

/** 1 Quên, 2 Khó, 3 Nhớ, 4 Dễ. */
export type Grade = 1 | 2 | 3 | 4;
export const GRADE_LABEL: Record<Grade, string> = { 1: 'Quên', 2: 'Khó', 3: 'Nhớ', 4: 'Dễ' };
export type ReviewMode = 'flashcard' | 'choice' | 'cloze' | 'type' | 'page' | 'produce';

export interface Review extends SyncedRow {
  wordId: string;
  grade: Grade;
  mode: ReviewMode;
  at: number;
  /** Từ bị chọn nhầm trong câu trắc nghiệm, để tìm cặp dễ lẫn. */
  confusedWith: string;
}

/** Số lần gặp lại một từ đã lưu khi đang đọc web, gộp theo ngày và thiết bị. */
export interface Encounter extends SyncedRow {
  wordId: string;
  day: string;
  count: number;
}

/** Trạng thái ghi nhớ, luôn tính lại được từ lịch sử ôn nên không cần đồng bộ. */
export interface MemoryCard {
  id: string;
  due: number;
  stability: number;
  difficulty: number;
  state: number;
  reps: number;
  lapses: number;
  learningSteps: number;
  scheduledDays: number;
  lastReview: number;
}

export type LearningStatus = 'new' | 'learning' | 'fading' | 'mastered' | 'known';
export const STATUS_LABEL: Record<LearningStatus, string> = {
  new: 'Mới lưu', learning: 'Đang học', fading: 'Đang chìm', mastered: 'Nhớ chắc', known: 'Đã biết sẵn',
};

export interface DictionarySense {
  pos: PartOfSpeech;
  gloss: string;
  example?: string;
  exampleVi?: string;
}

export interface DictionaryEntry {
  term: string;
  ipa: string;
  cefr: CefrLevel | '';
  cefrEstimated: boolean;
  /** Thứ hạng tần suất trong 20.000 từ gốc phổ biến nhất; 0 = ngoài danh sách. */
  rank: number;
  senses: DictionarySense[];
  /** Thành ngữ, cụm động từ có chứa từ này. */
  phrases: string[];
}

/** Bài đọc trong mục Đọc. Chỉ nằm trên máy, không gửi đi đâu. */
export interface ReadingDoc {
  id: string;
  title: string;
  text: string;
  source: string;
  /** `page`: lấy từ trang web qua extension. */
  kind: 'text' | 'pdf' | 'story' | 'share' | 'page';
  createdAt: number;
  openedAt: number;
  /** 0..1, vị trí đọc gần nhất. */
  progress: number;
  /** Từ được nhắm tới khi AI viết truyện. */
  targetWords: string[];
}
