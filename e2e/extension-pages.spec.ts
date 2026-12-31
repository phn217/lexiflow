import { card, expect, lookUp, marks, pointAt, save, test } from './fixtures.ts';

interface Dispatch {
  dispatch(...args: unknown[]): void;
}

test('khung công cụ: từ của bạn trên trang, đọc trang trong Mực, tắt rồi bật lại ở một trang', async ({ extension, article }) => {
  await save(article, 'resilient');
  await save(article, 'subtle');
  let bar = await extension.toolbar(article);
  await expect(bar.locator('.found button')).toHaveText(['resilient', 'subtle']);

  await bar.getByRole('searchbox').fill('drown out');
  await bar.keyboard.press('Enter');
  await expect(card(bar)).toContainText('át đi');
  await bar.keyboard.press('Escape');
  await expect(bar.locator('.found')).toBeVisible();

  await bar.getByRole('button', { name: 'Đọc trang này trong Mực' }).click();
  const reader = await extension.openedApp('#/doc/');
  await expect(reader.getByRole('heading', { level: 1 })).toHaveText('How a small town learned to live with drought');
  const text = reader.locator('.reader-text');
  await expect(text).toContainText('The first step was almost embarrassingly simple.');
  await expect(text).toContainText('Small habits, large effects');
  for (const noise of ['Subscribe', 'Copyright', 'Ten gardens', 'More stories', '[1]']) await expect(text).not.toContainText(noise);
  await expect(reader.getByRole('heading', { name: /Bạn biết khoảng \d+% số chữ/ })).toBeVisible();

  bar = await extension.toolbar(article);
  await bar.getByRole('button', { name: 'Tắt ở đây' }).click();
  await expect.poll(() => marks(article)).toEqual({});
  await article.bringToFront();
  const word = await pointAt(article, 'harvest');
  await article.mouse.dblclick(word.x, word.y);
  await article.waitForTimeout(500);
  await expect(card(article)).toHaveCount(0);

  bar = await extension.toolbar(article);
  await bar.getByRole('button', { name: 'Bật lại' }).click();
  await expect.poll(() => marks(article)).toEqual({ 'muc-new': 2 });
});

test('chưa cấp quyền cho mọi trang thì khung công cụ vẫn chạy ở trang này và mời cấp quyền', async ({ extension, article }) => {
  await save(article, 'resilient');
  const bar = await extension.toolbar(article, { everywhere: false });
  await expect(bar.locator('.found button')).toHaveText(['resilient']);
  await expect(bar.getByRole('button', { name: 'Luôn bật trên mọi trang' })).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Tắt ở đây' })).toHaveCount(0);
});

test('phím tắt và menu chuột phải tra được chữ đang bôi đen, kể cả khi trang không cho chạy', async ({ extension, article }) => {
  await lookUp(article, 'willows');
  await article.keyboard.press('Escape');
  await expect(card(article)).toHaveCount(0);
  await extension.worker.evaluate(async (url) => {
    const [tab] = await chrome.tabs.query({ url });
    (chrome.commands.onCommand as unknown as Dispatch).dispatch('lookup', tab);
  }, article.url());
  await expect(card(article).locator('h2')).toHaveText('willow');

  await extension.worker.evaluate(() => (chrome.contextMenus.onClicked as unknown as Dispatch).dispatch({ menuItemId: 'lookup', selectionText: 'ambiguous', frameId: 0 }, undefined));
  const small = await extension.openedApp('toolbar.html?tra=ambiguous');
  await expect(card(small)).toContainText('mơ hồ');
});

test('cài đặt trong tiện ích có tác dụng ngay trên trang đang mở; xoá sạch rồi vẫn lưu lại được', async ({ extension, article }) => {
  await save(article, 'resilient');
  const app = await extension.app('/cai-dat');
  await app.getByLabel('Gạch chân từ đã lưu khi gặp lại').uncheck();
  await expect.poll(() => marks(article)).toEqual({});
  await app.getByLabel('Gạch chân từ đã lưu khi gặp lại').check();
  await expect.poll(() => marks(article)).toEqual({ 'muc-new': 1 });

  await app.getByLabel('Khi bôi đen chữ').selectOption('instant');
  await article.bringToFront();
  // Không có dấu hiệu nào trên trang cho biết cài đặt đã tới nơi, nên chờ lâu hơn độ trễ 300 ms của nó.
  await article.waitForTimeout(700);
  await article.mouse.click(20, 300);
  const word = await pointAt(article, 'engineers');
  await article.mouse.move(word.x - 30, word.y);
  await article.mouse.down();
  await article.mouse.move(word.x + 30, word.y, { steps: 4 });
  await article.mouse.up();
  await expect(card(article).locator('h2')).toHaveText('engineer');
  await article.keyboard.press('Escape');

  await app.getByRole('button', { name: 'Xoá sạch dữ liệu trên máy này' }).click();
  await app.getByRole('button', { name: 'Xoá sạch', exact: true }).click();
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('Bấm vào một từ bạn chưa chắc nghĩa');
  await expect.poll(() => marks(article)).toEqual({});
  await article.bringToFront();
  await save(article, 'harvest');
  await expect.poll(() => marks(article)).toEqual({ 'muc-new': 1 });
});

test('trong hộp thoại của trang vẫn tra và lưu được; tắt bôi đen thì chỉ còn bấm đúp; gặp lại từ thì được đếm', async ({ extension, article }) => {
  await article.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<dialog><p>The reluctant council signed the plan.</p></dialog>');
    document.querySelector('dialog')!.showModal();
  });
  await save(article, 'reluctant');
  await expect.poll(() => marks(article)).toEqual({ 'muc-new': 1 });
  await article.evaluate(() => document.querySelector('dialog')!.close());

  const app = await extension.app('/cai-dat');
  await app.getByLabel('Khi bôi đen chữ').selectOption('off');
  await article.bringToFront();
  await article.waitForTimeout(700);
  const word = await pointAt(article, 'engineers');
  await article.mouse.move(word.x - 30, word.y);
  await article.mouse.down();
  await article.mouse.move(word.x + 30, word.y, { steps: 4 });
  await article.mouse.up();
  await article.waitForTimeout(400);
  await expect(article.locator('lexiflow-popup')).toHaveCount(0);
  await lookUp(article, 'engineers');

  await app.evaluate(() => chrome.runtime.sendMessage({ type: 'encounters', ids: ['en:reluctant'] }));
  await app.goto(`${extension.origin}/index.html#/kho/en%3Areluctant`);
  await expect(app.getByText('Gặp lại thêm 1 lần khi đọc trên web.')).toBeVisible();
});

test('thẻ mở từ trước khi Mực được phép chạy: quay lại thẻ là tra được ngay', async ({ extension, site }) => {
  await extension.worker.evaluate(() => chrome.scripting.unregisterContentScripts());
  const old = await extension.context.newPage();
  await old.goto(`${site}/strict.html`);
  await extension.app('/');
  await old.bringToFront();
  await expect.poll(async () => {
    const { x, y } = await pointAt(old, 'fragile');
    await old.mouse.dblclick(x, y);
    return card(old).count();
  }).toBe(1);
  await expect(card(old).locator('h2')).toHaveText('fragile');
});

test('trang mở sẵn: từ phai dần theo thời gian thì nét gạch tự đổi, không cần tải lại', async ({ extension, article }) => {
  await save(article, 'resilient');
  await expect.poll(() => marks(article)).toEqual({ 'muc-new': 1 });
  await extension.worker.evaluate(async () => {
    const DAY = 86_400_000;
    const now = Date.now();
    const db = await new Promise<IDBDatabase>((done) => {
      const opening = indexedDB.open('lexiflow');
      opening.onsuccess = () => done(opening.result);
    });
    const card = { id: 'en:resilient', state: 2, stability: 5, difficulty: 5, reps: 2, lapses: 0, learningSteps: 0, scheduledDays: 5, lastReview: now - 6 * DAY, due: now - DAY };
    await new Promise<void>((done) => {
      const writing = db.transaction('cards', 'readwrite');
      writing.objectStore('cards').put(card);
      writing.oncomplete = () => done();
    });
    db.close();
  });
  await extension.worker.evaluate(() => (chrome.alarms.onAlarm as unknown as Dispatch).dispatch({ name: 'tick' }));
  await expect.poll(() => marks(article)).toEqual({ 'muc-fading': 1 });
  expect(await extension.worker.evaluate(() => chrome.action.getBadgeText({}))).toBe('1');
});
