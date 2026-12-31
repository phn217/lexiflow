import type { Comparison, Explanation, Quiz, SentenceGrade, Simplified, Story } from '@lexiflow/core/ai.ts';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

/** Câu trả lời mẫu, viết như một mô hình thật sẽ viết, cho bài e2e/pages/article.html. */
const explanation: Explanation = {
  meaning_vi: 'bền bỉ, chịu đựng giỏi',
  sentence_vi: 'Trong vòng một năm, lượng nước dùng đã giảm một phần ba, và cộng đồng trở nên bền bỉ hơn nhiều so với bất kỳ ai dự đoán.',
  why_vi: 'Câu kể chuyện cả cộng đồng vượt qua hạn hán, nên “resilient” ở đây nói về sức chịu đựng khó khăn, không phải tính đàn hồi của vật liệu.',
  register: 'trung tính', lemma: 'resilient', pos: 'adj',
  synonyms: [{ term: 'tough', difference_vi: 'thân mật hơn, thiên về sự cứng cỏi' }, { term: 'flexible', difference_vi: 'nói về khả năng thay đổi, không hẳn chịu khó' }],
  collocations: ['a resilient community', 'remain resilient', 'highly resilient'],
  examples: [{ en: 'Children are often more resilient than we think.', vi: 'Trẻ con thường bền bỉ hơn ta tưởng.' }, { en: 'Small shops need to be resilient in hard times.', vi: 'Cửa hàng nhỏ cần trụ vững lúc khó khăn.' }],
  structure: [{ text: 'the community', role_vi: 'chủ ngữ' }, { text: 'had become', role_vi: 'động từ, thì quá khứ hoàn thành' }, { text: 'far more resilient', role_vi: 'bổ ngữ, so sánh hơn' }],
  memory_hook_vi: 'Nghĩ tới lò xo: bị nén xuống rồi lại bật về như cũ.',
  topic: 'society',
};
const comparison: Comparison = {
  summary_vi: 'Cả hai đều là “tinh tế”, nhưng subtle nói về điều khó nhận ra, còn delicate nói về thứ mong manh.',
  a: { when_vi: 'Khi một khác biệt, màu sắc hay gợi ý nhẹ tới mức phải để ý mới thấy.', example: 'There is a subtle difference between the two photos.', example_vi: 'Hai tấm ảnh khác nhau một chút rất khó thấy.' },
  b: { when_vi: 'Khi một thứ dễ vỡ, dễ hỏng, hoặc cần xử lý khéo.', example: 'Be careful, the glass is delicate.', example_vi: 'Cẩn thận, cái ly này mỏng manh lắm.' },
  tip_vi: 'subtle khó thấy, delicate dễ vỡ.',
  check: { sentence: 'She gave him a ____ hint, but he missed it.', answer: 'a' },
};
const quiz: Quiz = {
  questions: [
    { question: 'What is the passage mainly about?', options: ['A town that learned to use less water', 'A new dam near Halden', 'How to grow willows', 'A newspaper in the valley'], answer: 0, why_vi: 'Cả bài kể thị trấn đo từng giọt nước và thay đổi thói quen.', evidence: 'Instead of waiting for a new dam, the town decided to measure every drop.' },
    { question: 'How much had water use fallen within a year?', options: ['By a half', 'By a quarter', 'By a third', 'It had not fallen'], answer: 2, why_vi: 'Bài ghi rõ “fallen by a third”.', evidence: 'Within a year, water use had fallen by a third, and the community had become far more resilient than anyone expected.' },
  ],
};
const grade: SentenceGrade = {
  verdict: 'understandable',
  corrected: 'My grandmother is resilient because she never gives up.',
  feedback_vi: 'Dùng “resilient” đúng nghĩa rồi. Chỗ cần sửa là “never give up”: chủ ngữ “she” nên động từ phải thêm s.',
  better: 'My grandmother is the most resilient person I know.',
};
const story: Story = {
  title: 'The Last Tap on Mill Street',
  paragraphs: [
    'Every night at ten, old Mr. Tran walked down Mill Street and listened. He was looking for a subtle sound: one drop, then another.',
    'The town had almost given up on its pipes. People said the water would run out before spring. Mr. Tran only smiled. “Pipes are like people,” he said. “The resilient ones make the least noise.”',
    'On Friday he finally found it, behind the bakery. But the tap was not broken. Someone had left it open a little, on purpose, and under it sat a small bowl.',
    'A thin orange cat looked up at him, then went back to drinking.',
    'Mr. Tran wrote one line in his notebook: “Mill Street. No leak.” Then he moved the bowl closer to the wall, where the wind could not reach it.',
  ],
  used: ['subtle', 'resilient', 'give up'],
};
const simplified: Simplified = {
  simple: 'For three summers there was very little rain. The river near Halden became small and brown. The farmers lost many of their plants, and many of them wanted to leave the valley.',
  vietnamese: 'Ba mùa hè liền, con sông chảy qua Halden cạn thành một vệt nước nâu mỏng. Nông dân nhìn mùa màng teo lại theo, và nhiều người đã sẵn sàng bỏ hẳn thung lũng.',
};
const ANSWERS: Record<string, unknown> = { meaning_vi: explanation, summary_vi: comparison, questions: quiz, verdict: grade, paragraphs: story, simple: simplified };
const CHAT = ['Good question! ', 'We use “resilient” for people or groups that recover after a hard time. ', 'Khi nói về đồ vật thì hay dùng “durable” hơn. ', 'Have you ever met someone resilient?'];

export interface FakeAi {
  url: string;
  /** Các lời dặn và tin nhắn đã nhận, để soi xem có gửi thừa gì không. */
  received: { messages: { role: string; content: string }[] }[];
  /** Đặt thành true để giả cảnh dịch vụ quá tải. */
  busy: boolean;
  close(): void;
}

/** Dịch vụ AI giả, nói đúng chuẩn OpenAI, để thử trọn đường đi từ nút bấm tới câu trả lời mà không tốn tiền. */
export async function startFakeAi(): Promise<FakeAi> {
  const fake: FakeAi = { url: '', received: [], busy: false, close: () => server.close() };
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    fake.received.push(body);
    if (fake.busy) return void res.writeHead(503).end('overloaded');
    if (body.stream) {
      res.setHeader('content-type', 'text/event-stream');
      for (const content of CHAT) {
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
        await new Promise((r) => setTimeout(r, 40));
      }
      return void res.end('data: [DONE]\n\n');
    }
    const fields = Object.keys(body.response_format.json_schema.schema.properties);
    const answer = ANSWERS[fields.find((f) => f in ANSWERS)!];
    res.setHeader('content-type', 'application/json').end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: JSON.stringify(answer) } }] }));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  fake.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  return fake;
}
