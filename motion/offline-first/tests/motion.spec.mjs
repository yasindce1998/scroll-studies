import { expect, test } from '@playwright/test';

const viewports = [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]];
const TRIP = 'Trip plan: Lisbon, 3 nights';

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
const attr = (page, name) => page.locator('.page').getAttribute(name);

async function addNote(page, text) {
  await page.locator('#draft').fill(text);
  await page.locator('#draft').press('Enter');
}

async function openConflict(page) {
  await page.locator('.note-text', { hasText: TRIP }).click();
  await page.locator('#draft').fill(`${TRIP} + flights`);
  await page.locator('#draft').press('Enter');
  await expect(page.locator('#sheet')).toBeVisible();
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
  await expect(page.locator('.note-text')).toHaveCount(3);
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
    for (const selector of ['h1', '.logo', '.switch', '.sync', '.pill']) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y, `${selector} top`).toBeGreaterThanOrEqual(-0.5);
    }
    const title = await page.locator('h1').boundingBox();
    const sync = await page.locator('.sync').boundingBox();
    const overlaps = title.x < sync.x + sync.width && sync.x < title.x + title.width
      && title.y < sync.y + sync.height && sync.y < title.y + title.height;
    expect(overlaps, 'title overlaps sync button').toBe(false);
    const phone = await page.locator('.phone').boundingBox();
    expect(phone.x).toBeGreaterThanOrEqual(-0.5);
    expect(phone.x + phone.width).toBeLessThanOrEqual(width + 0.5);
  });
}

test('airplane mode queues notes, and turning it off syncs them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-online', 'true');
  await page.getByRole('switch', { name: 'Airplane mode' }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-online', 'false');
  await expect(page.getByRole('switch', { name: 'Airplane mode' })).toHaveAttribute('aria-checked', 'true');
  await addNote(page, 'Buy oat milk');
  await addNote(page, 'Water the basil');
  await expect(page.locator('.page')).toHaveAttribute('data-queued', '2');
  await expect(page.locator('.job')).toHaveCount(2);
  await expect(page.locator('.notes li[data-state="pending"]')).toHaveCount(2);
  await expect(page.locator('#status')).toContainText('No signal');
  await page.getByRole('switch', { name: 'Airplane mode' }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-online', 'true');
  await expect.poll(() => attr(page, 'data-queued')).toBe('0');
  await expect(page.locator('.page')).toHaveAttribute('data-synced', '2');
  await expect(page.locator('.job')).toHaveCount(0);
  await expect(page.locator('.notes li[data-state="synced"]')).toHaveCount(5);
});

test('queued changes count retries while the signal is off', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.getByRole('switch', { name: 'Airplane mode' }).click();
  await addNote(page, 'Draft the release notes');
  await expect(page.locator('.job .chip').first()).toHaveText('queued');
  await expect.poll(() => attr(page, 'data-retries')).not.toBe('0');
  await expect(page.locator('.job .chip').first()).toContainText('retry');
  await expect(page.locator('.page')).toHaveAttribute('data-queued', '1');
});

test('the keyboard can add a note with Enter and reach the switch', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const draft = page.getByRole('textbox', { name: 'New note' });
  await draft.focus();
  await page.keyboard.type('Pick up parcel');
  await page.keyboard.press('Enter');
  await expect(page.locator('.note-text', { hasText: 'Pick up parcel' })).toBeVisible();
  await expect(draft).toHaveValue('');
  await expect.poll(() => attr(page, 'data-synced')).toBe('1');
  await page.getByRole('switch', { name: 'Airplane mode' }).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.page')).toHaveAttribute('data-online', 'false');
  await draft.focus();
  await page.keyboard.type('Water plants');
  await page.keyboard.press('Enter');
  await expect(page.locator('.page')).toHaveAttribute('data-queued', '1');
  await page.getByRole('switch', { name: 'Airplane mode' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => attr(page, 'data-queued')).toBe('0');
});

test('an edit made on two devices opens a conflict, and merge resolves it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await openConflict(page);
  await expect(page.locator('.page')).toHaveAttribute('data-sync', 'conflict');
  await expect(page.locator('#mine')).toHaveText(`${TRIP} + flights`);
  await expect(page.locator('#theirs')).toHaveText('Trip plan: Lisbon, 4 nights');
  await page.getByRole('button', { name: 'Merge both' }).click();
  await expect(page.locator('#sheet')).toBeHidden();
  await expect.poll(() => attr(page, 'data-queued')).toBe('0');
  await expect(page.locator('.note-text', { hasText: 'Trip plan: Lisbon, 4 nights + flights' })).toBeVisible();
});

test('last write wins keeps the phone version', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await openConflict(page);
  await page.getByRole('button', { name: 'Last write wins' }).click();
  await expect(page.locator('#sheet')).toBeHidden();
  await expect.poll(() => attr(page, 'data-queued')).toBe('0');
  await expect(page.locator('.note-text', { hasText: `${TRIP} + flights` })).toBeVisible();
});

test('the sync button flushes the outbox and the phone tilts toward the pointer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.getByRole('switch', { name: 'Airplane mode' }).click();
  await addNote(page, 'Call the bike shop');
  await expect(page.locator('.page')).toHaveAttribute('data-queued', '1');
  await page.getByRole('switch', { name: 'Airplane mode' }).click();
  await page.getByRole('button', { name: 'Sync now' }).click();
  await expect.poll(() => attr(page, 'data-queued')).toBe('0');
  const tilt = async () => Number(await page.locator('#phone').getAttribute('data-tilt-x'));
  for (let x = 1300; x >= 100; x -= 100) await page.mouse.move(x, 450);
  await expect.poll(tilt).toBeLessThan(-0.3);
  for (let x = 100; x <= 1300; x += 100) await page.mouse.move(x, 450);
  await expect.poll(tilt).toBeGreaterThan(0.3);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the page is ready at once, nothing drifts, and the queue still works', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    expect(await page.locator('.cloud').first().evaluate(el => getComputedStyle(el).animationName)).toBe('none');
    expect(await page.locator('.rig').evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
    await page.mouse.move(1300, 450);
    await page.waitForTimeout(300);
    expect(await page.locator('#phone').getAttribute('data-tilt-x')).toBe('0.00');
    await page.getByRole('switch', { name: 'Airplane mode' }).click();
    await addNote(page, 'Still works');
    await expect(page.locator('.page')).toHaveAttribute('data-queued', '1');
    await page.getByRole('switch', { name: 'Airplane mode' }).click();
    await expect.poll(() => attr(page, 'data-queued')).toBe('0');
  });
});
