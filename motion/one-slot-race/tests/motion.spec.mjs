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
const winner = page => page.locator('.page').getAttribute('data-winner');
const stateOf = (page, id) => page.locator(`#browser-${id}`).getAttribute('data-state');

async function setLatency(page, id, value) {
  await page.locator(`#lat-${id}`).fill(String(value));
}

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  await page.locator('#race').click();
  await expect.poll(() => winner(page)).toBe('a');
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
    for (const selector of ['h1', '.logo', '.controls', '.pill', '#browser-a', '#browser-b', '#server']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y, `${selector} top`).toBeGreaterThanOrEqual(-0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('.title').boundingBox();
    const stage = await page.locator('.stage').boundingBox();
    const controls = await page.locator('.controls').boundingBox();
    const pill = await page.locator('.pill').boundingBox();
    expect(title.y + title.height, 'title above stage').toBeLessThanOrEqual(stage.y + 0.5);
    expect(stage.y + stage.height, 'stage above controls').toBeLessThanOrEqual(controls.y + 0.5);
    const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlaps(pill, controls), 'pill vs controls').toBe(false);
    if (await page.locator('.hint').isVisible()) {
      const hint = await page.locator('.hint').boundingBox();
      expect(overlaps(pill, hint), 'pill vs hint').toBe(false);
    }
  });
}

test('booking in one browser wins the slot, and the other browser is not offered it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-winner', 'none');
  await page.locator('[data-book="b"]').click();
  await expect.poll(() => winner(page)).toBe('b');
  await expect.poll(() => stateOf(page, 'b')).toBe('won');
  await expect(page.locator('#browser-a')).toHaveAttribute('data-state', 'idle');
  await expect(page.locator('.page')).toHaveAttribute('data-conflict', 'false');
});

test('race them: the server picks exactly one winner and the loser gets a 409', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.locator('#race').click();
  await expect.poll(() => winner(page)).toBe('a');
  await expect(page.locator('.page')).toHaveAttribute('data-conflict', 'true');
  await expect.poll(() => stateOf(page, 'a')).toBe('won');
  await expect.poll(() => stateOf(page, 'b')).toBe('conflict');
  await expect(page.locator('#browser-b .status')).toContainText('Taken');
});

test('latency decides who wins, and the slider writes data-latency', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await setLatency(page, 'a', 1000);
  await setLatency(page, 'b', 80);
  await expect(page.locator('.page')).toHaveAttribute('data-latency-a', '1000');
  await expect(page.locator('.page')).toHaveAttribute('data-latency-b', '80');
  await expect(page.locator('#out-a')).toHaveText('1000 ms');
  await page.locator('#race').click();
  await expect.poll(() => winner(page)).toBe('b');
  await expect.poll(() => stateOf(page, 'a')).toBe('conflict');
});

test('keyboard can book, and reset clears the race', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.locator('[data-book="a"]').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => winner(page)).toBe('a');
  await page.getByRole('button', { name: 'Reset' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => winner(page)).toBe('none');
  await expect(page.locator('.page')).toHaveAttribute('data-race', 'idle');
  await expect.poll(() => stateOf(page, 'a')).toBe('idle');
});

test('server truth mode waits for the server before showing the slot as taken', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.getByLabel('Server truth').check();
  await expect(page.locator('.page')).toHaveAttribute('data-mode', 'server');
  await setLatency(page, 'a', 1200);
  await page.locator('[data-book="a"]').click();
  await expect.poll(() => stateOf(page, 'a')).toBe('checking');
  await expect(page.locator('#browser-a .status')).toHaveText('Asking the server…');
  await expect.poll(() => winner(page)).toBe('a');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no transitions, no packet animation, and a race settles at once', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    const transition = await page.locator('#browser-a').evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
    await page.locator('#race').click();
    await expect.poll(() => winner(page)).toBe('a');
    await expect(page.locator('#browser-b')).toHaveAttribute('data-state', 'conflict');
    await expect(page.locator('#pk-a')).toHaveAttribute('data-kind', 'none');
  });
});
