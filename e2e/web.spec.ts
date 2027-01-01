import { readFileSync } from 'node:fs';
import { card, expect, pointAt, reviewAll, test } from './fixtures.ts';
import { PATIENCE } from './patience.ts';
import { importList, PHONE, rowsOf } from './web.ts';

test('trên điện thoại: chạm vào một từ ở màn mở đầu, lưu, tìm lại, ôn, thấy tiến độ', async ({ web }) => {
  const page = await web.open('/', PHONE);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bấm vào một từ bạn chưa chắc nghĩa');
  const up = await pointAt(page, 'up on a difficult');
  await page.touchscreen.tap(up.x - 60, up.y);
  await expect(card(page).locator('h2')).toHaveText('give up');
  await card(page).getByRole('button', { name: 'Lưu từ' }).click();
  await expect(card(page)).toContainText('Đã lưu vào kho');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Đã có 1 từ trong kho')).toBeVisible();

  await page.getByRole('link', { name: 'Ôn thử luôn' }).click();
  await reviewAll(page);
  await expect(page.getByRole('heading', { name: 'Kéo xong 1 từ' })).toBeVisible();
  await page.getByRole('link', { name: 'Xong' }).click();
  await expect(page.locator('main')).toContainText(/Hôm nay đã ôn \d+ lượt/);

  await web.go(page, '/kho');
  await expect(rowsOf(page)).toHaveCount(1);
  await rowsOf(page).getByRole('link').click();
  await expect(page.getByRole('complementary', { name: 'Chi tiết từ' })).toContainText('Most people give up on a difficult article');
  // Trang không bao giờ được trượt ngang trên điện thoại.
  for (const path of ['/', '/kho', '/kho/en%3Agive%20up', '/doc', '/ban-do', '/gia-su', '/gia-su/dat-cau', '/gia-su/tro-chuyen', '/cai-dat', '/do-von-tu', '/on']) {
    await web.go(page, path);
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});

test('nhập danh sách, lọc, sửa hàng loạt, sửa một từ, xoá rồi hoàn tác', async ({ web }) => {
  const page = await web.open('/kho');
  await importList(page, web, ['resilient, kiên cường', 'carry out, tiến hành', 'drought, hạn hán', 'scrutinize', 'revenue, doanh thu']);
  await expect(rowsOf(page)).toHaveCount(5);
  await expect(rowsOf(page).filter({ hasText: 'scrutinize' })).not.toContainText('chưa ghi nghĩa');

  await page.getByRole('button', { name: 'Lọc' }).click();
  await page.locator('.filters-more').getByLabel('Từ loại').selectOption('noun');
  await expect(rowsOf(page)).toHaveCount(2);
  await page.getByRole('button', { name: 'Chọn cả' }).click();
  await page.getByRole('button', { name: 'Gắn thẻ' }).click();
  await page.getByLabel('Tên thẻ').fill('môi trường');
  await page.getByRole('button', { name: 'Áp dụng' }).click();
  await page.getByRole('button', { name: 'Bỏ lọc' }).click();
  await page.getByRole('combobox', { name: 'Thẻ', exact: true }).selectOption('môi trường');
  await expect(rowsOf(page)).toHaveCount(2);
  await page.getByRole('button', { name: 'Bỏ lọc' }).click();

  await rowsOf(page).filter({ hasText: 'drought' }).getByRole('link').click();
  const panel = page.getByRole('complementary', { name: 'Chi tiết từ' });
  await panel.getByLabel('Nghĩa').fill('hạn hán kéo dài');
  await panel.getByLabel('Ghi chú').click();
  await expect(panel.getByText('đã lưu')).toBeVisible();
  await page.reload();
  await expect(rowsOf(page).filter({ hasText: 'drought' })).toContainText('hạn hán kéo dài');

  await panel.getByRole('button', { name: 'Xoá từ' }).click();
  await expect(rowsOf(page)).toHaveCount(4);
  await page.locator('.toast').getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(rowsOf(page)).toHaveCount(5);
});

test('địa chỉ đổi rồi mà trình duyệt báo chậm: app có vẽ lại giữa chừng thì hộp nhập từ vẫn mở', async ({ web }) => {
  const page = await web.open('/');
  await page.addInitScript(() => {
    window.addEventListener('hashchange', (e) => {
      if (!e.isTrusted) return;
      e.stopImmediatePropagation();
      setTimeout(() => window.dispatchEvent(new HashChangeEvent('hashchange')), 150);
    });
  });
  await page.reload();
  await expect(page.locator('main h1')).toBeVisible();
  await page.evaluate(() => {
    location.hash = '#/kho?nhap=1';
    // Quay lại thẻ là lúc app tính lại độ nhớ, nên mọi màn đều vẽ lại.
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByLabel('Hoặc dán danh sách')).toBeVisible();
});

test('biển chuyển động: đi hết các trang không lỗi; kéo mặt trời qua chân trời thì trời tối và lần sau mở lại vẫn tối', async ({ web }) => {
  const page = await web.open('/', { reducedMotion: 'no-preference' });
  const broken: string[] = [];
  page.on('pageerror', (e) => broken.push(e.message));
  await importList(page, web, ['resilient, kiên cường', 'drought, hạn hán', 'thrive, phát triển mạnh']);
  for (const path of ['/on', '/kho', '/kho/en%3Adrought', '/doc', '/ban-do', '/gia-su', '/cai-dat', '/do-von-tu', '/thang/2026-12', '/']) {
    await web.go(page, path);
    await expect(page.locator('main .waiting'), path).toHaveCount(0);
    await page.waitForTimeout(250);
    expect(broken, path).toEqual([]);
  }

  const panel = page.locator('html');
  await expect(panel).toHaveAttribute('data-panel', 'light');
  const sun = (await page.locator('.sun').boundingBox())!;
  const [x, y] = [sun.x + sun.width / 2, sun.y + sun.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 260, y + 40, { steps: 8 });
  await page.mouse.up();
  await expect(panel).toHaveAttribute('data-panel', 'dark');
  await page.waitForTimeout(700);
  await page.reload();
  await expect(page.locator('main h1')).toBeVisible();
  await expect(panel).toHaveAttribute('data-panel', 'dark');
  expect(broken).toEqual([]);
});

test('máy vẽ không kịp thì biển tự đứng yên, trang vẫn bấm được', async ({ web }) => {
  const page = await web.open('/', { reducedMotion: 'no-preference' });
  await importList(page, web, ['resilient, kiên cường']);
  // Giả làm máy yếu: khung hình nào trang cũng bận thêm 120 mili giây.
  await page.evaluate(() => {
    const work = () => {
      const end = performance.now() + 120;
      while (performance.now() < end);
      requestAnimationFrame(work);
    };
    requestAnimationFrame(work);
  });
  await expect(page.locator('html')).toHaveAttribute('data-still', { timeout: PATIENCE * 2 });
  await page.getByRole('link', { name: 'Bản đồ' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bản đồ từ');
});

test('sao lưu, xoá sạch máy rồi khôi phục lại đủ cả lịch sử ôn', async ({ web }) => {
  const page = await web.open('/');
  await importList(page, web, ['resilient, kiên cường', 'drought, hạn hán', 'thrive, phát triển mạnh']);
  await web.go(page, '/on');
  await reviewAll(page);
  await web.go(page, '/cai-dat?muc=du-lieu');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Tải bản sao lưu' }).click()]);
  const file = await download.path();
  expect(JSON.parse(readFileSync(file, 'utf8')).tables.words).toHaveLength(3);

  await page.getByRole('button', { name: 'Xoá sạch dữ liệu trên máy này' }).click();
  await page.getByRole('button', { name: 'Xoá sạch', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bấm vào một từ bạn chưa chắc nghĩa');

  await web.go(page, '/kho?nhap=1');
  await page.locator('dialog input[type=file]').setInputFiles({ name: 'sao-luu.json', mimeType: 'application/json', buffer: readFileSync(file) });
  await page.getByRole('button', { name: 'Khôi phục' }).click();
  await expect(rowsOf(page)).toHaveCount(3);
  await expect(rowsOf(page).first()).not.toContainText('chưa ôn');
});

test('gỡ bài: đọc PDF ngay trong trình duyệt, lưu từ nên học trước, làm bài điền từ, mở lại đúng chỗ đang đọc', async ({ web, page: maker, site }) => {
  await maker.goto(`${site}/article.html`);
  const pdf = await maker.pdf({ format: 'A5' });
  const page = await web.open('/doc');
  await page.locator('.paste input[type=file]').setInputFiles({ name: 'halden.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('halden');
  await expect(page.locator('.reader-text')).toContainText('For three summers in a row, the river that runs past Halden shrank to a thin brown line.');

  const panel = page.getByRole('complementary', { name: 'Gỡ bài trước khi đọc' });
  await expect(panel.getByRole('heading')).toContainText(/Bạn biết khoảng \d+% số chữ/);
  await panel.getByRole('button', { name: 'Lưu', exact: true }).first().click();
  await expect(panel.getByRole('link', { name: 'đã lưu' })).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => [...CSS.highlights].some(([name, h]) => name === 'muc-new' && h.size > 0))).toBe(true);

  await page.getByRole('button', { name: 'Làm 5 câu điền từ' }).click();
  await expect(page.locator('.questions > li')).toHaveCount(5);
  for (const question of await page.locator('.questions > li').all()) await question.locator('.question-options button').first().click();
  await expect(page.locator('.quiz')).toContainText(/Đúng \d\/5 câu/);
  await expect(page.locator('.question-why').first()).toContainText('“');

  await page.setViewportSize({ width: 1200, height: 480 });
  await page.evaluate(() => scrollTo(0, 260));
  await page.waitForTimeout(700);
  await page.reload();
  await expect(page.locator('.toast')).toContainText('Mở lại chỗ đang đọc dở');
});

test('đo vốn từ: bấm bừa thì không tính, bấm thật thì đổi mức', async ({ web }) => {
  const page = await web.open('/do-von-tu');
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(page.locator('.placement-words button')).toHaveCount(50);
  for (const word of await page.locator('.placement-words button').all()) await word.click();
  await page.getByRole('button', { name: 'Xem kết quả' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kết quả này chưa dùng được');

  await page.getByRole('button', { name: 'Đo lại' }).click();
  // Từ ngắn và rất thường gặp là từ người mới học cũng biết.
  const common = /^(the|you|that|have|with|this|time|year|people|water|house|school|friend|family|mother|father|morning|night|money|music|book|food|green|happy|small|great|world|child|story|money|week|month|country|problem|question|number|company|system|program|government)$/;
  for (const word of await page.locator('.placement-words button').all()) if (common.test(await word.innerText())) await word.click();
  await page.getByRole('button', { name: 'Xem kết quả' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Bạn biết khoảng [\d.]+ từ gốc/);
});

test('chia sẻ chữ từ ứng dụng khác trên điện thoại: mở thành bài đọc, máy chủ không thấy đoạn chữ đó', async ({ web }) => {
  const page = await web.open('/', PHONE);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const sent: string[] = [];
  page.context().on('request', (request) => request.serviceWorker() && sent.push(request.url()));
  const shared = new URLSearchParams({ title: 'Halden', text: 'The river shrank to a thin brown line, and many farmers were ready to give up.' });
  await page.goto(`${web.url}/?${shared}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Halden');
  await expect(page.locator('.reader-text')).toContainText('many farmers were ready to give up');
  expect(new URL(page.url()).search).toBe('');
  expect(sent.filter((url) => url.includes('river'))).toEqual([]);
});

test('mất mạng: sau khi tải từ điển thì mở lại, tra và lưu vẫn được', async ({ web }) => {
  const page = await web.open('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await web.go(page, '/cai-dat?muc=du-lieu');
  await page.getByRole('button', { name: 'Tải cả từ điển' }).click();
  await expect(page.getByText('Từ điển đã nằm sẵn trên máy')).toBeVisible({ timeout: PATIENCE * 3 });
  await page.context().setOffline(true);
  await web.go(page, '/');
  await page.reload();
  await expect(page.locator('.first-text')).toBeVisible();
  const sink = await pointAt(page, 'sink in');
  await page.mouse.click(sink.x - 12, sink.y);
  await expect(card(page).locator('h2')).toHaveText('sink in');
  await card(page).getByRole('button', { name: 'Lưu từ' }).click();
  await expect(card(page)).toContainText('Đã lưu vào kho');
  for (const path of ['/doc', '/ban-do', '/gia-su', '/cai-dat', '/thang/2026-12']) {
    await web.go(page, path);
    await expect(page.getByRole('heading', { level: 1 }), path).toBeVisible();
  }
});
