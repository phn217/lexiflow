import { card, expect, Extension, lookUp, marks, pointAt, reviewAll, save, test } from './fixtures.ts';

const DAY = 86_400_000;

test('chọn từ, xem nghĩa, lưu, tìm lại trong kho, ôn, thấy tiến độ, và còn nguyên sau khi đóng trình duyệt', async ({ profile, site }) => {
  let extension = await Extension.launch(profile);
  const page = await extension.visit(`${site}/article.html`);
  await lookUp(page, 'resilient');
  await expect(card(page)).toContainText('kiên cường');
  await expect(card(page)).toContainText('/rɪˈzɪljənt/');
  await expect(card(page).locator('.quote')).toHaveText('Within a year, water use had fallen by a third, and the community had become far more resilient than anyone expected.');
  await card(page).getByRole('button', { name: 'Lưu từ' }).click();
  await expect(card(page)).toContainText('Đã lưu vào kho');
  await page.keyboard.press('Escape');
  await save(page, 'harvest');
  await expect.poll(() => marks(page)).toEqual({ 'muc-new': 2 });

  const app = await extension.app('/kho');
  await expect(app.locator('.word-row')).toHaveCount(2);
  await app.getByPlaceholder('Tìm theo từ, nghĩa hoặc câu').fill('kien cuong');
  await expect(app.locator('.word-row')).toHaveCount(1);
  await app.locator('.word-row a').first().click();
  await expect(app.getByText('How a small town learned to live with drought').first()).toBeVisible();

  await app.goto(`${extension.origin}/index.html#/on`);
  await reviewAll(app);
  await expect(app.getByRole('heading', { name: 'Kéo xong 2 từ' })).toBeVisible();
  await app.goto(`${extension.origin}/index.html#/`);
  await expect(app.locator('main')).toContainText(/Hôm nay đã ôn \d+ lượt/);
  await expect(app.locator('main')).toContainText('hết từ ôn');
  await extension.context.close();

  extension = await Extension.launch(profile);
  const again = await extension.app('/kho');
  await expect(again.locator('.word-row')).toHaveCount(2);
  await again.locator('.word-row a', { hasText: 'resilient' }).click();
  await expect(again.getByRole('complementary', { name: 'Chi tiết từ' })).toContainText('far more resilient than anyone expected');
  await extension.context.close();
});

test('bôi đen thì chỉ hiện nút nhỏ, bấm mới tra; nhận ra cụm động từ bị tách', async ({ article }) => {
  const from = await pointAt(article, 'soak');
  await article.mouse.dblclick(from.x, from.y);
  await expect(card(article).locator('h2')).toHaveText('soak up');
  await article.keyboard.press('Escape');

  await article.evaluate(() => getSelection()!.removeAllRanges());
  const start = await pointAt(article, 'give');
  const end = await pointAt(article, 'up on the');
  await article.mouse.move(start.x - 14, start.y);
  await article.mouse.down();
  await article.mouse.move(end.x - 24, end.y, { steps: 5 });
  await article.mouse.up();
  await expect(card(article)).toHaveCount(0);
  await article.locator('lexiflow-popup .dot').click();
  await expect(card(article).locator('h2')).toHaveText('give up');
  await expect(card(article)).toContainText('từ bỏ');
});

test('từ sắp quên: nét gạch trên trang đổi dạng, rê chuột vào là được hỏi lại và ôn ngay tại chỗ', async ({ extension, article }) => {
  await save(article, 'resilient');
  // Ôn từ này ở "mười ngày trước", để hôm nay nó đã quá hạn.
  const app = await extension.context.newPage();
  await app.clock.setFixedTime(Date.now() - 10 * DAY);
  await app.goto(`${extension.origin}/index.html#/on?tu=${encodeURIComponent('en:resilient')}`);
  await reviewAll(app);
  await app.close();
  await expect.poll(() => marks(article)).toEqual({ 'muc-fading': 1 });
  await expect.poll(() => extension.worker.evaluate(() => chrome.action.getBadgeText({}))).toBe('1');

  await article.bringToFront();
  await article.mouse.click(20, 300);
  const word = await pointAt(article, 'resilient');
  await article.mouse.move(word.x, word.y);
  await expect(card(article)).toContainText('nó đang chìm');
  await expect(card(article)).not.toContainText('kiên cường');
  await card(article).getByRole('button', { name: 'Xem nghĩa' }).click();
  await expect(card(article)).toContainText('kiên cường');
  await card(article).getByRole('button', { name: 'Nhớ đúng' }).click();
  await expect(card(article)).toContainText('Đã kéo từ này lên');
  await article.keyboard.press('Escape');
  await expect.poll(() => marks(article)).toEqual({ 'muc-mastered': 1 });
  await expect.poll(() => extension.worker.evaluate(() => chrome.action.getBadgeText({}))).toBe('');

  // Rê chuột qua rồi rời đi thì khung tự đóng.
  await article.mouse.move(20, 20);
  await article.mouse.move(word.x, word.y);
  await expect(card(article)).toBeVisible();
  await article.mouse.move(20, 300);
  await expect(card(article)).toHaveCount(0);
});

test('nội dung trang thêm vào sau cũng được gạch chân; gõ trong khung không kích hoạt phím tắt của trang', async ({ article }) => {
  await save(article, 'subtle');
  await article.evaluate(() => {
    document.querySelector('article')!.insertAdjacentHTML('beforeend', '<p>A <b>subtle</b> hint, and subtler ones too.</p>');
    document.addEventListener('keydown', (e) => (document.title += e.key));
  });
  await expect.poll(() => marks(article)).toEqual({ 'muc-new': 3 });
  await article.evaluate(() => document.querySelector('article')!.lastElementChild!.remove());
  await expect.poll(() => marks(article)).toEqual({ 'muc-new': 1 });

  await lookUp(article, 'willows');
  const own = card(article).getByLabel('Tự ghi nghĩa');
  await own.click();
  await own.pressSequentially('cây liễu ven sông');
  await own.press('Enter');
  await expect(card(article)).toContainText('Đã lưu vào kho');
  expect(await article.title()).toBe('How a small town learned to live with drought | The Valley Post');
});

test('trang có chính sách bảo mật chặt vẫn tra được và hiện đúng phông', async ({ extension, site }) => {
  const page = await extension.visit(`${site}/strict.html`);
  await save(page, 'fragile');
  await expect.poll(() => marks(page)).toEqual({ 'muc-new': 1 });
  expect(await page.evaluate(() => document.fonts.check('16px "Signika Variable"', 'ỳ') && document.fonts.check('16px "Literata Variable"'))).toBe(true);
});
