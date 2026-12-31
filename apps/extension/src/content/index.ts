import { PageSession } from './session.ts';

declare global {
  var mucSession: PageSession | undefined;
}

// Có thể được đưa vào cùng một trang nhiều lần (vừa cập nhật, vừa cấp quyền): bản mới thay bản cũ.
globalThis.mucSession?.stop();
globalThis.mucSession = new PageSession();
