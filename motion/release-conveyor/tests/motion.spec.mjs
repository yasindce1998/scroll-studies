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
const result = page => page.locator('.page').getAttribute('data-result');
const stage = page => page.locator('.page').getAttribute('data-stage');
const runs = page => page.locator('.page').getAttribute('data-runs');

async function setSpeed(page, label) {
  await page.getByRole('button', { name: label, exact: true }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-speed', label.replace('×', ''));
}

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.gate')).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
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
    for (const selector of ['h1', '.logo', '.ship', '.gates', '.pill', '#scene']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('.side').boundingBox();
    const dock = await page.locator('.dock').boundingBox();
    expect(title.y + title.height, 'title block above the dock').toBeLessThanOrEqual(dock.y + 0.5);
  });
}

test('Ship it runs the line to shipped and counts the run', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-result', 'idle');
  await setSpeed(page, '4×');
  await page.getByRole('button', { name: 'Ship it' }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-running', 'true');
  await expect.poll(() => result(page), { timeout: 30_000 }).toBe('shipped');
  await expect(page.locator('.page')).toHaveAttribute('data-stage', 'shipped');
  await expect(page.locator('.page')).toHaveAttribute('data-runs', '1');
  await expect(page.locator('.page')).toHaveAttribute('data-running', 'false');
  for (let i = 0; i < 4; i++) await expect(page.locator(`.gate[data-i="${i}"]`)).toHaveAttribute('data-state', 'pass');
  await expect(page.locator('#status')).toContainText('live');
});

test('a gate switched to fail halts the line, rolls back and blocks the build', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await setSpeed(page, '4×');
  const testSwitch = page.getByRole('switch', { name: 'Make Test fail' });
  await testSwitch.click();
  await expect(testSwitch).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.gate[data-i="1"]')).toHaveAttribute('data-state', 'armed');
  await page.getByRole('button', { name: 'Ship it' }).click();
  await expect.poll(() => result(page), { timeout: 30_000 }).toBe('blocked');
  await expect(page.locator('.page')).toHaveAttribute('data-stage', 'rollback');
  await expect(page.locator('.page')).toHaveAttribute('data-blocked', '1');
  await expect(page.locator('.page')).toHaveAttribute('data-alarm', 'off');
  await expect(page.locator('.gate[data-i="1"]')).toHaveAttribute('data-state', 'fail');
  await expect(page.locator('.gate[data-i="2"]')).toHaveAttribute('data-state', 'idle');
  await expect(page.locator('.gate[data-i="3"]')).toHaveAttribute('data-state', 'idle');
  await expect(page.locator('.page')).toHaveAttribute('data-runs', '1');
  await expect(page.locator('#status')).toContainText('nothing reached production');
  await expect(page.locator('#stampText')).toHaveText('Blocked at Test');
});

test('the keyboard flips gates with keys 1 to 4 and ship with Enter', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await setSpeed(page, '4×');
  await page.keyboard.press('3');
  await expect(page.getByRole('switch', { name: 'Make Security scan fail' })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('3');
  await expect(page.getByRole('switch', { name: 'Make Security scan fail' })).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('switch', { name: 'Make Deploy fail' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('switch', { name: 'Make Deploy fail' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Ship it' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => result(page), { timeout: 30_000 }).toBe('blocked');
  expect(await page.locator('.page').getAttribute('data-blocked')).toBe('3');
  await expect(page.locator('.page')).toHaveAttribute('data-runs', '1');
});

test('replay speed sets the pace and reports it with aria-pressed', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const pressed = label => page.getByRole('button', { name: label, exact: true });
  await expect(pressed('1×')).toHaveAttribute('aria-pressed', 'true');
  await setSpeed(page, '0.5×');
  await expect(pressed('0.5×')).toHaveAttribute('aria-pressed', 'true');
  await expect(pressed('1×')).toHaveAttribute('aria-pressed', 'false');
  await setSpeed(page, '4×');
  await expect(pressed('4×')).toHaveAttribute('aria-pressed', 'true');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the page is ready at once, runs jump with no transitions, and the line still works', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    const transition = await page.locator('.gate').first().evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
    await page.getByRole('switch', { name: 'Make Test fail' }).click();
    await page.getByRole('button', { name: 'Ship it' }).click();
    await expect.poll(() => result(page), { timeout: 15_000 }).toBe('blocked');
    await expect(page.locator('.page')).toHaveAttribute('data-runs', '1');
    const alarm = await page.locator('.alarm').evaluate(el => getComputedStyle(el).animationName);
    expect(alarm).toBe('none');
  });
});
