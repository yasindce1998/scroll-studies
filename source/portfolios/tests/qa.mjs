import { expect } from '@playwright/test';
export const frames = [
  [.15, '.sticky [data-qa-total="Buggy"]', '$30.00'],
  [.50, '.sticky .stamp.warn', 'FAIL'],
  [.67, '.sticky [data-qa-total="Fixed"]', '$30.00'],
  [.90, '.sticky [data-qa-total="Fixed"]', '$40.00'],
];
export const heroFrame = .90;
export async function demo(page) {
  const remove = page.getByRole('button', { name: 'Remove', exact: true });
  await remove.focus(); await remove.press('Enter');
  await expect(page.getByText('Coupon absent')).toBeVisible();
  await expect(page.locator('#demo [data-qa-total]')).toHaveText('$30.00');
  await page.getByRole('button', { name: 'Run check' }).click();
  await expect(page.getByRole('status')).toContainText('Badge assertion: PASS');
  await expect(page.getByRole('status')).toContainText('Total assertion: FAIL');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(remove).toBeVisible();
  const buggy = page.getByRole('radio', {name: 'Buggy'});
  await buggy.focus(); await buggy.press('ArrowRight');
  await remove.focus(); await remove.press('Enter');
  await expect(page.getByText('Coupon absent')).toBeVisible();
  await expect(page.locator('#demo [data-qa-total]')).toHaveText('$40.00');
  await page.getByRole('button', { name: 'Run check' }).click();
  await expect(page.getByRole('status')).toContainText('Total assertion: PASS');
}
export async function mobileState(page) { await page.getByRole('button', { name: 'Run check' }).click(); }
