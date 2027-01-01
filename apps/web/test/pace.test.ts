import { describe, expect, it } from 'vitest';
import { Pace } from '../src/sea/pace.ts';

/** Cho chạy `count` khung, mỗi khung mất `cost` mili giây. Trả về số khung đã chạy khi máy đổi ý, không đổi thì 0. */
function run(pace: Pace, cost: number, count: number): number {
  for (let i = 1; i <= count; i++) if (pace.add(cost)) return i;
  return 0;
}

describe('máy có vẽ kịp biển không', () => {
  it('máy vẽ kịp thì không bao giờ bị coi là ì, kể cả khi lâu lâu giật một khung', () => {
    const pace = new Pace();
    expect(run(pace, 16.7, 600)).toBe(0);
    for (let i = 0; i < 200; i++) expect(pace.add(i % 5 ? 16.7 : 90)).toBe(false);
    expect(run(pace, 40, 600)).toBe(0);
    expect(pace.slow).toBe(false);
  });
  it('trang vừa mở hay thẻ vừa quay lại chỉ giật vài khung, chưa phải là ì', () => {
    const pace = new Pace();
    expect(run(pace, 900, 4)).toBe(0);
    expect(run(pace, 16.7, 60)).toBe(0);
    expect(run(pace, 60_000, 1)).toBe(0);
    expect(pace.slow).toBe(false);
  });
  it('giật liền chừng hai giây thì là ì', () => {
    const pace = new Pace();
    expect(run(pace, 80, 100) * 80).toBeCloseTo(2000, -2);
    expect(pace.slow).toBe(true);
  });
  it('cửa sổ bị che thì mỗi giây chỉ được vẽ một khung, máy rảnh tay nên không phải là ì', () => {
    const pace = new Pace();
    for (let i = 0; i < 200; i++) expect(pace.add(i % 2 ? 16.7 : 980, 2)).toBe(false);
    expect(pace.slow).toBe(false);
  });
  it('mỗi khung mất cả giây vì trang bận thật thì vẫn là ì', () => {
    const pace = new Pace();
    for (let i = 0; i < 20; i++) pace.add(980, 900);
    expect(pace.slow).toBe(true);
  });
  it('đang ì thì phải nhanh hẳn một lúc mới tính là khoẻ lại, lưng chừng thì giữ nguyên', () => {
    const pace = new Pace();
    run(pace, 80, 100);
    expect(run(pace, 40, 300)).toBe(0);
    expect(run(pace, 16.7, 10)).toBe(0);
    expect(run(pace, 80, 30)).toBe(0);
    expect(pace.slow).toBe(true);
    expect(run(pace, 16.7, 100)).toBe(20);
    expect(pace.slow).toBe(false);
  });
  it('xoá sổ thì đếm lại từ đầu', () => {
    const pace = new Pace();
    run(pace, 80, 100);
    pace.reset();
    expect(pace.slow).toBe(false);
    expect(run(pace, 80, 20)).toBe(0);
  });
});
