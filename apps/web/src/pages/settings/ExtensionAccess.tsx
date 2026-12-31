import { useEffect, useState } from 'react';

const ORIGINS = { origins: ['http://*/*', 'https://*/*'] };

/** Xin quyền chạy trên mọi trang. Mặc định tiện ích chỉ chạm vào trang khi người dùng bấm vào biểu tượng của nó. */
export function ExtensionAccess() {
  const [granted, setGranted] = useState<boolean | null>(null);
  useEffect(() => void chrome.permissions.contains(ORIGINS).then(setGranted), []);
  if (granted === null) return null;
  if (granted) {
    return (
      <>
        <strong>Mực đang bật trên mọi trang</strong>
        <span>Mở một trang tiếng Anh rồi bấm đúp vào từ lạ. Muốn tắt ở trang nào thì bấm biểu tượng Mực trên thanh công cụ.</span>
        <button type="button" className="link" onClick={() => void chrome.permissions.remove(ORIGINS).then((ok) => ok && setGranted(false))}>
          Thu hồi quyền
        </button>
      </>
    );
  }
  return (
    <>
      <button type="button" className="link" onClick={() => void chrome.permissions.request(ORIGINS).then(setGranted)}>
        Cho Mực chạy trên mọi trang
      </button>
      <span>Để bấm đúp là tra được ngay và từ đã lưu được gạch chân khi gặp lại. Mực chỉ đọc chữ trên máy bạn, không gửi trang đi đâu.</span>
    </>
  );
}
