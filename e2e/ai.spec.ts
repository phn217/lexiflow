import { card, expect, lookUp, save, test } from './fixtures.ts';
import { importList, turnOnSync } from './web.ts';

const FEEDBACK = 'động từ phải thêm s';

test('AI trong khung tra: giải thích đúng câu đang đọc, và chỉ gửi đi từ cùng câu đó', async ({ extension, article, web, cloud }) => {
  const app = await extension.app('/cai-dat?muc=dong-bo');
  await app.getByLabel('Địa chỉ máy chủ').fill(web.url);
  await app.getByRole('button', { name: 'Bật đồng bộ' }).click();
  await expect(app.locator('.recovery-key')).toBeVisible();

  await article.bringToFront();
  await lookUp(article, 'resilient');
  const before = cloud.ai.received.length;
  await card(article).getByRole('button', { name: 'Hỏi AI về câu này' }).click();
  await expect(card(article)).toContainText('không phải tính đàn hồi của vật liệu');
  await expect(card(article)).toContainText('Giải thích: AI');
  await expect(card(article)).toContainText('từ điển offline');
  const sent = JSON.stringify(cloud.ai.received.slice(before));
  expect(sent).toContain('far more resilient than anyone expected');
  expect(sent).not.toContain('Farmers watched their harvest');
  expect(sent).not.toContain('localhost');

  cloud.ai.busy = true;
  await article.keyboard.press('Escape');
  await save(article, 'willows');
  await lookUp(article, 'willows');
  await card(article).getByRole('button', { name: 'Hỏi AI về câu này' }).click();
  await expect(card(article).getByRole('alert')).toBeVisible();
  await expect(card(article)).toContainText('liễu');
  cloud.ai.busy = false;
});

test('AI trong bài đọc: viết dễ hơn một đoạn, hỏi về bài kèm câu làm chứng', async ({ web, site, page: maker }) => {
  await maker.goto(`${site}/article.html`);
  const text = await maker.locator('article p').allInnerTexts();
  const page = await web.open('/');
  await turnOnSync(page, web);
  await web.go(page, '/doc');
  await page.getByLabel('Bài tiếng Anh').fill(text.join('\n\n'));
  await page.getByRole('button', { name: 'Mở bài này' }).click();
  await page.locator('.paragraph').first().hover();
  await page.getByRole('button', { name: 'Viết dễ hơn' }).first().click();
  await expect(page.locator('.help').first()).toContainText('For three summers there was very little rain.');
  await expect(page.locator('.help').first()).toContainText('AI viết lại và dịch');

  await page.getByRole('button', { name: 'Nhờ AI hỏi về bài này' }).click();
  await expect(page.locator('.questions > li')).toHaveCount(2);
  await page.getByRole('button', { name: 'A town that learned to use less water' }).click();
  await expect(page.locator('.question-why').first()).toContainText('Đúng.');
  await expect(page.locator('.question-why').first()).toContainText('the town decided to measure every drop');
  await page.getByRole('button', { name: 'By a half' }).click();
  await expect(page.locator('.quiz')).toContainText('Đúng 1/2 câu');
});

test('gia sư: truyện từ từ sắp quên, chấm câu, trò chuyện, so sánh hai từ', async ({ web, cloud }) => {
  const page = await web.open('/');
  await importList(page, web, ['resilient, kiên cường', 'subtle, tinh tế', 'give up, từ bỏ', 'adapt, thích nghi', 'adopt, áp dụng']);
  await turnOnSync(page, web);

  await web.go(page, '/gia-su');
  await page.getByLabel('Chuyện về gì').fill('Một đêm ở thư viện');
  await page.getByRole('button', { name: 'Viết truyện' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Last Tap on Mill Street');
  await expect.poll(() => page.evaluate(() => CSS.highlights.get('muc-new')?.size ?? 0)).toBeGreaterThanOrEqual(3);

  await web.go(page, '/gia-su/dat-cau');
  const word = await page.locator('.practice-word').innerText();
  const field = page.getByLabel(/Viết một câu có từ này/);
  await field.fill('My grandmother never stops working.');
  await page.getByRole('button', { name: 'Nhờ AI chấm' }).click();
  await expect(page.getByRole('alert')).toContainText(`Câu chưa có từ “${word.trim()}”`);
  await field.fill(`My grandmother is ${word.trim()} because she never stop.`);
  await page.getByRole('button', { name: 'Nhờ AI chấm' }).click();
  await expect(page.locator('.practice-result')).toContainText(FEEDBACK);
  await page.getByRole('button', { name: 'Giữ câu này trong kho' }).click();
  await expect(page.getByRole('button', { name: 'Đã giữ câu này' })).toBeDisabled();

  await web.go(page, '/gia-su/tro-chuyen');
  await page.getByLabel('Nhắn cho gia sư').fill('Khi nào dùng resilient?');
  await page.keyboard.press('Enter');
  await expect(page.locator('.bubble-assistant')).toContainText('Have you ever met someone resilient?');
  await expect(page.getByRole('button', { name: 'Gửi' })).toBeVisible();
  await page.reload();
  await expect(page.locator('.bubble')).toHaveCount(2);
  expect(JSON.stringify(cloud.ai.received.at(-1))).toContain('kiên cường');

  await web.go(page, '/ban-do');
  await page.getByLabel('Tìm từ trên bản đồ').fill('adapt');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'So sánh' }).click();
  await page.getByRole('button', { name: 'Hỏi AI khác nhau chỗ nào' }).click();
  await expect(page.locator('.compare-ai')).toContainText('AI viết phần so sánh này');
  await page.locator('.compare-check').getByRole('button', { name: 'adapt' }).click();
  await expect(page.locator('.compare-check').getByRole('status')).toHaveText('Đúng rồi.');
});

test('chưa nối AI thì mọi nút AI nhường chỗ cho cách làm không cần AI', async ({ web }) => {
  const page = await web.open('/');
  await importList(page, web, ['resilient, kiên cường', 'subtle, tinh tế', 'give up, từ bỏ']);
  await web.go(page, '/gia-su');
  await expect(page.getByText('Chưa nối AI nên chưa viết được truyện mới')).toBeVisible();
  await web.go(page, '/gia-su/dat-cau');
  const word = (await page.locator('.practice-word').innerText()).trim();
  await page.getByLabel(/Viết một câu có từ này/).fill(`I think this is ${word} for me today.`);
  await page.getByRole('button', { name: 'So với câu gốc' }).click();
  await page.getByRole('button', { name: 'Dùng đúng' }).click();
  await expect(page.locator('.toast')).toContainText('Đã ghi vào lịch ôn');
  await web.go(page, '/gia-su/tro-chuyen');
  await expect(page.getByRole('link', { name: 'Nối AI' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Nhờ AI');
});
