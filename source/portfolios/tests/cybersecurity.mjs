import { expect } from '@playwright/test';

const finding = '.sticky .caption h3';
const activeRecord = '.sticky .evidence-slip > strong';
const allRecords = ['E01 / 09:12 UTC', 'E02 / 09:14 UTC', 'E03 / 09:19 UTC', 'E04 / 09:21 UTC', 'E05 / 09:24 UTC', 'E06 / 09:46 UTC'];
const supportingRecords = ['E02 / 09:14 UTC', 'E03 / 09:19 UTC'];

export const frames = [
  [.35, finding, 'Unconfirmed finding'],
  [.35, activeRecord, allRecords[1]],
  [.55, finding, 'Corroborated finding'],
  [.55, '.sticky .plain-list > li.hot', '09:21 UTC / E04 · Unrelated'],
  [.55, '.sticky .caption > div', 'Supporting records: E02 + E03'],
  [.70, finding, 'Contained'],
  [.70, activeRecord, allRecords[4]],
  [.92, finding, 'Recovery verified'],
  [.92, activeRecord, allRecords[5]],
  [.92, '.sticky .caption > div', 'Review subsequent sign-in alerts for this account.'],
];
export const heroFrame = .92;

const evidenceIndex = page => page.getByRole('list', { name: 'Evidence records', exact: true });
const recordIds = page => evidenceIndex(page).locator(':scope > li > b');
const evidenceFilter = (page, name) => page.getByRole('group', { name: 'Evidence filter', exact: true }).getByRole('radio', { name, exact: true });

async function seek(page, progress) {
  await page.locator('.scroll-wrap').evaluate((wrapper, p) => {
    const rect = wrapper.getBoundingClientRect();
    const travel = rect.height - wrapper.firstElementChild.getBoundingClientRect().height;
    scrollTo(0, scrollY + rect.top + p * travel);
  }, progress);
}

export async function demo(page, request) {
  const all = evidenceFilter(page, 'All records');
  const supporting = evidenceFilter(page, 'Supports finding');
  const ids = recordIds(page);
  await expect(all).toBeChecked();
  await expect(ids).toHaveText(allRecords);

  await all.focus();
  await all.press('ArrowRight');
  await expect(supporting).toBeFocused();
  await expect(supporting).toBeChecked();
  await expect(ids).toHaveText(supportingRecords);
  await expect(evidenceIndex(page).locator('li > p')).toHaveText([
    /Supports finding · .*links the flagged sign-in to demo session S-44/,
    /Supports finding · .*they did not initiate S-44/,
  ]);

  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 1440, height: 900 });
  const timeline = page.locator('.sticky .plain-list > li:visible');
  await seek(page, .55);
  await expect(page.locator(finding)).toHaveText('Corroborated finding');
  await expect(timeline).toHaveText([
    '09:12 UTC / E01', '09:14 UTC / E02 ↗', '09:19 UTC / E03 ↗', '09:21 UTC / E04 · Unrelated',
  ]);
  await seek(page, heroFrame);
  await expect(page.locator(finding)).toHaveText('Recovery verified');
  await expect(timeline).toHaveCount(6);
  await seek(page, .35);
  await expect(page.locator(finding)).toHaveText('Unconfirmed finding');
  await expect(timeline).toHaveText(['09:12 UTC / E01', '09:14 UTC / E02']);
  await expect(page.locator('.sticky .caption > div')).toBeEmpty();

  await page.setViewportSize(viewport);
  await supporting.scrollIntoViewIfNeeded();
  await expect(supporting).toBeChecked();
  await expect(ids).toHaveText(supportingRecords);
  await supporting.focus();
  await supporting.press('ArrowLeft');
  await expect(all).toBeFocused();
  await expect(all).toBeChecked();
  await expect(ids).toHaveText(allRecords);
}

export async function mobileState(page) {
  await evidenceFilter(page, 'Supports finding').check();
  await expect(recordIds(page)).toHaveText(supportingRecords);
}
