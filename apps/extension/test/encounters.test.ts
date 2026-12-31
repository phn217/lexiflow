import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Encounters } from '../src/content/encounters.ts';

describe('đếm lần gặp lại từ khi đọc', () => {
  const page = { hidden: false, href: 'https://a.example/1' };
  let present: string[];
  let reported: string[][];
  let encounters: Encounters;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('document', { get hidden() { return page.hidden; } });
    vi.stubGlobal('location', { get href() { return page.href; } });
    Object.assign(page, { hidden: false, href: 'https://a.example/1' });
    present = ['en:resilient'];
    reported = [];
    encounters = new Encounters(() => present, (ids) => reported.push(ids));
    encounters.start();
  });
  afterEach(() => {
    encounters.stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('lướt qua thì không tính, ở lại đọc thì tính đúng một lần cho mỗi địa chỉ', () => {
    vi.advanceTimersByTime(10_000);
    expect(reported).toEqual([]);
    vi.advanceTimersByTime(60_000);
    expect(reported).toEqual([['en:resilient']]);
    present = ['en:resilient', 'en:subtle'];
    vi.advanceTimersByTime(30_000);
    expect(reported).toEqual([['en:resilient'], ['en:subtle']]);
  });

  it('thẻ đang bị che thì không tính; sang bài khác thì tính lại từ đầu', () => {
    page.hidden = true;
    vi.advanceTimersByTime(60_000);
    expect(reported).toEqual([]);
    page.hidden = false;
    vi.advanceTimersByTime(20_000);
    expect(reported).toHaveLength(1);
    page.href = 'https://a.example/2';
    vi.advanceTimersByTime(10_000);
    expect(reported).toHaveLength(1);
    vi.advanceTimersByTime(10_000);
    expect(reported).toHaveLength(2);
  });
});
