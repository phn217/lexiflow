/**
 * Phần của Cloudflare mà máy chủ dùng tới. Khai báo gọn ở đây để kiểu toàn cục của Workers
 * không đè lên kiểu của trình duyệt trong cùng kho mã.
 */
export interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface Database {
  prepare(sql: string): Statement;
  /** Chạy trọn gói trong một giao dịch: hoặc xong hết, hoặc không đổi gì. */
  batch(statements: Statement[]): Promise<{ results: unknown[] }[]>;
}
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}
export interface WorkersAi {
  run(model: string, input: Record<string, unknown>, options?: { signal?: AbortSignal }): Promise<unknown>;
}

export interface Env {
  DB: Database;
  LIMITER: RateLimiter;
  /** Chỉ có khi bật dòng "ai" trong wrangler.jsonc. */
  AI?: WorkersAi;
  ANTHROPIC_API_KEY?: string;
  AI_BASE_URL?: string;
  AI_API_KEY?: string;
  AI_MODEL?: string;
  AI_DAILY_LIMIT?: string;
  AI_TOTAL_DAILY_LIMIT?: string;
  /** Có đặt thì ai muốn mở tài khoản mới phải biết mã này. */
  SIGNUP_CODE?: string;
}

export interface Device {
  id: string;
  account: string;
  /** Mức AI riêng của tài khoản; null là theo mức chung. */
  aiLimit: number | null;
}

export interface App {
  Bindings: Env;
  Variables: { device: Device };
}

