import { expect } from '@playwright/test';

const titles = ['City Map', 'Route Planner', 'Trail Map', 'Color Lab', 'Focus Timer', 'Type Shelf'];
const mapTitles = ['City Map', 'Trail Map'];
const sixRows = '.sticky .sheet-ui:has(.plain-list > li:nth-child(6):last-child)';
const noThirdHighlight = '.plain-list:not(:has(> li.hot ~ li.hot ~ li.hot))';

export const frames = [
  [.05, `${sixRows}:not(:has(li.hot)) [data-query]`, 'Search: ∅'],
  [.25, `${sixRows}:not(:has(li.hot)) [data-query]`, 'Search: map'],
  [.42, '.sticky .caption code', 'query.trim().toLowerCase()'],
  [.65, `${sixRows} ${noThirdHighlight} > li.hot:nth-child(1)`, 'City Map'],
  [.65, `${sixRows} ${noThirdHighlight} > li.hot:nth-child(3)`, 'Trail Map'],
  [.94, '.sticky .sheet-ui:has(.plain-list > li:nth-child(2):last-child) > strong', '2 results'],
];
export const heroFrame = .94;

const searchBox = page => page.locator('#demo').getByRole('searchbox', { name: 'Search demo projects', exact: true });
const results = page => page.locator('#demo .plain-list > li');

export async function demo(page, request) {
  const search = searchBox(page);
  const rows = results(page);
  const status = page.locator('#demo').getByRole('status');
  const clear = page.locator('#demo').getByRole('button', { name: 'Clear', exact: true });
  await expect(search).toHaveValue('');
  await expect(status).toHaveText('6 results');
  await expect(rows).toHaveText(titles);

  await search.pressSequentially(' MAP ');
  await expect(search).toHaveValue(' MAP ');
  await expect(status).toHaveText('2 results');
  await expect(rows).toHaveText(mapTitles);

  await search.press('ControlOrMeta+a');
  await search.pressSequentially('zzz');
  await expect(status).toHaveText('0 results');
  await expect(rows).toHaveCount(0);
  await expect(page.locator('#demo').getByText('No projects match your search.', { exact: true })).toBeVisible();

  await clear.focus();
  await clear.press('Space');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await expect(status).toHaveText('6 results');
  await expect(rows).toHaveText(titles);

  await search.pressSequentially(' fOcUs ');
  await expect(status).toHaveText('1 result');
  await expect(rows).toHaveText(['Focus Timer']);

  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.scroll-wrap').evaluate((wrapper, progress) => {
    const rect = wrapper.getBoundingClientRect();
    const travel = rect.height - wrapper.firstElementChild.getBoundingClientRect().height;
    scrollTo(0, scrollY + rect.top + progress * travel);
  }, heroFrame);
  await expect(page.locator('.sticky [data-query]')).toHaveText('Search: map');
  await expect(page.locator('.sticky .plain-list > li')).toHaveText(mapTitles);
  await page.setViewportSize(viewport);
  await search.scrollIntoViewIfNeeded();
  await expect(search).toHaveValue(' fOcUs ');
  await expect(status).toHaveText('1 result');
  await expect(rows).toHaveText(['Focus Timer']);
}

export async function mobileState(page) {
  await searchBox(page).fill('map');
  await expect(results(page)).toHaveText(mapTitles);
}
