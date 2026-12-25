import { expect, test } from '@playwright/test';

const viewports = [[320, 568], [390, 844], [768, 1024], [844, 390], [1440, 900]];

const ready = page => expect(page.locator('.page')).toHaveAttribute('data-phase', 'ready');
const iteration = page => page.locator('.page').getAttribute('data-iteration');
const box = page => async selector => page.locator(selector).boundingBox();

async function settle(page) {
  await ready(page);
  await expect.poll(() => iteration(page), { timeout: 12_000 }).toBe('5');
}

const transitionsSettled = page => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await Promise.all(
    document.getAnimations()
      .filter(animation => animation instanceof CSSTransition)
      .map(animation => animation.finished.catch(() => null)),
  );
});

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await ready(page);
  await transitionsSettled(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

for (const [width, height] of viewports) {
  test(`layout fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await expect.poll(() => iteration(page), { timeout: 12_000 }).toBe('5');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const at = box(page);
    for (const selector of ['h1', '.logo', '.dock', '.pill', '#card']) {
      const b = await at(selector);
      expect(b, selector).not.toBeNull();
      expect(b.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(b.x + b.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(b.y + b.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await at('h1');
    const dock = await at('.dock');
    expect(title.y + title.height, 'title above timeline').toBeLessThanOrEqual(dock.y + 0.5);
    const pill = await at('.pill');
    expect(dock.y + dock.height, 'timeline clear of pill').toBeLessThanOrEqual(pill.y + 0.5);
  });
}

test('hovering a critique pin opens its note, and leaving closes it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settle(page);
  const pin = page.locator('.pin[data-slot="0"]');
  await expect(page.locator('.page')).toHaveAttribute('data-critique-open', '-1');
  await pin.hover();
  await expect(page.locator('.page')).toHaveAttribute('data-critique-open', '0');
  await expect(page.locator('#note-0')).toHaveAttribute('data-open', 'true');
  await expect(page.locator('#note-0 .nt')).toContainText('Start free for 14 days');
  await expect(page.locator('#note-1')).toHaveAttribute('data-open', 'false');
  await page.mouse.move(20, 880);
  await expect(page.locator('.page')).toHaveAttribute('data-critique-open', '-1');
});

test('arrow keys step through the five iterations and the buttons match', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settle(page);
  await page.locator('.track').focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => iteration(page)).toBe('4');
  await expect(page.locator('.stops button[data-stop="3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#name')).toHaveText('Reassurance');
  await page.keyboard.press('Home');
  await expect.poll(() => iteration(page)).toBe('1');
  await expect(page.locator('#compare')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => iteration(page)).toBe('2');
});

test('clicking a stop morphs the card, and the timeline scrubber sets the stage', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settle(page);
  await page.locator('.stops button[data-stop="1"]').click();
  await expect.poll(() => iteration(page)).toBe('2');
  await expect(page.locator('#card .price')).toHaveText('$24');
  await expect(page.locator('#card .btn')).toHaveText('Continue');
  const track = page.locator('.track');
  const b = await track.boundingBox();
  await page.mouse.move(b.x + 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.5, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => iteration(page)).toBe('3');
  await page.mouse.move(b.x + b.width * 0.98, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(() => iteration(page)).toBe('5');
});

test('the compare toggle shows the previous iteration as a ghost', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settle(page);
  const compare = page.locator('#compare');
  await page.locator('.stops button[data-stop="2"]').click();
  await expect.poll(() => iteration(page)).toBe('3');
  await expect(compare).toHaveAttribute('aria-disabled', 'false');
  await compare.click();
  await expect(compare).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.page')).toHaveAttribute('data-compare', 'on');
  await expect(page.locator('.card.ghost .price')).toHaveText('$24');
  await page.keyboard.press('Home');
  await expect.poll(() => iteration(page)).toBe('1');
  await expect(compare).toHaveAttribute('aria-pressed', 'false');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the card is final at once with no walk-through, no drift and no transitions', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    expect(await iteration(page)).toBe('5');
    await page.waitForTimeout(1500);
    expect(await iteration(page)).toBe('5');
    const transition = await page.locator('#card').evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
    const pill = await page.locator('.pill').evaluate(el => getComputedStyle(el).animationName);
    expect(pill).toBe('none');
    await page.locator('.stops button[data-stop="0"]').click();
    await expect(page.locator('.page')).toHaveAttribute('data-iteration', '1');
  });
});
