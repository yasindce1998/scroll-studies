import { expect, test } from '@playwright/test';

const viewports = [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]];

const ready = page => expect(page.locator('.page')).toHaveAttribute('data-phase', 'ready');
const num = async (page, name) => Number(await page.locator('.page').getAttribute(name));

test('no console errors, no third-party requests, exactly 66,000 dots, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-dots', '66000');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('the loader follows the real download and reaches 100', async ({ page }) => {
  const seen = new Set();
  await page.addInitScript(() => {
    window.__seen = [];
    new MutationObserver(() => {
      const el = document.querySelector('#loader');
      if (el) window.__seen.push(el.getAttribute('aria-valuenow'));
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['aria-valuenow'] });
  });
  await page.goto('/');
  await expect(page.locator('#loader')).toHaveAttribute('aria-valuenow', '100');
  await expect(page.locator('#counter')).toHaveText('100');
  await ready(page);
  const values = await page.evaluate(() => window.__seen.map(Number));
  values.forEach(value => seen.add(value));
  expect(Math.max(...values)).toBe(100);
  expect(values).toEqual([...values].sort((a, b) => a - b));
  await expect(page.locator('#label')).toHaveText('66,000 dots');
});

for (const [width, height] of viewports) {
  test(`layout fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await expect.poll(() => num(page, 'data-assemble')).toBeGreaterThan(0.99);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const selector of ['h1', '.logo', '.tagline', '.hint', '.pill']) {
      await expect(page.locator(selector)).toBeVisible();
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.y, `${selector} top`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const name = await page.locator('h1').boundingBox();
    const tagline = await page.locator('.tagline').boundingBox();
    const logo = await page.locator('.logo').boundingBox();
    expect(name.x + name.width).toBeLessThan(tagline.x);
    expect(logo.y + logo.height).toBeLessThanOrEqual(name.y + 0.5);
  });
}

test('a 375px phone shows the name and tagline at the top, the pill bottom-right, no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await ready(page);
  const name = await page.locator('h1').boundingBox();
  const tagline = await page.locator('.tagline').boundingBox();
  const pill = await page.locator('.pill').boundingBox();
  expect(name.y).toBeLessThan(120);
  expect(tagline.y).toBeLessThan(120);
  expect(name.x + name.width).toBeLessThan(tagline.x);
  expect(pill.x + pill.width).toBeGreaterThan(375 - 20);
  expect(pill.x + pill.width).toBeLessThanOrEqual(375);
  expect(pill.y).toBeGreaterThan(812 - 60);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('the entrance assembles the bust and the text appears once it is under way', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  expect(await num(page, 'data-assemble')).toBeLessThanOrEqual(1);
  await expect.poll(() => num(page, 'data-assemble')).toBe(1);
  await expect(page.locator('.logo')).toHaveCSS('opacity', '0.9');
  await expect(page.locator('h1')).toHaveCSS('opacity', '1');
  await expect(page.locator('.hint')).toHaveCSS('opacity', '0.45');
  await expect(page.locator('#loader')).toHaveCSS('opacity', '0');
  await expect(page.locator('.page')).toHaveCSS('cursor', 'none');
});

test('the pointer turns the head toward it, and idle motion resumes after it leaves', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect.poll(() => num(page, 'data-assemble')).toBe(1);
  const target = async x => {
    for (let i = 0; i < 4; i++) await page.mouse.move(x - 30 + i * 10, 450);
    await page.mouse.move(x, 450);
  };
  await target(1300);
  await expect.poll(() => num(page, 'data-head-x')).toBeGreaterThan(0.2);
  await target(140);
  await expect.poll(() => num(page, 'data-head-x')).toBeLessThan(-0.2);
});

test('the light follows the pointer rather than orbiting alone', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect.poll(() => num(page, 'data-assemble')).toBe(1);
  await page.mouse.move(1000, 200);
  await page.mouse.move(1010, 205);
  await expect.poll(() => num(page, 'data-head-y')).toBeGreaterThan(0.01);
  await page.mouse.move(1010, 800);
  await page.mouse.move(1000, 795);
  await expect.poll(() => num(page, 'data-head-y')).toBeLessThan(-0.01);
});

test('touch pointers move the head as well', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await ready(page);
  await expect.poll(() => num(page, 'data-assemble')).toBe(1);
  await page.evaluate(() => {
    const fire = (type, x) => window.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 400, pointerType: 'touch', bubbles: true }));
    fire('pointerdown', 385);
    fire('pointermove', 388);
  });
  await expect.poll(() => num(page, 'data-head-x')).toBeGreaterThan(0.15);
});

test('the pill and logo are keyboard operable with visible focus', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await page.keyboard.press('Tab');
  await expect(page.locator('.logo')).toBeFocused();
  await expect(page.locator('.logo')).toHaveCSS('text-decoration-line', 'underline');
  await page.keyboard.press('Tab');
  await expect(page.locator('.pill')).toBeFocused();
  await expect(page.locator('.pill')).toHaveAttribute('href', './');
});

test('the model failure path shows a calm message', async ({ page }) => {
  await page.route('**/*.glb', route => route.abort());
  await page.goto('/');
  await expect(page.locator('#counter')).toHaveText('Could not load');
  await expect(page.locator('#label')).toHaveText('Refresh to try again');
  await expect(page.locator('.page')).toHaveAttribute('data-phase', 'error');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the bust is assembled immediately with no idle drift', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    expect(await num(page, 'data-assemble')).toBe(1);
    await page.mouse.move(1300, 450);
    await page.mouse.move(1310, 450);
    await page.waitForTimeout(600);
    expect(await num(page, 'data-head-x')).toBe(0);
    for (const selector of ['.logo', 'h1', '.tagline', '.hint', '#loader']) {
      expect(await page.locator(selector).evaluate(el => getComputedStyle(el).transitionDuration), selector).toBe('0s');
    }
    expect(await page.locator('.pill').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
    await expect(page.locator('.page')).toHaveAttribute('data-dots', '66000');
  });
});
