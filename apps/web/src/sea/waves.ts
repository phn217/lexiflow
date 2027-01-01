/** [cao, số sóng trên một điểm ảnh, tốc độ, lệch pha]. Shader trong water.glsl.ts dùng đúng ba con sóng này. */
const WAVES: [number, number, number, number][] = [[4.6, 0.0105, 0.8, 0], [2.6, 0.023, -1.15, 1.3], [1.1, 0.052, 1.9, 0]];

/** Mặt nước nhấp nhô bao nhiêu điểm ảnh tại hoành độ x. */
export const waveAt = (x: number, time: number) => WAVES.reduce((sum, [height, k, speed, phase]) => sum + height * Math.sin(x * k + time * speed + phase), 0);

/** Số giả ngẫu nhiên lặp lại được, để cảnh lúc nào cũng dựng ra y như nhau. */
export function randomFrom(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
