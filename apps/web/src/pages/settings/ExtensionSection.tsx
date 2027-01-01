import { BRAND } from '@lexiflow/core';
import type { DeviceSettings } from '@lexiflow/store';
import { IN_EXTENSION } from '../../app/services.ts';
import { ExtensionAccess } from './ExtensionAccess.tsx';
import { useDevice } from './useSettings.ts';

export function ExtensionSection() {
  return IN_EXTENSION ? <OnWebPages /> : <InstallSteps />;
}

function OnWebPages() {
  const [device, change] = useDevice();
  return (
    <div className="stack">
      <div className="stack extension-access">
        <ExtensionAccess />
      </div>
      <label className="field">
        <span>Khi bôi đen chữ</span>
        <select className="input" value={device.selection} onChange={(e) => change({ selection: e.target.value as DeviceSettings['selection'] })}>
          <option value="button">Hiện nút nhỏ, bấm mới tra</option>
          <option value="instant">Tra luôn</option>
          <option value="off">Không làm gì, chỉ tra khi bấm đúp</option>
        </select>
        <small>Cách nào thì phím Alt+M cũng tra ngay chữ đang bôi đen.</small>
      </label>
      <label className="check">
        <input type="checkbox" checked={device.highlight} onChange={(e) => change({ highlight: e.target.checked })} />
        <span>Gạch chân từ đã lưu khi gặp lại</span>
      </label>
      <label className="check">
        <input type="checkbox" checked={device.badge} onChange={(e) => change({ badge: e.target.checked })} />
        <span>Hiện số từ đang chìm trên biểu tượng của Mực</span>
      </label>
      {device.disabledHosts.length > 0 && (
        <div>
          <h3>Trang đang tắt Mực</h3>
          <ul>
            {device.disabledHosts.map((host) => (
              <li key={host} className="row">
                {host}
                <button type="button" className="link" onClick={() => change({ disabledHosts: device.disabledHosts.filter((h) => h !== host) })}>
                  Bật lại
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function InstallSteps() {
  return (
    <ol className="steps">
      <li>
        Tải tệp <b>muc-extension.zip</b> {BRAND.repo ? <a href={`${BRAND.repo}/releases/latest`} target="_blank" rel="noreferrer">ở trang phát hành</a> : 'ở trang GitHub của dự án'} rồi giải nén.
      </li>
      <li>
        Mở <b>chrome://extensions</b> trong Chrome, Edge hoặc Cốc Cốc, bật “Chế độ dành cho nhà phát triển” ở góc phải.
      </li>
      <li>Bấm “Tải tiện ích đã giải nén” và chọn thư mục vừa giải nén.</li>
      <li>Ghim biểu tượng Mực lên thanh công cụ. Muốn chung kho từ với trang này thì mở Cài đặt trong tiện ích và nối bằng mã.</li>
    </ol>
  );
}
