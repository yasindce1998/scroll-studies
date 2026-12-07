import { expect } from '@playwright/test';

const plate = '.sticky .outage-plate';
const observing = `${plate}[data-outage-phase="observing"]:not(:has([data-outage-pin]))`;
const mitigating = `${plate}[data-outage-phase="mitigating"]:not(:has([data-outage-pin="Verified"]))`;

export const frames = [
  [.25, `${observing} [data-outage-reading]`, /10:05 UTC\s*610 ms/],
  [.40, `${plate}[data-outage-phase="alerted"] [data-outage-pin="Alert"]`, '10:10 UTC'],
  [.70, `${mitigating} [data-outage-reading]`, /10:20 UTC\s*410 ms/],
  [.70, `${plate}[data-outage-phase="mitigating"] [data-outage-pin="Mitigation"]`, '10:15 UTC'],
  [.81, `${mitigating} [data-outage-reading]`, /10:25 UTC\s*280 ms/],
  [.94, `${plate}[data-outage-phase="recovered"] .caption h3`, 'Recovery verified'],
  [.94, `${plate} [data-outage-pin="Verified"]`, '10:30 UTC'],
];

export const heroFrame = .94;

const entries = [
  ['Why the alert fired', /10:10 UTC \(920 ms\).*second consecutive sample above 500 ms/],
  ['What changed', /10:15 UTC.*preview feature/],
  ['Why we called it recovered', /10:25 UTC \(280 ms\) and 10:30 UTC \(240 ms\).*below 300 ms/],
];

export async function demo(page, _request) {
  const log = page.locator('#demo');
  const timeline = log.getByRole('table', { name: 'Complete timeline / Fictional replay' });
  await expect(timeline.locator('tbody tr')).toHaveCount(7);
  await expect(timeline.getByRole('row', { name: /10:20.*410 ms/ })).toContainText('Recovery is not verified');
  await expect(timeline.getByRole('row', { name: /10:30.*240 ms/ })).toContainText('verifies recovery');

  for (const [label, evidence] of entries) {
    const summary = log.locator('summary').filter({ hasText: label });
    const explanation = log.getByText(evidence);
    await expect(explanation).toBeHidden();
    await summary.focus();
    await summary.press('Enter');
    await expect(explanation).toBeVisible();
    await summary.press('Space');
    await expect(explanation).toBeHidden();
  }
  await expect(log.getByText(/fixture does not establish the primary cause/)).toBeVisible();
}

export async function mobileState(page) {
  await page.locator('#demo summary').filter({ hasText: 'Why we called it recovered' }).click();
}
