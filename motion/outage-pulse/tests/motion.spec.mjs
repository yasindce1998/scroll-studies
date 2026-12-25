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
const state = page => page.locator('.page').getAttribute('data-state');
const verifiedCount = page => page.locator('.page').getAttribute('data-verified');
const clockSeconds = async page => Number(await page.locator('.page').getAttribute('data-clock-seconds'));
const pulse = async page => Number(await page.locator('.page').getAttribute('data-pulse'));

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: 'Trigger outage' }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-state', 'outage');
  await settle(page);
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
    const documentHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    for (const selector of ['h1', '.logo', '.clock', '.actions', '.pill', '.cards']) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(documentHeight + 0.5);
    }
    for (const selector of ['h1', '.logo', '.clock']) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box.y + box.height, `${selector} above the fold`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('h1').boundingBox();
    const clock = await page.locator('.clock').boundingBox();
    const actions = await page.locator('.actions').boundingBox();
    const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlaps(title, actions), 'title vs actions').toBe(false);
    expect(overlaps(title, clock), 'title vs clock').toBe(false);
  });
}

test('triggering an outage flatlines the pulse and starts the clock', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect.poll(() => pulse(page)).toBeGreaterThan(0.9);
  await expect(page.locator('#reset')).toBeDisabled();
  await page.getByRole('button', { name: 'Trigger outage' }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-state', 'outage');
  await expect(page.locator('#status')).toContainText('flatlined');
  await expect.poll(() => pulse(page)).toBeLessThan(0.05);
  await expect.poll(() => clockSeconds(page)).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: 'Trigger outage' })).toBeDisabled();
  await expect(page.locator('#reset')).toBeEnabled();
});

test('evidence cards are verified one by one with the keyboard and the pulse recovers', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: 'Trigger outage' }).click();
  await expect.poll(() => pulse(page)).toBeLessThan(0.05);

  const cards = page.locator('.card');
  await cards.nth(0).focus();
  await page.keyboard.press('Enter');
  await expect(cards.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.page')).toHaveAttribute('data-verified', '1');
  await expect(page.locator('.page')).toHaveAttribute('data-state', 'recovering');
  await expect.poll(() => pulse(page)).toBeGreaterThan(0.2);
  await expect.poll(() => pulse(page)).toBeLessThan(0.35);

  await cards.nth(2).focus();
  await page.keyboard.press('Space');
  await expect(cards.nth(2)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.page')).toHaveAttribute('data-verified', '1');

  await cards.nth(1).click();
  await expect(page.locator('.page')).toHaveAttribute('data-verified', '2');
  await cards.nth(2).click();
  await expect(page.locator('.page')).toHaveAttribute('data-verified', '3');
  await cards.nth(3).click();

  await expect(page.locator('.page')).toHaveAttribute('data-state', 'recovered');
  await expect(page.locator('.page')).toHaveAttribute('data-verified', '4');
  await expect.poll(() => pulse(page)).toBeGreaterThan(0.99);
  await expect(page.locator('#summary')).toBeVisible();
  await expect(page.locator('#sum-mttr')).not.toHaveText('0m 00s');
  const frozen = await clockSeconds(page);
  await page.waitForTimeout(1200);
  expect(await clockSeconds(page)).toBe(frozen);
});

test('reset returns the page to healthy and clears the evidence', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: 'Trigger outage' }).click();
  await page.locator('.card').nth(0).click();
  await expect(page.locator('.page')).toHaveAttribute('data-verified', '1');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-state', 'healthy');
  await expect(page.locator('.page')).toHaveAttribute('data-verified', '0');
  await expect(page.locator('.page')).toHaveAttribute('data-clock-seconds', '0');
  await expect(page.locator('#summary')).toBeHidden();
  await expect.poll(() => pulse(page)).toBeGreaterThan(0.9);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the page is ready at once and the clock is deterministic', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    expect(await page.locator('.page').getAttribute('data-clock-seconds')).toBe('0');
    await page.getByRole('button', { name: 'Trigger outage' }).click();
    await page.waitForTimeout(300);
    expect(await clockSeconds(page)).toBe(0);
    await expect.poll(() => pulse(page)).toBeLessThan(0.01);
    await page.locator('.card').nth(0).click();
    await expect(page.locator('.page')).toHaveAttribute('data-verified', '1');
    await page.locator('.card').nth(1).click();
    await page.locator('.card').nth(2).click();
    await page.locator('.card').nth(3).click();
    await expect(page.locator('.page')).toHaveAttribute('data-state', 'recovered');
    expect(await clockSeconds(page)).toBe(240);
    const transition = await page.locator('.card .flip').first().evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
  });
});
