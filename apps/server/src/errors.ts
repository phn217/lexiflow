import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** Lỗi có chủ đích. `message` hiện thẳng cho người dùng nên phải nói rõ chuyện gì và làm gì tiếp. */
export class ApiError extends Error {
  readonly status: ContentfulStatusCode;
  readonly code: string;
  constructor(status: ContentfulStatusCode, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}
