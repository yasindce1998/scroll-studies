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
const total = page => page.locator('.page').getAttribute('data-total');

async function hoverBand(page, id) {
  const point = await page.evaluate(bandId => window.__lineage.bandPoint(bandId), id);
  const box = await page.locator('#flow').boundingBox();
  await page.mouse.move(box.x + point.x, box.y + point.y);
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
    for (const selector of ['h1', '.logo', '#flow', '#total', '#break', '.steps', '.pill']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('h1').boundingBox();
    const amount = await page.locator('#total').boundingBox();
    const overlaps = title.x < amount.x + amount.width && amount.x < title.x + title.width
      && title.y < amount.y + amount.height && amount.y < title.y + title.height;
    expect(overlaps, 'title overlaps the total').toBe(false);
  });
}

test('clicking the total traces every upstream band and reports the total', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-total', '1284300');
  expect(await total(page)).toBe('1284300');
  await page.locator('#total').click();
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'monthly_revenue');
  await expect(page.locator('#total')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#readout')).toContainText('Not a test-card charge');
  await page.locator('#total').click();
  await expect(page.locator('.page')).toHaveAttribute('data-selected', '');
});

test('the break toggle makes one source stale and shows the total as unreliable', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const toggle = page.locator('#break');
  await expect(page.locator('.page')).toHaveAttribute('data-stale-source', '');
  await toggle.click();
  await expect(page.locator('.page')).toHaveAttribute('data-stale-source', 'app_store_sales');
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.page')).toHaveAttribute('data-trust', 'unreliable');
  await expect(page.locator('#delta')).toBeVisible();
  await expect(page.locator('#delta')).toContainText('$263,900');
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'app_store_sales');
  await expect(page.locator('#readout')).toContainText('52 h');
  await toggle.click();
  await expect(page.locator('.page')).toHaveAttribute('data-selected', '');
  await expect(page.locator('.page')).toHaveAttribute('data-stale-source', '');
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
});

test('hovering a band or node isolates its lineage path', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.locator('.chip[data-id="stg_store"]').hover();
  await expect(page.locator('.page')).toHaveAttribute('data-hover', 'stg_store');
  await expect(page.locator('.chip[data-id="fx_rates"]')).toHaveAttribute('data-lit', '0');
  await expect(page.locator('.chip[data-id="app_store_sales"]')).toHaveAttribute('data-lit', '1');
  await expect(page.locator('.chip[data-id="monthly_revenue"]')).toHaveAttribute('data-lit', '1');
  await page.mouse.move(2, 2);
  await expect(page.locator('.page')).toHaveAttribute('data-hover', '');
  await hoverBand(page, 'store-apps');
  await expect(page.locator('.page')).toHaveAttribute('data-hover', 'store-apps');
  await expect(page.locator('.chip[data-id="stg_store"]')).toHaveAttribute('data-lit', '1');
  await expect(page.locator('.chip[data-id="stripe_charges"]')).toHaveAttribute('data-lit', '0');
  await page.locator('#flow').click({ position: { x: 1, y: 1 } });
  await hoverBand(page, 'charges-web');
  await page.locator('#flow').click({ position: await page.evaluate(() => window.__lineage.bandPoint('charges-web')) });
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'charges-web');
  await expect(page.locator('#readout')).toContainText('A rate exists for the currency');
});

test('the keyboard list selects steps and arrows move focus between them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const first = page.locator('.chip[data-id="stripe_charges"]');
  await first.focus();
  await expect(page.locator('.page')).toHaveAttribute('data-hover', 'stripe_charges');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.chip[data-id="partner_invoices"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'partner_invoices');
  await expect(page.locator('#readout')).toContainText('Invoices raised by hand');
  await page.keyboard.press('Escape');
  await expect(page.locator('.page')).toHaveAttribute('data-selected', '');
});

test('the total counts up to its final value and reads as a currency', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('#amount')).toHaveText('$1,284,300');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the page is ready at once, the total is final, and transitions are off', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    await expect(page.locator('.page')).toHaveAttribute('data-total', '1284300');
    const transition = await page.locator('.logo').evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
    await page.locator('#break').click();
    await expect(page.locator('.page')).toHaveAttribute('data-stale-source', 'app_store_sales');
  });
});
