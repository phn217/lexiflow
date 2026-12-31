import { BRAND } from '@lexiflow/core';
import { version } from '../../../package.json';

export function AboutSection() {
  return (
    <div className="stack">
      <p>
        Bản {version}.{' '}
        {BRAND.repo && (
          <a href={BRAND.repo} target="_blank" rel="noreferrer">
            Mã nguồn mở trên GitHub
          </a>
        )}
      </p>
      <p>
        Nghĩa lấy từ Wiktionary tiếng Việt và được sửa thêm bằng tay. Cấp độ theo CEFR-J và Octanove, độ phổ biến theo FrequencyWords, phiên âm theo CMUdict.
      </p>
      {import.meta.env.PROD && (
        <p>
          <a href="./licenses.txt" target="_blank" rel="noreferrer">
            Xem nguồn và giấy phép
          </a>
        </p>
      )}
    </div>
  );
}
