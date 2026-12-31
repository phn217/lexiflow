import { describe, expect, it } from 'vitest';
import { pickVoice } from '../src/speech.ts';

const voice = (name: string, lang: string, localService: boolean) => ({ name, lang, localService });
const DAVID = voice('Microsoft David', 'en-US', true);
const GOOGLE_US = voice('Google US English', 'en-US', false);
const GOOGLE_UK = voice('Google UK English Female', 'en-GB', false);
const AN = voice('Microsoft An', 'vi-VN', true);

describe('chọn giọng đọc', () => {
  it('ưu tiên giọng có sẵn trong máy, để chữ không phải gửi đi đâu', () => {
    expect(pickVoice([GOOGLE_US, AN, DAVID], 'en-US')).toBe(DAVID);
  });
  it('giữ đúng giọng Anh hay Mỹ người học đã chọn, dù phải dùng giọng trực tuyến', () => {
    expect(pickVoice([DAVID, GOOGLE_US, GOOGLE_UK], 'en-GB')).toBe(GOOGLE_UK);
  });
  it('không có đúng giọng thì vẫn đọc bằng một giọng tiếng Anh, không bao giờ bằng giọng Việt', () => {
    expect(pickVoice([AN, GOOGLE_US, DAVID], 'en-GB')).toBe(DAVID);
    expect(pickVoice([AN], 'en-US')).toBeUndefined();
  });
  it('hiểu mã ngôn ngữ viết bằng gạch dưới trên Android', () => {
    const android = voice('en-gb-x-rjs', 'en_GB', true);
    expect(pickVoice([DAVID, android], 'en-GB')).toBe(android);
  });
});
