import { expect, test } from '@playwright/test';
import { frames, heroFrame, demo, mobileState } from './behavior.mjs';

const viewports = [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390], [960, 680]];
const settle = page => page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all(Array.from(document.images, image => image.decode()));
  for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
});

async function seek(page, p) {
  await page.locator('.scroll-wrap').evaluate((wrapper, progress) => {
    const rect = wrapper.getBoundingClientRect();
    scrollTo(0, rect.top + scrollY + progress * (rect.height - wrapper.firstElementChild.getBoundingClientRect().height));
  }, p);
  await expect.poll(async () => Math.abs(Number(await page.locator('.sticky').getAttribute('data-progress')) - p)).toBeLessThan(.002);
  await settle(page);
}

async function checkBounds(page) {
  const problems = await page.evaluate(() => {
    const errors = [];
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > width + 1) errors.push('document overflow');
    const items = document.querySelectorAll('h1,h2,h3,a:not(.skip),button,input,textarea,summary,legend,[data-fit]');
    for (const item of items) {
      if (!item.getClientRects().length || getComputedStyle(item).visibility !== 'visible') continue;
      const box = item.getBoundingClientRect();
      if (box.left < -1 || box.right > width + 1 || (item.clientWidth > 0 && item.scrollWidth > item.clientWidth + 1)) {
        errors.push(item.textContent?.trim().slice(0, 80) || item.outerHTML.slice(0, 80));
      }
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!node.textContent?.trim() || !parent || !parent.getClientRects().length || parent.closest('svg,script,style,.skip') || getComputedStyle(parent).visibility !== 'visible') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const plate = parent.closest('.sticky')?.getBoundingClientRect();
      let left = 0;
      let right = width;
      for (let ancestor = parent; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
        const css = getComputedStyle(ancestor);
        if (css.overflowX === 'visible' || css.display === 'inline' || !ancestor.clientWidth) continue;
        const box = ancestor.getBoundingClientRect();
        const paddingLeft = box.left + ancestor.clientLeft;
        left = Math.max(left, paddingLeft);
        right = Math.min(right, paddingLeft + ancestor.clientWidth);
      }
      for (const rect of range.getClientRects()) {
        if (rect.left < left - 1 || rect.right > right + 1 || (plate && (rect.top < plate.top - 1 || rect.bottom > plate.bottom + 1))) {
          errors.push(node.textContent.trim().slice(0, 80));
        }
      }
    }
    return errors;
  });
  expect(problems).toEqual([]);
}

test('viewport, reflow, navigation and motion checks', async ({ page }) => {
  const errors = [];
  const thirdParty = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1:')) thirdParty.push(request.url()); });
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await settle(page);
    await expect(page.locator('h1')).toBeVisible();
    const stage = page.locator('.sticky');
    if (width >= 960 && height >= 680) {
      await expect(stage).toBeVisible();
      await seek(page, heroFrame);
    } else await expect(stage).toBeHidden();
    await checkBounds(page);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('.sticky')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.sticky')).toBeHidden();
  await checkBounds(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.sticky')).toBeHidden();
  await expect(page.locator('#story-notes li').first()).toBeVisible();
  await page.getByRole('link', { name: 'View work' }).click();
  await expect(page).toHaveURL(/#work$/);
  await page.goto('/#demo');
  await expect(page.locator('#demo-title')).toBeInViewport();
  expect(errors).toEqual([]);
  expect(thirdParty).toEqual([]);
});

test('forward/reverse frames and desktop snapshots', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settle(page);
  if (browserName === 'chromium') {
    await expect(page).toHaveScreenshot('1440x900-hero.png', { maxDiffPixelRatio: .002 });
  }
  for (const [p, selector, text] of [...frames, frames[0]]) {
    await seek(page, p);
    await expect(page.locator(selector)).toBeVisible();
    await expect(page.locator(selector)).toContainText(text);
    await checkBounds(page);
  }
  await seek(page, heroFrame);
  if (browserName === 'chromium') {
    await expect(page).toHaveScreenshot('1440x900-scene.png', { maxDiffPixelRatio: .002 });
  }
});

test('mobile demo snapshot and narrow interaction bounds', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#demo');
  await mobileState(page);
  await page.locator('#demo-title').evaluate(heading => heading.closest('section').scrollIntoView());
  await settle(page);
  if (browserName === 'chromium') {
    await expect(page).toHaveScreenshot('390x844-demo.png', { maxDiffPixelRatio: .002 });
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await checkBounds(page);
});

test('role-specific demo behavior', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#demo');
  await demo(page, request);
  await checkBounds(page);
});
