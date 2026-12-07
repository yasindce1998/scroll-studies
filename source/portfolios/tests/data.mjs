import { expect } from '@playwright/test';

export const frames = [
  [.10, '.sticky [data-data-state]', '6 raw'],
  [.10, '.sticky [data-id="R4"][data-lane="Raw"]', 'E-19'],
  [.35, '.sticky [data-data-state]', '5 valid'],
  [.35, '.sticky [data-id="R4"][data-lane="Quarantine"]', '-1'],
  [.60, '.sticky [data-data-state]', '4 retained'],
  [.60, '.sticky [data-data-duplicate]', 'R3 / Duplicate of R1'],
  [.60, '.sticky [data-data-quarantine]', 'R4 / Quarantined'],
  [.94, '.sticky [data-data-report] > div:nth-child(1) dd strong', '7'],
  [.94, '.sticky [data-data-report] > div:nth-child(1) dd small', 'R1, R5'],
  [.94, '.sticky [data-data-report] > div:nth-child(2) dd strong', '7'],
  [.94, '.sticky [data-data-report] > div:nth-child(2) dd small', 'R2, R6'],
  [.94, '.sticky [data-data-report] > div:nth-child(3) dd strong', '14'],
];

export const heroFrame = .94;

async function expectLineage(bench, station, rows) {
  await expect(bench.getByRole('heading', { name: `${station} station` })).toBeVisible();
  await expect(bench.locator('[data-data-total]')).toHaveText('7 bicycles');
  const inputs = bench.locator('[data-data-lineage] li');
  await expect(inputs).toHaveCount(rows.length);
  for (const [index, [id, event, count]] of rows.entries()) {
    await expect(inputs.nth(index).locator('b')).toHaveText(id);
    await expect(inputs.nth(index).locator('span')).toHaveText(event);
    await expect(inputs.nth(index).locator('strong')).toHaveText(count);
  }
}

const northRows = [['R1', 'E-17', '3'], ['R5', 'E-20', '4']];
const southRows = [['R2', 'E-18', '2'], ['R6', 'E-21', '5']];

export async function demo(page) {
  const bench = page.locator('#demo');
  const north = bench.getByRole('radio', { name: 'North', exact: true });
  const south = bench.getByRole('radio', { name: 'South', exact: true });
  await expect(north).toBeChecked();
  await expectLineage(bench, 'North', northRows);

  await north.focus();
  await north.press('ArrowRight');
  await expect(south).toBeChecked();
  await expect(south).toBeFocused();
  await expectLineage(bench, 'South', southRows);
  await expect(bench.locator('.data-excluded li').filter({ hasText: 'R3 / Duplicate' })).toContainText('E-17 already appears on R1');
  await expect(bench.locator('.data-excluded li').filter({ hasText: 'R4 / Quarantine' })).toContainText('Count -1 is invalid');

  await page.locator('#case-study').evaluate(section => section.scrollIntoView());
  await bench.evaluate(section => section.scrollIntoView());
  await expect(south).toBeChecked();
  await expectLineage(bench, 'South', southRows);

  await south.press('ArrowLeft');
  await expect(north).toBeChecked();
  await expect(north).toBeFocused();
  await expectLineage(bench, 'North', northRows);
}

export async function mobileState(page) {
  const bench = page.locator('#demo');
  await bench.getByRole('radio', { name: 'South', exact: true }).click();
  await expectLineage(bench, 'South', southRows);
}
