/** Mỗi trang của app chỉ là một chỗ máy quay dừng lại trên cùng một vùng biển. */
import { clamp } from './waves.ts';

export type ShotName = 'today' | 'first' | 'review' | 'done' | 'library' | 'reader' | 'desk' | 'net' | 'tutor' | 'deep' | 'recap';

export interface Shot {
  /** Mặt nước cách mép trên màn hình bao nhiêu điểm ảnh. */
  sea: number;
  /** Thuyền đậu ở đâu; null là neo ngay trên con mực đang ôn. */
  boat: number | null;
  /** Cỡ thuyền. */
  scale: number;
  /** Cuộn trang một điểm ảnh thì mặt nước chạy lên bấy nhiêu. */
  follow: number;
  /** Xuống sâu bấy nhiêu thì nước sẫm hẳn. Trang nhiều chữ trên nước thì cho sẫm sớm. */
  deep?: number;
  /** Có đáy cát ở cuối trang. */
  floor?: boolean;
  /** Mặt trời ở giữa trời trống, kéo được. */
  sun?: boolean;
  /** Thả dây câu có que sáng. */
  line?: boolean;
  /** Trang để đọc lâu: bớt khung hình cho máy đỡ nóng, đèn soi theo chuột cũng tắt. */
  calm?: boolean;
}

type Size = { w: number; h: number };
const phone = ({ w }: Size) => w < 760;

export const SHOTS: Record<ShotName, (size: Size) => Shot> = {
  today: (s) => ({ sea: phone(s) ? clamp(s.h * 0.42, 300, 350) : clamp(s.h * 0.485, 330, 470), boat: s.w * (phone(s) ? 0.79 : 0.735), scale: phone(s) ? 0.42 : clamp(s.w / 1440, 0.72, 1.12), follow: 1, floor: true, sun: true, line: true }),
  first: (s) => ({ sea: phone(s) ? 236 : clamp(s.h * 0.44, 300, 400), boat: s.w * (phone(s) ? 0.76 : 0.79), scale: phone(s) ? 0.42 : clamp(s.w / 1500, 0.68, 1), follow: 1, floor: true, sun: true, line: true }),
  review: (s) => ({ sea: phone(s) ? 118 : clamp(s.h * 0.24, 150, 230), boat: null, scale: phone(s) ? 0.44 : 0.62, follow: 1, deep: 440, line: true }),
  done: (s) => ({ sea: s.h * 0.69, boat: s.w * 0.5, scale: phone(s) ? 0.72 : clamp(Math.min(s.w / 1200, s.h / 720), 0.7, 1.3), follow: 1, sun: true }),
  library: (s) => ({ sea: phone(s) ? 96 : 132, boat: s.w * 0.84, scale: phone(s) ? 0.36 : 0.5, follow: 0.42, deep: 420 }),
  reader: (s) => ({ sea: phone(s) ? 132 : 176, boat: s.w * 0.72, scale: phone(s) ? 0.4 : 0.56, follow: 1, floor: true, calm: true }),
  desk: (s) => ({ sea: phone(s) ? 104 : 140, boat: s.w * 0.8, scale: phone(s) ? 0.36 : 0.5, follow: 1, deep: 460, floor: true, calm: true }),
  net: (s) => ({ sea: phone(s) ? 92 : 118, boat: s.w * (phone(s) ? 0.76 : 0.6), scale: phone(s) ? 0.36 : 0.5, follow: 0, deep: 380 }),
  tutor: (s) => ({ sea: phone(s) ? 104 : 148, boat: s.w * 0.86, scale: phone(s) ? 0.36 : 0.5, follow: 1, deep: 440, floor: true, calm: true }),
  deep: (s) => ({ sea: -s.h * 0.35, boat: s.w * 0.7, scale: 0.5, follow: 1, deep: s.h * 1.5 }),
  recap: (s) => ({ sea: phone(s) ? 170 : clamp(s.h * 0.36, 230, 330), boat: s.w * (phone(s) ? 0.76 : 0.8), scale: phone(s) ? 0.42 : 0.8, follow: 1, floor: true, sun: true }),
};
