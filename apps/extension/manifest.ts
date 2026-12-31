import { BRAND } from '../../packages/core/src/brand.ts';

/**
 * Khoá công khai giữ cho mã của tiện ích không đổi dù cài từ thư mục nào. Thiếu nó, Chrome tính mã theo đường dẫn:
 * giải nén bản mới sang thư mục khác là mở ra một kho trống. Cửa hàng Chrome tự cấp mã riêng nên bản gửi lên đó bỏ khoá này.
 */
const PUBLIC_KEY = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAxMtfOkIqkce2wZYyMTAQ4m6qfzFJ7LEkCW6ESHzjqY+MCZMLyvAsrGDoTaneOuk14aSN+26n/y4GkbXjryW96pFQpyECX5MPtlEaS/v5auSXJu2UE1HPVuL4h40kjIoRPSx78HjB/E8MAJG0hUSXAiq8RueRklzpbYIL+W+mn/OOIYV60li5Vd3KHNTqj2iK9cUF39cfbeyRW9JQsnDQDSDFFbw0Bq3dBeiA6Z8czAuklICwGc209aVdtpSerOOyFKe70C/sugrN/C+ZmR15cbr4k7a1enodTlvE+luJtO2yvlsIikb9qSjQaEWm9b39ImKCBbOailpp6wki91EfXwIDAQAB';

const icons = (kind: 'icon' | 'off') => Object.fromEntries([16, 32, 48, 128].map((size) => [size, `icons/${kind}-${size}.png`]));

export interface ManifestOptions {
  version: string;
  /** Bản gửi lên cửa hàng Chrome. */
  store?: boolean;
  /** Bản cho kiểm thử tự động: có sẵn quyền trên mọi trang, vì hộp thoại xin quyền của Chrome không bấm bằng mã được. */
  test?: boolean;
}

export function manifest({ version, store = false, test = false }: ManifestOptions): chrome.runtime.ManifestV3 {
  const sites = ['http://*/*', 'https://*/*'];
  return {
    manifest_version: 3,
    name: `${BRAND.name}: tra và nhớ từ tiếng Anh`,
    short_name: BRAND.name,
    version,
    description: 'Bấm đúp vào từ tiếng Anh trên trang bất kỳ để xem nghĩa hợp với câu, lưu kèm câu đó và ôn đúng lúc sắp quên.',
    ...(store ? {} : { key: PUBLIC_KEY }),
    icons: icons('icon'),
    action: { default_popup: 'toolbar.html', default_icon: icons('icon'), default_title: BRAND.name },
    background: { service_worker: 'background.js', type: 'module' },
    options_page: 'index.html#/cai-dat',
    commands: { lookup: { suggested_key: { default: 'Alt+M' }, description: 'Tra chữ đang bôi đen' } },
    // unlimitedStorage: để Chrome không tự xoá kho từ khi máy sắp hết chỗ. Không quyền nào ở đây khiến Chrome hiện cảnh báo lúc cài.
    permissions: ['activeTab', 'scripting', 'contextMenus', 'storage', 'unlimitedStorage', 'alarms'],
    ...(test ? { host_permissions: sites } : { optional_host_permissions: sites }),
    minimum_chrome_version: '123',
  };
}
