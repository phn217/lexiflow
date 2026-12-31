/**
 * Thử mọi việc AI với khoá trong .dev.vars và in câu trả lời ra để đọc, trước khi triển khai hoặc khi đổi mô hình:
 *   npm run ai:try
 * Mỗi lần chạy tốn khoảng tám lượt gọi AI thật.
 */
import { existsSync } from 'node:fs';
import { ask } from '../src/ai/ask.ts';
import { providerOf } from '../src/ai/provider.ts';
import { tasks, tutorPrompt } from '../src/ai/tasks.ts';
import type { Env } from '../src/env.ts';

const PASSAGE = `For three summers in a row, the river that runs past Halden shrank to a thin brown line. Farmers watched their harvest shrink with it, and many of them were ready to give up on the valley altogether.

What happened next surprised even the engineers. Instead of waiting for a new dam, the town decided to measure every drop. Within a year, water use had fallen by a third, and the community had become far more resilient than anyone expected.

None of this means the problem is over. The council admits that another dry decade would put the whole system under pressure. Yet few people in Halden talk about leaving, and that, perhaps, is the most subtle change of all.`;
const WORDS = [
  { term: 'resilient', meaning: 'kiên cường' },
  { term: 'give up', meaning: 'từ bỏ' },
  { term: 'subtle', meaning: 'tinh tế, khó nhận ra' },
  { term: 'harvest', meaning: 'vụ thu hoạch' },
  { term: 'reluctant', meaning: 'miễn cưỡng' },
];

const settings = new URL('../.dev.vars', import.meta.url);
if (existsSync(settings)) process.loadEnvFile(settings);
const provider = providerOf(process.env as unknown as Env);
if (!provider) {
  console.error('Chưa có khoá AI nào. Chép apps/server/.dev.vars.example thành apps/server/.dev.vars rồi điền cách 1 hoặc cách 2.\nCách 3 (AI của Cloudflare) chỉ chạy được trên máy chủ đã triển khai.');
  process.exit(1);
}
console.log(`Dùng ${provider.name}, mô hình ${provider.model}`);

const signal = AbortSignal.timeout(180_000);
const jobs: [string, () => Promise<unknown>][] = [
  ['Giải thích một từ trong câu', () => ask(provider, tasks.explain, { term: 'resilient', sentence: 'Within a year, water use had fallen by a third, and the community had become far more resilient than anyone expected.' }, signal)],
  ['Nhận ra cả cụm khi chỉ bấm một chữ', () => ask(provider, tasks.explain, { term: 'up', sentence: 'Most people give up on a difficult article long before they run out of interest.' }, signal)],
  ['So sánh hai từ dễ nhầm', () => ask(provider, tasks.compare, { a: 'adapt', b: 'adopt' }, signal)],
  ['Viết dễ hơn một đoạn', () => ask(provider, tasks.simplify, { passage: PASSAGE.split('\n\n')[0]!, level: 'A2' }, signal)],
  ['Soạn câu hỏi về bài', () => ask(provider, tasks.quiz, { title: 'How a small town learned to live with drought', passage: PASSAGE, level: 'B1' }, signal)],
  ['Chấm một câu người học viết', () => ask(provider, tasks.grade, { term: 'resilient', meaning: 'kiên cường', sentence: 'My grandmother is resilient because she never give up.' }, signal)],
  ['Viết truyện từ các từ sắp quên', () => ask(provider, tasks.story, { words: WORDS, level: 'B1', theme: 'một đêm ở thư viện' }, signal)],
  [
    'Trò chuyện với gia sư',
    async () => {
      let said = '';
      for await (const text of provider.chat({ system: tutorPrompt({ level: 'B1', words: WORDS }), messages: [{ role: 'user', content: 'Yesterday I give up my homework. Khi nào thì dùng resilient?' }] }, signal)) said += text;
      return said || Promise.reject(new Error('AI không trả lời gì.'));
    },
  ],
];

let failed = 0;
for (const [name, run] of jobs) {
  const start = Date.now();
  const result = await run().then((value) => ({ value }), (error: Error) => ({ error }));
  const seconds = ((Date.now() - start) / 1000).toFixed(1).replace('.', ',');
  if ('error' in result) failed++;
  console.log(`\n${'error' in result ? 'HỎNG' : 'ĐƯỢC'}  ${name} (${seconds} giây)`);
  console.log('error' in result ? result.error.message : typeof result.value === 'string' ? result.value : JSON.stringify(result.value, null, 2));
}
console.log(`\n${jobs.length - failed}/${jobs.length} việc trả lời đúng khuôn. Đọc lại nội dung ở trên xem tiếng Việt có tự nhiên không.`);
process.exit(failed ? 1 : 0);
