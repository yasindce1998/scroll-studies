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
const attr = (page, name) => page.locator('.page').getAttribute(`data-${name}`);
const num = async (page, name) => Number(await attr(page, name));

async function plotRect(page) {
  const [x, y, w, h] = (await attr(page, 'plot')).split(',').map(Number);
  return { x, y, w, h };
}

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('h1')).toHaveText('Inside the Prediction');
  await expect(page.locator('.pill')).toHaveAttribute('href', './');
  expect(['webgl', 'canvas']).toContain(await attr(page, 'renderer'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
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
    for (const selector of ['h1', '.logo', '.tagline', '.side', '#threshold', '#move', '#mistakes', '.pill']) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.y, `${selector} top`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const copy = await page.locator('.copy').boundingBox();
    const side = await page.locator('.side').boundingBox();
    const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlaps(copy, side)).toBe(false);
    const plot = await plotRect(page);
    const rect = { x: plot.x, y: plot.y, width: plot.w, height: plot.h };
    expect(overlaps(rect, copy)).toBe(false);
    expect(overlaps(rect, side)).toBe(false);
  });
}

test('arrow keys and page keys move the threshold and the error counts follow', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const slider = page.locator('#threshold');
  await slider.focus();
  expect(await attr(page, 'threshold')).toBe('0.50');
  const fp0 = await num(page, 'fp');
  const fn0 = await num(page, 'fn');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.51');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.49');
  await page.keyboard.press('PageDown');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.39');
  await page.keyboard.press('PageDown');
  await page.keyboard.press('PageDown');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.19');
  expect(await num(page, 'fp')).toBeGreaterThan(fp0);
  expect(await num(page, 'fn')).toBeLessThan(fn0);
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.89');
  expect(await num(page, 'fp')).toBeLessThan(fp0);
  expect(await num(page, 'fn')).toBeGreaterThan(fn0);
  await expect(page.locator('#fp')).toHaveText(String(await num(page, 'fp')));
  await expect(page.locator('#threshold-value')).toHaveText('0.89');
});

test('dragging the slider sweeps precision and recall in opposite directions', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const slider = page.locator('#threshold');
  const rest = () => page.locator('.side').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished.catch(() => null))));
  await rest();
  let box = await slider.boundingBox();
  let y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.5, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.15, y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => num(page, 'threshold')).toBeLessThan(0.3);
  const lowRecall = await num(page, 'recall');
  const lowPrecision = await num(page, 'precision');
  await rest();
  box = await slider.boundingBox();
  y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.15, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.85, y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => num(page, 'threshold')).toBeGreaterThan(0.7);
  expect(await num(page, 'recall')).toBeLessThan(lowRecall);
  expect(await num(page, 'precision')).toBeGreaterThanOrEqual(lowPrecision);
});

test('Move the data re-seeds deterministically', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const read = async () => `${await attr(page, 'seed')}:${await attr(page, 'fp')}:${await attr(page, 'fn')}:${await attr(page, 'precision')}`;
  const first = await read();
  await page.getByRole('button', { name: 'Move the data' }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-seed', '2');
  const second = await read();
  expect(second).not.toBe(first);
  await expect(page.locator('#fn')).toHaveText(await attr(page, 'fn'));
  await page.reload();
  await ready(page);
  expect(await read()).toBe(first);
  await page.getByRole('button', { name: 'Move the data' }).click();
  expect(await read()).toBe(second);
});

test('hovering a point shows its score and verdict', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await settle(page);
  const plot = await plotRect(page);
  await expect(page.locator('#tip')).toBeHidden();
  let found = false;
  for (let j = 0; j < 14 && !found; j++) {
    for (let i = 0; i < 14 && !found; i++) {
      await page.mouse.move(plot.x + (plot.w * (i + 0.5)) / 14, plot.y + (plot.h * (j + 0.5)) / 14);
      found = (await num(page, 'hover')) >= 0;
    }
  }
  expect(found).toBe(true);
  await expect(page.locator('#tip')).toBeVisible();
  await expect(page.locator('#tip')).toContainText(/score 0\.\d\d/);
  await expect(page.locator('#tip')).toContainText(/correct|false positive|false negative/);
  await page.mouse.move(10, 880);
  await expect(page.locator('#tip')).toBeHidden();
});

test('the mistakes toggle is a pressed button and keeps the counts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const button = page.getByRole('button', { name: 'Only mistakes' });
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  const fp = await attr(page, 'fp');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.page')).toHaveAttribute('data-mistakes', 'on');
  expect(await attr(page, 'fp')).toBe(fp);
  await button.press('Enter');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.page')).toHaveAttribute('data-mistakes', 'off');
});

test('the readouts and data attributes agree', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await page.locator('#threshold').fill('35');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.35');
  await expect(page.locator('#threshold-value')).toHaveText('0.35');
  await expect(page.locator('#fp')).toHaveText(await attr(page, 'fp'));
  await expect(page.locator('#fn')).toHaveText(await attr(page, 'fn'));
  await expect(page.locator('#precision')).toHaveText(await attr(page, 'precision'));
  await expect(page.locator('#recall')).toHaveText(await attr(page, 'recall'));
  const precision = await num(page, 'precision');
  const recall = await num(page, 'recall');
  expect(precision).toBeGreaterThanOrEqual(0);
  expect(precision).toBeLessThanOrEqual(1);
  expect(recall).toBeGreaterThanOrEqual(0);
  expect(recall).toBeLessThanOrEqual(1);
});

test.describe('without WebGL', () => {
  test('falls back to the 2D canvas and still works', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
        return original.call(this, type, ...rest);
      };
    });
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.goto('/');
    await ready(page);
    await expect(page.locator('.page')).toHaveAttribute('data-renderer', 'canvas');
    await page.locator('#threshold').fill('30');
    await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.30');
    await expect.poll(() => page.evaluate(() => {
      const canvas = document.querySelector('#field');
      const ctx = canvas.getContext('2d');
      const px = ctx.getImageData(Math.round(canvas.width * 0.7), Math.round(canvas.height * 0.5), 1, 1).data;
      return px[0] + px[1] + px[2];
    })).toBeGreaterThan(40);
    expect(errors).toEqual([]);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('jumps to state with no entrance or easing', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    for (const selector of ['.logo', '.copy', '.side']) {
      const transition = await page.locator(selector).evaluate(el => getComputedStyle(el).transitionDuration);
      expect(transition, selector).toBe('0s');
    }
    expect(await page.locator('.pill').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
    await expect(page.locator('.side')).toHaveCSS('opacity', '1');
    await page.locator('#threshold').fill('20');
    await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.20');
    await page.getByRole('button', { name: 'Only mistakes' }).click();
    await expect(page.locator('.page')).toHaveAttribute('data-mistakes', 'on');
    await page.getByRole('button', { name: 'Move the data' }).click();
    await expect(page.locator('.page')).toHaveAttribute('data-seed', '2');
  });
});
