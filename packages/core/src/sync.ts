/** Giao thức đồng bộ dùng chung cho trình duyệt và server. */
export const SYNC_KINDS = ['word', 'context', 'review', 'encounter', 'setting'] as const;
export type SyncKind = (typeof SYNC_KINDS)[number];

export interface SyncChange {
  kind: SyncKind;
  id: string;
  updatedAt: number;
  deleted: 0 | 1;
  data: Record<string, unknown>;
}

export interface SyncRequest {
  /** Mốc cuối cùng máy này đã nhận; 0 là chưa đồng bộ lần nào. */
  cursor: number;
  changes: SyncChange[];
}

export interface SyncResponse {
  cursor: number;
  changes: SyncChange[];
  /** true = còn nữa, gọi tiếp ngay. */
  more: boolean;
}

export const MAX_CHANGES_PER_PUSH = 200;
export const PULL_PAGE = 500;

/** Bản sửa sau cùng thắng; hoà thì bản xoá thắng để hai máy luôn đi tới cùng kết quả. */
export function incomingWins(local: { updatedAt: number; deleted: 0 | 1 } | undefined, incoming: { updatedAt: number; deleted: 0 | 1 }): boolean {
  if (!local) return true;
  if (incoming.updatedAt !== local.updatedAt) return incoming.updatedAt > local.updatedAt;
  return incoming.deleted > local.deleted;
}

export interface ServerInfo {
  name: string;
  version: string;
  /** 'invite': phải có mã mời mới mở được tài khoản mới. */
  signup: 'open' | 'invite';
  ai: { enabled: boolean; provider: string; model: string; dailyLimit: number };
}
