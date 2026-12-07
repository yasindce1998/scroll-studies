import { expect } from '@playwright/test';

export const frames = [
  [.10, '.sticky [data-ux-proof="cart"] [data-ux-total] strong', '$48.00'],
  [.18, '.sticky [data-ux-proof="review"] [data-ux-total] strong', '$58.00'],
  [.18, '.sticky .ux-quote', 'Illustrative quote'],
  [.36, '.sticky [data-ux-proof="wire"] h3', 'Persistent summary'],
  [.36, '.sticky [data-ux-disclosure]', 'Cost disclosure'],
  [.65, '.sticky [data-ux-proof="polished"] [data-ux-total] strong', '$58.00–$64.00'],
  [.95, '.sticky [data-ux-proof="polished"] [data-ux-total] strong', '$58.00'],
  [.95, '.sticky [data-ux-proof="polished"] .ux-fees', 'Standard shipping'],
  [.95, '.sticky [data-ux-task]', 'Find what you’ll pay before reviewing the order.'],
];

export const heroFrame = .65;

export async function demo(page) {
  const bench = page.locator('#demo');
  const before = bench.getByRole('radio', { name: 'Before', exact: true });
  const after = bench.getByRole('radio', { name: 'After', exact: true });
  const standard = bench.getByRole('radio', { name: /^Standard/ });
  const express = bench.getByRole('radio', { name: /^Express/ });
  const total = bench.locator('[data-ux-total] strong');
  const review = bench.getByRole('heading', { name: 'Review', exact: true });
  const cart = bench.getByRole('heading', { name: 'Cart', exact: true });
  const next = bench.getByRole('button', { name: 'Next', exact: true });

  await expect(before).toBeChecked();
  await expect(total).toHaveText('$48.00');
  await expect(bench.getByText(/shipping|tax.*\$4\.00/i)).toHaveCount(0);

  await next.focus();
  await next.press('Enter');
  await expect(review).toBeFocused();
  await expect(total).toHaveText('$58.00');
  await expect(bench.getByText('Standard shipping', { exact: true })).toBeVisible();
  await expect(bench.getByText('$6.00', { exact: true })).toBeVisible();
  await expect(bench.getByText('$4.00', { exact: true })).toBeVisible();

  const back = bench.getByRole('button', { name: 'Back', exact: true });
  await back.focus();
  await back.press('Enter');
  await expect(cart).toBeFocused();
  await expect(total).toHaveText('$48.00');
  await next.press('Enter');
  await expect(review).toBeFocused();

  await before.focus();
  await before.press('ArrowRight');
  await expect(after).toBeChecked();
  await expect(after).toBeFocused();
  await expect(total).toHaveText('$58.00–$64.00');

  await after.press('Tab');
  await expect(standard).toBeFocused();
  await standard.press('Space');
  await expect(standard).toBeChecked();
  await expect(standard).toBeFocused();
  await expect(bench.getByRole('status')).toContainText('$58.00');
  await standard.press('ArrowRight');
  await expect(express).toBeChecked();
  await expect(express).toBeFocused();
  await expect(bench.getByRole('status')).toContainText('$64.00');

  await express.press('Shift+Tab');
  await expect(after).toBeFocused();
  await after.press('ArrowLeft');
  await expect(before).toBeFocused();
  await expect(review).toBeVisible();
  await expect(total).toHaveText('$58.00');
  await before.press('ArrowRight');
  await expect(after).toBeFocused();
  await expect(express).toBeChecked();
  await expect(total).toHaveText('$64.00');

  await page.locator('#case-study').evaluate(section => section.scrollIntoView());
  await bench.evaluate(section => section.scrollIntoView());
  await expect(express).toBeChecked();
}

export async function mobileState(page) {
  const bench = page.locator('#demo');
  await bench.getByRole('radio', { name: 'After', exact: true }).click();
  await bench.getByRole('radio', { name: /^Express/ }).click();
  await expect(bench.getByRole('status')).toContainText('$64.00');
}
