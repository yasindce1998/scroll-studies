import { expect } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startBookingServer } from '../server.mjs';

export const frames = [
  [.10, '.sticky [data-trace-a]', 'Open'],
  [.28, '.sticky [data-trace-a]', 'Pending'],
  [.47, '.sticky [data-trace-db]', '1 committed row'],
  [.56, '.sticky [data-trace-a]', 'Confirmed'],
  [.67, '.sticky [data-trace-b]', 'Pending'],
  [.77, '.sticky [data-trace-api]', '409 · Conflict'],
  [.93, '.sticky [data-trace-b]', 'Booked'],
  [.77, '.sticky [data-trace-b]', 'Conflict'],
  [.56, '.sticky [data-trace-b]', 'Open'],
  [.28, '.sticky [data-trace-db]', '0 rows'],
];
export const heroFrame = .93;

const conflict = 'This time was just booked. Refresh to see availability.';

export async function withIsolatedBookingServer(run) {
  const directory = await mkdtemp(join(tmpdir(), 'scrolltide-booking-'));
  const database = join(directory, 'test.sqlite');
  let server;
  try {
    server = await startBookingServer({ mode: 'preview', port: 0, database });
    return await run(server.url, database);
  } finally {
    try {
      await server?.close();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
}

async function showConflict(page, url, { keyboard = false } = {}) {
  const reads = [];
  const onRead = response => {
    if (response.url() === `${url}/api/slots` && response.ok()) reads.push(response);
  };
  page.on('response', onRead);
  const a = page.getByRole('region', { name: 'Browser A' });
  const b = page.getByRole('region', { name: 'Browser B' });
  const status = panel => panel.locator('[data-booking-status]');
  try {
    await page.goto(`${url}/#demo`);
    await expect(status(a)).toHaveText('Open');
    await expect(status(b)).toHaveText('Open');
    expect(reads).toHaveLength(2);
  } finally {
    page.off('response', onRead);
  }

  const bookA = a.getByRole('button', { name: 'Book 10:00 UTC' });
  const bookB = b.getByRole('button', { name: 'Book 10:00 UTC' });
  const created = page.waitForResponse(response => response.url() === `${url}/api/bookings` && response.status() === 201);
  if (keyboard) {
    await bookA.focus();
    await expect(bookA).toBeFocused();
    await expect(bookA).toHaveCSS('outline-style', 'solid');
    await bookA.press('Enter');
  } else {
    await bookA.click();
  }
  await created;
  await expect(status(a)).toHaveText('Confirmed');
  await expect(status(b)).toHaveText('Open');

  const rejected = page.waitForResponse(response => response.url() === `${url}/api/bookings` && response.status() === 409);
  await bookB.click();
  await rejected;
  await expect(status(b)).toHaveText('Conflict');
  await expect(b.getByRole('status', { name: 'Browser B status' })).toContainText(conflict);
  await expect(b.getByText('Confirmed', { exact: true })).toHaveCount(0);
  return { a, b, status };
}

export async function demo(page) {
  await withIsolatedBookingServer(async url => {
    const { a, b, status } = await showConflict(page, url, { keyboard: true });
    await page.setViewportSize({ width: 320, height: 568 });
    const narrowItems = page.locator('#demo [data-booking-calendar], #demo [data-booking-error]');
    await expect(narrowItems).toHaveCount(3);
    for (const item of await narrowItems.all()) {
      expect(await item.evaluate(element => {
        const { left, right } = element.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(element);
        const width = document.documentElement.clientWidth;
        return left >= 0 && right <= width && [...range.getClientRects()].every(rect => rect.left >= 0 && rect.right <= width);
      })).toBe(true);
    }
    const refresh = b.getByRole('button', { name: 'Refresh availability' });
    await refresh.focus();
    await refresh.press('Enter');
    await expect(status(b)).toHaveText('Booked');
    await expect(status(a)).toHaveText('Confirmed');
    await expect(b.locator('[data-booking-error]')).toHaveCount(0);

    await page.reload();
    await expect(status(a)).toHaveText('Booked');
    await expect(status(b)).toHaveText('Booked');
    await expect(page.getByRole('button', { name: 'Book 10:00 UTC' })).toHaveCount(0);
  });
}

// Leave the conflict rendered for the generic screenshot; the database can be closed once the response arrives.
export async function mobileState(page) {
  await withIsolatedBookingServer(url => showConflict(page, url));
}
