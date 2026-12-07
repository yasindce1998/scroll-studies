import { expect } from '@playwright/test';

const counts = '.sticky [data-counts]';
const outcome = '.sticky .caption h3';
const sameOrder = ['Retry same order', 'Returned ORD-1042'];
const changedOrder = ['Retry changed order', 'Conflict · same key, different payload'];
const redelivery = ['Redeliver event', 'Duplicate EVT-1042 suppressed'];

export const frames = [
  [.40, counts, '0 / 0 / 0'],
  [.40, outcome, 'Transaction pending'],
  [.47, counts, '1 / 1 / 0'],
  [.47, outcome, 'Response lost'],
  [.65, '.sticky .diagram > text:last-of-type', 'Same key · DEMO-7'],
  [.76, counts, '1 / 1 / 0'],
  [.76, outcome, sameOrder[1]],
  [.83, counts, '1 / 1 / 0'],
  [.88, outcome, 'Confirmation recorded'],
  [.95, counts, '1 / 1 / 1'],
  [.95, outcome, redelivery[1]],
  [.95, '.sticky .stamp', '1 ORDER / 1 CONFIRMATION'],
];
export const heroFrame = .95;

export async function demo(page, request) {
  const bench = page.locator('#demo');
  const status = bench.getByRole('status');
  const trace = bench.locator('ol > li');
  const values = bench.locator('.stats dd');
  const completed = ['1', '1', '1'];
  const history = [];
  await expect(bench.locator('.stats dt')).toHaveText(['Orders', 'Outbox records', 'Confirmations']);
  await expect(values).toHaveText(completed);
  await expect(status).toHaveText('Confirmation recorded');
  await expect(trace).toHaveCount(0);

  for (let round = 0; round < 2; round++) {
    for (const [name, expected] of [sameOrder, changedOrder, redelivery]) {
      const button = bench.getByRole('button', { name, exact: true });
      await button.focus();
      await button.press(round === 0 ? 'Enter' : 'Space');
      history.push(expected);
      await expect(status).toHaveText(expected);
      await expect(trace).toHaveText(history);
      await expect(values).toHaveText(completed);
    }
  }

  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.scroll-wrap').evaluate(wrapper => {
    const rect = wrapper.getBoundingClientRect();
    const travel = rect.height - wrapper.firstElementChild.getBoundingClientRect().height;
    scrollTo(0, scrollY + rect.top + .40 * travel);
  });
  await expect(page.locator(outcome)).toHaveText('Transaction pending');
  await expect(page.locator(counts)).toHaveText('0 / 0 / 0');
  await page.setViewportSize(viewport);
  await page.locator('#demo-title').scrollIntoViewIfNeeded();
  await expect(values).toHaveText(completed);
  await expect(status).toHaveText(redelivery[1]);
  await expect(trace).toHaveText(history);
}

export async function mobileState(page) {
  const bench = page.locator('#demo');
  await bench.getByRole('button', { name: changedOrder[0], exact: true }).click();
  await expect(bench.getByRole('status')).toHaveText(changedOrder[1]);
}
