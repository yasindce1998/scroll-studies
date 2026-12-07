import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const gallery = process.argv[2];
if (!gallery) throw new Error('Supply the gallery URL, including its trailing slash.');

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(gallery);
  const results = page.getByRole('status');
  await expect(results).toHaveText('47 sites');
  const routes = await page.locator('.card .launch:not([href^="#"])').evaluateAll(links => links.map(link => link.href));
  assert.equal(routes.length, 46);
  assert.equal(new Set(routes).size, 46);
  const downloads = page.locator('.card a[download]');
  await expect(downloads).toHaveCount(47);

  await page.getByRole('combobox', { name: 'Collection', exact: true }).selectOption('portfolio');
  await expect(results).toHaveText('11 sites');
  await page.getByRole('combobox', { name: 'Subject or role', exact: true }).selectOption('Frontend Developer');
  await expect(results).toHaveText('1 site');
  await page.getByLabel('Find a site').fill('missing title');
  await expect(results).toContainText('No sites match');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(results).toHaveText('47 sites');

  await page.setViewportSize({ width: 320, height: 568 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await page.getByRole('link', { name: 'Run locally: One Click, End to End' }).last().click();
  await expect(page).toHaveURL(/#run-full-stack$/);
  await expect(page.locator('#run-full-stack')).toContainText('npm run dev');
  const downloadEvent = page.waitForEvent('download');
  await page.locator('#run-full-stack a[download]').click();
  const download = await downloadEvent;
  assert.equal(download.suggestedFilename(), 'full-stack.zip');
  assert.equal(await download.failure(), null);

  await page.setViewportSize({ width: 1180, height: 800 });
  const errors = new Set();
  page.on('pageerror', error => errors.add(error.message));
  page.on('response', response => {
    if (!response.ok() && response.status() >= 400) errors.add(`${response.status()} ${response.url()}`);
  });
  // Open each production build below the Pages prefix so absolute asset paths cannot slip through.
  for (const url of routes) {
    await page.goto(url);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  const longPlatform = routes.find(url => url.endsWith('/the-long-platform/'));
  assert.ok((await page.request.get(new URL('penn-station.jpg', longPlatform).href)).ok());
  assert.deepEqual([...errors], []);
  console.log('Gallery filters, mobile layout, local quickstart, ZIP download, and all 46 demo routes passed.');
} finally {
  await browser.close();
}
