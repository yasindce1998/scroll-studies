import { expect, test } from '@playwright/test';

const viewports = [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]];

const ready = page => expect(page.locator('.page')).toHaveAttribute('data-phase', 'ready');
const attr = (page, name) => page.locator('.page').getAttribute(name);
const split = async page => Number(await attr(page, 'data-split'));
const settled = page => expect(page.locator('.page')).not.toHaveAttribute('data-flaky-result', 'running');

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  await settled(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  await expect(page.locator('h1')).toHaveText(/Same Action,\s*Two Outcomes/);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

for (const [width, height] of viewports) {
  test(`layout fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await settled(page);
    await expect.poll(() => split(page)).toBe(50);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const selector of ['h1', '.logo', '.tagline', '.controls', '#grip', '.pill', '#flaky .steps', '#fixed .steps']) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y, `${selector} top`).toBeGreaterThanOrEqual(-0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('h1').boundingBox();
    const tagline = await page.locator('.tagline').boundingBox();
    const controls = await page.locator('.controls').boundingBox();
    expect(title.y + title.height).toBeLessThanOrEqual(tagline.y + 2);
    expect(tagline.y + tagline.height).toBeLessThan(controls.y);
    expect(title.y + title.height).toBeLessThan(controls.y);
    const button = await page.locator('#rerun').boundingBox();
    const pill = await page.locator('.pill').boundingBox();
    const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlaps(button, pill)).toBe(false);
    const rows = await page.locator('#flaky .steps li').evaluateAll(items => items.map(item => item.getBoundingClientRect().height));
    expect(Math.min(...rows)).toBeGreaterThan(14);
  });
}

test('the run plays to a result on both sides', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-runs', '1');
  await settled(page);
  await expect(page.locator('.page')).toHaveAttribute('data-flaky-result', 'fail');
  await expect(page.locator('.page')).toHaveAttribute('data-fixed-result', 'pass');
  await expect(page.locator('#flaky .steps li[data-state="fail"]')).toHaveCount(1);
  await expect(page.locator('#flaky .steps li[data-state="skip"]')).toHaveCount(2);
  await expect(page.locator('#fixed .steps li[data-state="pass"]')).toHaveCount(6);
  await expect(page.locator('[data-badge="flaky"]')).toHaveText('Failed');
  await expect(page.locator('[data-badge="fixed"]')).toHaveText('Passed');
  await expect(page.locator('[data-rate="flaky"]')).toHaveText('0%');
  await expect(page.locator('[data-rate="fixed"]')).toHaveText('100%');
});

test('dragging the divider reveals more of either side', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect.poll(() => split(page)).toBe(50);
  const grip = await page.locator('#grip').boundingBox();
  const y = grip.y + grip.height / 2;
  await page.mouse.move(grip.x + grip.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(1150, y, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => split(page)).toBeGreaterThan(75);
  await expect(page.locator('#grip')).toHaveAttribute('aria-valuenow', /^(7[6-9]|8\d)$/);
  const clip = await page.locator('#flaky').evaluate(el => el.style.clipPath);
  expect(clip).toMatch(/inset/);
  await page.mouse.move(1150, y);
  await page.mouse.down();
  await page.mouse.move(300, y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => split(page)).toBeLessThan(25);
});

test('the divider works with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect.poll(() => split(page)).toBe(50);
  await page.locator('#grip').focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => split(page)).toBe(52);
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(() => split(page)).toBe(62);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => split(page)).toBe(60);
  await page.keyboard.press('End');
  await expect.poll(() => split(page)).toBe(100);
  await expect(page.locator('#grip')).toHaveAttribute('aria-valuenow', '100');
  await page.keyboard.press('Home');
  await expect.poll(() => split(page)).toBe(0);
  await expect(page.locator('#grip')).toHaveAttribute('aria-valuetext', /Flaky run 0%, fixed run 100%/);
});

test('Run again re-rolls the flaky side deterministically and updates the pass rate', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await settled(page);
  const results = [];
  for (let run = 2; run <= 4; run++) {
    await page.getByRole('button', { name: 'Run again' }).click();
    await expect(page.locator('.page')).toHaveAttribute('data-runs', String(run));
    await expect(page.locator('#run-n')).toHaveText(String(run).padStart(2, '0'));
    await settled(page);
    results.push(await attr(page, 'data-flaky-result'));
    await expect(page.locator('.page')).toHaveAttribute('data-fixed-result', 'pass');
  }
  expect(results).toEqual(['pass', 'fail', 'pass']);
  await expect(page.locator('[data-rate="flaky"]')).toHaveText('50%');
  await expect(page.locator('[data-rate="fixed"]')).toHaveText('100%');
  await expect(page.locator('#status')).toContainText('Run 4');
});

test('a fresh page replays the same seeded sequence', async ({ page }) => {
  for (let visit = 0; visit < 2; visit++) {
    await page.goto('/');
    await ready(page);
    await settled(page);
    expect(await attr(page, 'data-flaky-result')).toBe('fail');
    await page.getByRole('button', { name: 'Run again' }).click();
    await settled(page);
    expect(await attr(page, 'data-flaky-result')).toBe('pass');
  }
});

test('narrow screens stack the sides and the divider moves vertically', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-orient', 'v');
  await expect.poll(() => split(page)).toBe(50);
  await page.locator('#grip').focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => split(page)).toBe(52);
  const before = (await page.locator('#grip').boundingBox()).y;
  await page.keyboard.press('Shift+ArrowDown');
  await expect.poll(async () => (await page.locator('#grip').boundingBox()).y).toBeGreaterThan(before + 20);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('jumps straight to the finished state with no transitions', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    await expect(page.locator('.page')).toHaveAttribute('data-flaky-result', 'fail');
    await expect(page.locator('.page')).toHaveAttribute('data-fixed-result', 'pass');
    expect(await split(page)).toBe(50);
    await page.locator('#grip').focus();
    await page.keyboard.press('End');
    await expect.poll(() => split(page)).toBe(100);
    await page.getByRole('button', { name: 'Run again' }).click();
    await expect(page.locator('.page')).toHaveAttribute('data-flaky-result', 'pass');
    await expect(page.locator('#flaky .steps li[data-state="pass"]')).toHaveCount(6);
    expect(await page.locator('.logo').evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
    expect(await page.locator('.pill').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  });
});
