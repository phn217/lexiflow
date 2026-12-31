import { CEFR_LEVELS, type CefrLevel } from '@lexiflow/core';
import { Link } from '../../app/router.tsx';
import { usePreferences } from './useSettings.ts';

export function StudySection() {
  const [preferences, change] = usePreferences();
  return (
    <div className="stack">
      <label className="field">
        <span>Số từ mới mỗi ngày: {preferences.dailyNew}</span>
        <input type="range" min={0} max={40} step={1} value={preferences.dailyNew} onChange={(e) => change({ dailyNew: Number(e.target.value) })} />
        <small>{preferences.dailyNew === 0 ? 'Chỉ ôn từ cũ, không học từ mới.' : `Mỗi từ mới kéo theo khoảng 7 lượt ôn trong tháng đầu, tức chừng ${Math.max(1, Math.round((preferences.dailyNew * 7 * 11) / 60))} phút mỗi ngày.`}</small>
      </label>
      <label className="field">
        <span>Trình độ</span>
        <select className="input" value={preferences.level} onChange={(e) => change({ level: e.target.value as CefrLevel })}>
          {CEFR_LEVELS.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <small>AI viết truyện và đặt câu hỏi theo mức này.</small>
      </label>
      <p>
        Vốn từ {preferences.placementAt ? 'đo được' : 'đang đoán'}: khoảng {preferences.vocabularySize.toLocaleString('vi')} từ gốc. <Link to="/do-von-tu">{preferences.placementAt ? 'Đo lại' : 'Đo trong 1 phút'}</Link>
      </p>
    </div>
  );
}
