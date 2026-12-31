import { serverInfo } from '@lexiflow/store';
import { useEffect } from 'react';
import { useConnection } from '../../app/data.tsx';
import { useAsync } from '../../ui/useAsync.ts';

export function AiSection() {
  const connection = useConnection();
  const url = connection?.url;
  const { state, run } = useAsync(async () => (await serverInfo(url!)).ai);
  useEffect(() => {
    if (url) void run();
  }, [url, run]);
  return (
    <div className="stack">
      <p>
        {!connection && 'Đang tắt. Nối với một máy chủ có bật AI ở mục Đồng bộ để dùng.'}
        {connection && state.step === 'loading' && 'Đang hỏi máy chủ…'}
        {connection && state.step === 'failed' && <span className="error">{state.message}</span>}
        {connection && state.step === 'done' && (state.value.enabled
          ? `Đang bật, dùng ${state.value.model}. Mỗi tài khoản tối đa ${state.value.dailyLimit} lượt một ngày.`
          : 'Máy chủ này chưa có khoá AI. Người dựng máy chủ thêm khoá vào là dùng được, README có hướng dẫn.')}
      </p>
      <p className="soft">Mỗi nút AI chỉ gửi phần chữ nó cần: từ và câu đang tra, đoạn cần viết dễ hơn, hoặc tối đa 8.000 ký tự khi hỏi về cả bài. Gia sư được biết thêm vài từ bạn đang học. Khoá AI nằm trên máy chủ, không bao giờ xuống trình duyệt.</p>
    </div>
  );
}
