import Dexie from 'dexie';
import { db } from './services.ts';

const VISIBLE_OUTSIDE = new RegExp(`^idb://${db.name}/(words|cards|local)/`);

/**
 * Chỉ dùng khi ứng dụng nằm trong tiện ích: mỗi khi kho từ hoặc cài đặt đổi thì báo phần nền,
 * để nét mực trên các trang đang mở và con số trên biểu tượng đổi theo ngay.
 */
export function keepPagesFresh(): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tell = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void chrome.runtime.sendMessage({ type: 'changed' }).catch(() => undefined), 300);
  };
  Dexie.on('storagemutated', (parts) => void (Object.keys(parts).some((key) => VISIBLE_OUTSIDE.test(key)) && tell()));
  // Báo cả lúc mở: xoá sạch dữ liệu xong thì ứng dụng tải lại từ đầu.
  tell();
}
