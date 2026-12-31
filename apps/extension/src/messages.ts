import type { LearningStatus } from '@lexiflow/core';
import type { DeviceSettings, PopupApi } from '@lexiflow/store';

/** Các việc popup được phép nhờ phần nền làm. Phần nền từ chối mọi tên khác. */
export const API_METHODS = ['lookup', 'save', 'remove', 'restore', 'review', 'explain', 'translateOnline', 'open'] as const satisfies readonly (keyof PopupApi)[];
export type ApiMethod = (typeof API_METHODS)[number];

/** Từ đã lưu, gom theo trạng thái cho gọn: một kho 5.000 từ chỉ còn khoảng 60 KB. */
export type WordsByStatus = Partial<Record<LearningStatus, string[]>>;

export interface PageState {
  enabled: boolean;
  theme: DeviceSettings['theme'];
  selection: DeviceSettings['selection'];
  highlight: boolean;
  words: WordsByStatus;
  /** Những từ ở trên là tính từ. */
  adjectives: string[];
}

export interface FontFile {
  family: string;
  unicodeRange: string;
  /** base64 */
  data: string;
}

export interface Article {
  title: string;
  text: string;
  url: string;
}

export interface FoundWord {
  id: string;
  term: string;
  status: LearningStatus;
  count: number;
}

/** Từ trang web gửi về phần nền. */
export type ToBackground =
  | { type: 'api'; method: ApiMethod; args: unknown[] }
  | { type: 'translator-state' }
  | { type: 'translate'; text: string }
  | { type: 'page-state' }
  | { type: 'encounters'; ids: string[] }
  | { type: 'fonts' }
  /** Trang ứng dụng trong extension báo dữ liệu vừa đổi. */
  | { type: 'changed' };

/** Từ phần nền hoặc khung công cụ gửi tới trang web. */
export type ToPage =
  | { type: 'ping' }
  | { type: 'lookup' }
  | { type: 'words' }
  | { type: 'show'; id: string }
  | { type: 'article' };

export type Reply<T> = { ok: true; value: T } | { ok: false; message: string };

/** Khoá trong chrome.storage.local, đổi giá trị mỗi khi kho từ hoặc cài đặt đổi để mọi trang đang mở biết mà vẽ lại. */
export const REVISION = 'revision';
