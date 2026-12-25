import { expect, test } from '@playwright/test';

const viewports = [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]];
const names = ['Canvas', 'Layout', 'Surfaces', 'Content', 'Type', 'Controls', 'Motion & focus'];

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
const spread = async page => Number(await page.locator('#stack').getAttribute('data-spread'));

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  expect(await page.locator('.layer').count()).toBe(7);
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
    for (const selector of ['h1', '.logo', '.controls', '.pill']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('.title').boundingBox();
    const controls = await page.locator('.controls').boundingBox();
    expect(title.y + title.height).toBeLessThan(controls.y);
  });
}

test('the interface opens, then collapses and explodes with the button and slider', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect.poll(() => spread(page)).toBeGreaterThan(0.5);
  await page.getByRole('button', { name: 'Collapse' }).click();
  await expect.poll(() => spread(page)).toBeLessThan(0.05);
  await expect(page.getByRole('button', { name: 'Explode' })).toBeVisible();
  await page.locator('#spread').fill('100');
  await expect.poll(() => spread(page)).toBeGreaterThan(0.95);
  await page.locator('#spread').fill('0');
  await expect.poll(() => spread(page)).toBeLessThan(0.05);
});

test('scrolling pulls the layers apart', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: 'Collapse' }).click();
  await expect.poll(() => spread(page)).toBeLessThan(0.05);
  await page.mouse.move(700, 450);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 120);
  await expect.poll(() => spread(page)).toBeGreaterThan(0.4);
});

test('the pointer tilts the stack toward it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const tilt = async () => Number(await page.locator('#stack').getAttribute('data-tilt-x'));
  for (let x = 1300; x >= 100; x -= 100) await page.mouse.move(x, 450);
  await expect.poll(tilt).toBeLessThan(-0.3);
  for (let x = 100; x <= 1300; x += 100) await page.mouse.move(x, 450);
  await expect.poll(tilt).toBeGreaterThan(0.3);
});

test('each layer can be inspected by keyboard and dims the others', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const buttons = page.locator('.legend button');
  await expect(buttons).toHaveCount(7);
  for (const [index, name] of names.entries()) {
    await expect(buttons.nth(index)).toContainText(name);
    await buttons.nth(index).focus();
    await expect(page.locator('.page')).toHaveAttribute('data-active', String(index));
    await expect(page.locator('.layer').nth(index)).toHaveAttribute('data-state', 'on');
    await expect(page.locator('.layer[data-state="dim"]')).toHaveCount(6);
    await expect(page.locator('#detail')).not.toHaveText('Pick a layer to see what lives there.');
  }
  await buttons.nth(4).click();
  await buttons.nth(4).blur();
  await expect(buttons.nth(4)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.layer').nth(4)).toHaveAttribute('data-state', 'on');
  await page.keyboard.press('Escape');
  await expect(page.locator('.page')).toHaveAttribute('data-active', '-1');
});

test('the layers keep a stable depth order', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const order = await page.locator('.layer').evaluateAll(layers => layers.map(layer => layer.dataset.name));
  expect(order).toEqual(names);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('opens immediately at rest with no idle drift', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    expect(await spread(page)).toBeCloseTo(0.62, 2);
    await page.waitForTimeout(1200);
    expect(await page.locator('#stack').getAttribute('data-tilt-x')).toBe('0.0');
    await page.locator('#spread').fill('100');
    await expect.poll(() => spread(page)).toBeGreaterThan(0.95);
    const transition = await page.locator('.logo').evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
  });
});
