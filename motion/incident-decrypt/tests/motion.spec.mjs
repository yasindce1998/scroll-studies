import { expect, test } from '@playwright/test';

const viewports = [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]];

const ready = page => expect(page.locator('.page')).toHaveAttribute('data-phase', 'ready');
const decrypted = async page => Number(await page.locator('.page').getAttribute('data-decrypted'));
const eventIndex = async page => Number(await page.locator('.page').getAttribute('data-event-index'));
const marker = (page, index) => page.locator('.mk').nth(index).locator('.dot');

async function center(locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.mk')).toHaveCount(8);
  await expect(page.locator('.readout')).toHaveAttribute('data-state', 'clear');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

for (const [width, height] of viewports) {
  test(`layout fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await expect(page.locator('.readout')).toHaveAttribute('data-state', 'clear');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const selector of ['h1', '.logo', '.pill']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
    }
    const rects = {};
    for (const selector of ['h1', '.readout', '.track']) rects[selector] = await page.locator(selector).boundingBox();
    const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlaps(rects.h1, rects['.readout']), 'title vs readout').toBe(false);
    expect(overlaps(rects.h1, rects['.track']), 'title vs track').toBe(false);
    expect(overlaps(rects['.readout'], rects['.track']), 'readout vs track').toBe(false);
  });
}

test('scrub with the keyboard decrypts every event passed, and Home and End jump', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect.poll(() => decrypted(page)).toBe(1);
  await page.locator('#rail').focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await expect.poll(() => eventIndex(page)).toBe(5);
  await expect.poll(() => decrypted(page)).toBe(6);
  await expect(page.locator('#rail')).toHaveAttribute('aria-valuenow', '6');
  await page.keyboard.press('End');
  await expect.poll(() => eventIndex(page)).toBe(7);
  await expect.poll(() => decrypted(page)).toBe(8);
  await page.keyboard.press('Home');
  await expect.poll(() => eventIndex(page)).toBe(0);
  await expect(page.locator('#rail')).toHaveAttribute('aria-valuetext', /Event 1 of 8/);
});

test('clicking a marker or dragging the track scrubs to that event', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await marker(page, 2).click();
  await expect.poll(() => eventIndex(page)).toBe(2);
  await expect.poll(() => decrypted(page)).toBe(3);
  const from = await center(marker(page, 2));
  const to = await center(marker(page, 5));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, from.y, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => eventIndex(page)).toBe(5);
  await expect.poll(() => decrypted(page)).toBe(6);
});

test('the severity filter narrows the timeline and moves focus into it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: /^Crit/ }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-filter', 'crit');
  await expect(page.getByRole('button', { name: /^Crit/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.mk[data-hidden="true"]')).toHaveCount(6);
  await expect.poll(() => eventIndex(page)).toBe(5);
  await page.getByRole('button', { name: /^All/ }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-filter', 'all');
  await expect(page.locator('.mk[data-hidden="true"]')).toHaveCount(0);
});

test('verify hash animates a checksum for the focused event and re-encrypt resets', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.readout')).toHaveAttribute('data-state', 'clear');
  await page.locator('#verify').click();
  await expect(page.locator('.page')).toHaveAttribute('data-verify', 'ok');
  await expect(page.locator('#verdict')).toContainText('Verified');
  await page.locator('#relock').click();
  await expect.poll(() => decrypted(page)).toBe(1);
  await expect(page.locator('.page')).toHaveAttribute('data-verify', 'idle');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the timeline opens decrypted with no drift, transitions or sweep', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    await expect(page.locator('.readout')).toHaveAttribute('data-state', 'clear');
    await expect.poll(() => decrypted(page)).toBe(1);
    expect(await page.locator('.logo').evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
    expect(await page.locator('.sweep').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
    await page.locator('#rail').focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => eventIndex(page)).toBe(1);
    await expect.poll(() => decrypted(page)).toBe(2);
    await page.locator('#verify').click();
    await expect(page.locator('.page')).toHaveAttribute('data-verify', 'ok');
  });
});
