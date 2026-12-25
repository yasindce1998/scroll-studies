import { expect, test } from '@playwright/test';

const viewports = [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]];

const ready = page => expect(page.locator('.page')).toHaveAttribute('data-phase', 'ready');
const settle = page => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await Promise.all(
    document.getAnimations()
      .filter(animation => animation instanceof CSSTransition)
      .map(animation => animation.finished.catch(() => null)),
  );
});
const total = page => page.locator('.page').getAttribute('data-total-ms').then(Number);

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('#nodes li')).toHaveCount(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

for (const [width, height] of viewports) {
  test(`layout fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await settle(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const selector of ['h1', '.logo', '.dock', '.send', '.pill', '.readout']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('h1').boundingBox();
    const dock = await page.locator('.dock').boundingBox();
    const readout = await page.locator('.readout').boundingBox();
    expect(title.y + title.height, 'title above controls').toBeLessThan(dock.y);
    const overlapsReadout = title.x < readout.x + readout.width && readout.x < title.x + title.width
      && title.y < readout.y + readout.height && readout.y < title.y + title.height;
    expect(overlapsReadout, 'title overlaps readout').toBe(false);
  });
}

test('send request fires a trail that reaches the end and updates the counter', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-requests', '0');
  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-requests', '1');
  await expect(page.locator('.page')).toHaveAttribute('data-inflight', '1');
  await expect.poll(() => page.locator('.page').getAttribute('data-inflight')).toBe('0');
  await expect(page.locator('#sent')).toHaveText('1');
});

test('the stepper injects latency: the total and the culprit update live', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  expect(await total(page)).toBe(124);
  await expect(page.locator('.page')).toHaveAttribute('data-slowest', 'database');
  await page.locator('#nodes').getByRole('button', { name: /Cache/ }).click();
  await page.getByRole('button', { name: /^Add 10 ms to Cache$/ }).click();
  await expect(page.locator('#value')).toHaveText('16 ms');
  expect(await total(page)).toBe(134);
  await page.locator('#slider').fill('200');
  await expect(page.locator('.page')).toHaveAttribute('data-slowest', 'cache');
  await expect(page.locator('.page')).toHaveAttribute('data-bottleneck', 'cache');
  await expect.poll(() => total(page)).toBe(318);
  await expect(page.locator('#callout')).toHaveClass(/on/);
  await expect(page.locator('#culprit')).toContainText('Cache');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect.poll(() => total(page)).toBe(124);
  await expect(page.locator('.page')).toHaveAttribute('data-bottleneck', 'database');
  await expect(page.locator('#callout')).toHaveClass(/on/);
});

test('a slow hop turns the page hot, and a fast one cools it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveClass(/is-hot/);
  await expect(page.locator('#culprit')).toContainText('Database');
  await page.locator('#slider').fill('10');
  await expect(page.locator('.page')).toHaveAttribute('data-bottleneck', 'none');
  await expect(page.locator('.page')).not.toHaveClass(/is-hot/);
  await page.locator('#nodes').getByRole('button', { name: /Queue/ }).click();
  await page.locator('#slider').fill('120');
  await expect(page.locator('.page')).toHaveAttribute('data-slowest', 'queue');
  await expect(page.locator('.page')).toHaveClass(/is-hot/);
  await expect(page.locator('#culprit')).toContainText('Queue');
  await expect(page.locator('#nodes button').nth(5)).toHaveAttribute('data-heat', 'hot');
});

test('keyboard: the node list selects services and the slider keeps the state in step', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const buttons = page.locator('#nodes button');
  await buttons.nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'auth');
  await expect(page.locator('#insp-name')).toHaveText('Auth');
  await page.locator('#slider').focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator('#value')).toHaveText('17 ms');
  expect(await total(page)).toBe(127);
  await buttons.nth(5).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'queue');
  await expect(buttons.nth(5)).toHaveAttribute('aria-pressed', 'true');
});

test('pointer: hovering a node shows what it does, and clicking it selects it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const map = page.locator('#map');
  const index = 2;
  const x = await page.locator('#nodes button').nth(index).getAttribute('data-x');
  const y = await page.locator('#nodes button').nth(index).getAttribute('data-y');
  const box = await map.boundingBox();
  await page.mouse.move(box.x + Number(x), box.y + Number(y));
  await expect(page.locator('#tip')).toHaveClass(/on/);
  await expect(page.locator('#tip-name')).toHaveText('API');
  await expect(page.locator('#tip-desc')).toContainText('business logic');
  await page.mouse.click(box.x + Number(x), box.y + Number(y));
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'api');
  await page.mouse.move(box.x + 700, box.y + 40);
  await expect(page.locator('#tip')).not.toHaveClass(/on/);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the page is ready at once, sends without animating, and the transitions are off', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    expect(await total(page)).toBe(124);
    await page.getByRole('button', { name: 'Send request' }).click();
    await expect(page.locator('.page')).toHaveAttribute('data-completed', '1');
    await expect(page.locator('.page')).toHaveAttribute('data-inflight', '0');
    await page.locator('#slider').fill('200');
    await expect.poll(() => total(page)).toBe(260);
    const transition = await page.locator('.dock').evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
  });
});
