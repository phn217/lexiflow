import { addDoc } from './docs.ts';
import { href } from './router.tsx';

/**
 * Trên điện thoại, chọn "Chia sẻ" rồi chọn Mực: hệ điều hành mở trang này kèm ?text=…
 * (khai báo ở share_target trong manifest). Đoạn chữ được mở luôn thành bài đọc.
 */
export async function receiveShared(): Promise<void> {
  const query = new URLSearchParams(location.search);
  const text = query.get('text')?.trim() ?? '';
  const url = query.get('url')?.trim() || /^https?:\/\/\S+$/.exec(text)?.[0] || '';
  if (!text && !url) return;
  const target = text && text !== url ? `/doc/${await addDoc({ title: query.get('title') ?? '', text, source: url, kind: 'share' })}` : '/doc';
  history.replaceState(null, '', `${location.pathname}${href(target, target === '/doc' ? { link: url } : {})}`);
}
