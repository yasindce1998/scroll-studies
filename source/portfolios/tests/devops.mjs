import { expect } from '@playwright/test';

const plate = '.sticky .release-plate';

export const frames = [
  [.25, `${plate}[data-release-phase="stamped"] .stamp`, 'A-240'],
  [.44, `${plate}[data-release-phase="staged"] .stamp`, 'A-240'],
  [.64, `${plate}:not(:has([data-release-stop])) [data-release-candidate]`, /10% traffic\s*0\.9% errors/],
  [.71, `${plate}:has([data-release-stop]) [data-release-candidate]`, /10% traffic\s*3\.1% errors/],
  [.71, `${plate}[data-release-phase="held"] .caption h3`, 'Promotion paused'],
  [.81, `${plate}[data-release-phase="restored"] [data-release-stable]`, /100% traffic\s*0\.3% errors/],
  [.94, `${plate}:has([data-release-series="candidate"][data-last-sample="0.69"]) .caption h3`, 'Recovery verified'],
  [.64, `${plate}:not(:has([data-release-stop])) [data-release-candidate]`, /10% traffic\s*0\.9% errors/],
];

export const heroFrame = .94;

export async function demo(page, _request) {
  const comparison = page.locator('#demo');
  const rollback = comparison.getByRole('radio', { name: 'Rollback scenario' });
  const healthy = comparison.getByRole('radio', { name: 'Healthy scenario' });
  const decision = comparison.getByRole('status');
  const lastStable = comparison.locator('[data-release-sample="0.88"] [data-cohort="stable"]');
  const lastCandidate = comparison.locator('[data-release-sample="0.88"] [data-cohort="candidate"]');
  await expect(rollback).toBeChecked();
  await expect(decision).toContainText('Rolled back');
  await expect(decision).toContainText('Recovery verified');
  await expect(lastStable).toContainText('100% traffic');
  await expect(lastCandidate).toContainText('No traffic');
  await rollback.focus();
  await rollback.press('ArrowRight');
  await expect(healthy).toBeChecked();
  await expect(decision).toContainText('Promoted');
  await expect(lastStable).toContainText('No traffic');
  await expect(lastCandidate).toContainText('0.6% errors');
  await expect(lastCandidate).toContainText('100% traffic');
  await expect(comparison.locator('[data-release-sample="0.79"] [data-cohort="candidate"]')).toContainText('50% traffic');
  await healthy.press('ArrowLeft');
  await expect(rollback).toBeChecked();
  await expect(decision).toContainText('Rolled back');
}

export async function mobileState(page) {
  await page.getByRole('radio', { name: 'Healthy scenario' }).check();
  await expect(page.locator('#demo').getByRole('status')).toContainText('Promoted');
}
