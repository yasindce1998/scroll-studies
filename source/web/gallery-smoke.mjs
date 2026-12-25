import assert from 'node:assert/strict';
import * as playwright from '@playwright/test';

const { expect } = playwright;

const gallery = process.argv[2];
if (!gallery) throw new Error('Supply the gallery URL, including its trailing slash.');

const name = process.env.BROWSER || 'chromium';
if (!['chromium', 'firefox', 'webkit'].includes(name)) throw new Error(`Unsupported BROWSER: ${name}`);
const SITES = 59;
const LIVE = SITES - 1;
const browser = await playwright[name].launch();
try {
  const page = await browser.newPage();
  await page.goto(gallery);
  const results = page.locator('#results');
  await expect(results).toHaveText(`${SITES} sites`);
  const routes = await page.locator('.card .launch:not([href^="#"])').evaluateAll(links => links.map(link => link.href));
  assert.equal(routes.length, LIVE);
  assert.equal(new Set(routes).size, LIVE);
  const downloads = page.locator('.card a[download]');
  await expect(downloads).toHaveCount(SITES);
  await expect(page.getByRole('button', { name: /^Copy prompt:/ })).toHaveCount(SITES);

  await page.getByRole('combobox', { name: 'Collection', exact: true }).selectOption('portfolio');
  await expect(results).toHaveText('11 sites');
  await page.getByRole('combobox', { name: 'Subject or role', exact: true }).selectOption('portfolio:Frontend Developer');
  await expect(results).toHaveText('1 site');
  await page.getByLabel('Find a site').fill('missing title');
  await expect(results).toContainText('No sites match');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByRole('combobox', { name: 'Collection', exact: true }).selectOption('motion');
  await expect(results).toHaveText('12 sites');
  await expect(page).toHaveURL(/\?group=motion$/);
  await page.reload();
  await expect(results).toHaveText('12 sites');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByRole('combobox', { name: 'Feature', exact: true }).selectOption('Animated');
  await expect(results).toHaveText('6 sites');
  await expect(page).toHaveURL(/\?feature=Animated$/);
  await page.getByRole('combobox', { name: 'Feature', exact: true }).selectOption('Web Audio');
  await expect(results).toHaveText('3 sites');
  await page.getByRole('combobox', { name: 'Feature', exact: true }).selectOption('Local server');
  await expect(results).toHaveText('1 site');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(results).toHaveText(`${SITES} sites`);
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeDisabled();
  await expect(page).toHaveURL(gallery);

  // Only Chromium has clipboard permissions to grant; Playwright rejects them for Firefox and WebKit.
  if (name === 'chromium') await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const copy = page.getByRole('button', { name: 'Copy prompt: Cut on the Bias', exact: true });
  const prompt = page.getByLabel('Open prompt: Cut on the Bias', { exact: true });
  const copyStatus = page.locator('.card').filter({ has: copy }).getByRole('status');
  const promptURL = new URL(await prompt.getAttribute('href'), gallery).href;
  const response = await page.request.get(promptURL);
  assert.equal(response.ok(), true);
  const original = await response.text();
  assert.match(original, /^# .*Cut on the Bias/m);
  await copy.focus();
  await page.keyboard.press('Enter');
  await expect(copyStatus).toHaveText('Prompt copied to clipboard.');
  await expect(copy).toHaveText('Copied');
  // WebKit does not let automation read the clipboard back, so it relies on the status message alone.
  if (name !== 'webkit') {
    assert.ok(await page.evaluate(async expected => await navigator.clipboard.readText() === expected, original),
      'The clipboard should contain the complete Markdown prompt');
  }
  await expect(page).toHaveURL(gallery);

  const abortPrompt = route => route.abort();
  await page.route(promptURL, abortPrompt);
  await copy.click();
  await expect(copyStatus).toContainText('Couldn’t copy.');
  await expect(copy).toHaveText('Copy prompt');
  await expect(prompt).toBeVisible();
  await page.unroute(promptURL, abortPrompt);
  await copy.click();
  await expect(copyStatus).toHaveText('Prompt copied to clipboard.');
  await expect(copy).toHaveText('Copied');
  await expect(prompt).toBeHidden();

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
    if (url.includes('/motion/')) await expect(page.locator('main.page')).toHaveAttribute('data-phase', 'ready', { timeout: 60000 });
  }
  const longPlatform = routes.find(url => url.endsWith('/the-long-platform/'));
  assert.ok((await page.request.get(new URL('penn-station.jpg', longPlatform).href)).ok());
  assert.deepEqual([...errors], []);
  console.log(`[${name}] Gallery filters, prompt copying and fallback, mobile layout, local quickstart, ZIP download, and all ${LIVE} demo routes passed.`);
} finally {
  await browser.close();
}
