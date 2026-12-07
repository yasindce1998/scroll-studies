import { expect } from '@playwright/test';

const original = 'North trail';
const edited = 'North trail — bridge closed';

export const frames = [
  [.10, '.sticky [data-trail-remote]', 'North trail · rev. 1'],
  [.28, '.sticky [data-trail-stamp]', 'Unsaved draft'],
  [.28, '.sticky [data-trail-preview]', edited],
  [.50, '.sticky [data-trail-local]', edited],
  [.50, '.sticky [data-trail-pending]', '1 pending'],
  [.72, '.sticky [data-trail-stamp]', 'Upload failed'],
  [.72, '.sticky [data-trail-remote]', 'North trail · rev. 1'],
  [.72, '.sticky [data-trail-pending]', '1 pending'],
  [.94, '.sticky [data-trail-remote]', `${edited} · rev. 2`],
  [.94, '.sticky [data-trail-pending]', '0 pending'],
  [.10, '.sticky [data-trail-pending]', '0 pending'],
];

export const heroFrame = .72;

const editor = page => page.getByRole('textbox', { name: 'Field note / N-01' });
const save = page => page.getByRole('button', { name: 'Save note' });
const status = page => page.getByRole('status');
const offline = page => page.getByRole('radio', { name: 'Offline', exact: true });
const online = page => page.getByRole('radio', { name: 'Online', exact: true });

async function expectReceipt(page, { device, remote, revision, pending }) {
  await expect(page.locator('#demo [data-trail-local]')).toHaveText(device);
  await expect(page.locator('#demo [data-trail-remote]')).toHaveText(remote);
  await expect(page.locator('#demo [data-trail-revision]')).toHaveText(`revision ${revision}`);
  await expect(page.locator('#demo [data-trail-pending]')).toHaveText(`${pending} pending`);
}

export async function demo(page) {
  await expect(save(page)).toBeEnabled();
  await expectReceipt(page, { device: original, remote: original, revision: 1, pending: 0 });
  await online(page).focus();
  await online(page).press('ArrowRight');
  await expect(offline(page)).toBeChecked();

  const firstDraft = 'North trail — bridge ahead';
  await editor(page).fill(firstDraft);
  await save(page).focus();
  await save(page).press('Enter');
  await expect(status(page)).toHaveText('Saved on device · 1 pending');
  await expectReceipt(page, { device: firstDraft, remote: original, revision: 1, pending: 1 });

  await editor(page).fill(edited);
  await save(page).click();
  await expectReceipt(page, { device: edited, remote: original, revision: 1, pending: 1 });
  await page.reload();
  await expect(offline(page)).toBeChecked();
  await expect(editor(page)).toHaveValue(edited);
  await expectReceipt(page, { device: edited, remote: original, revision: 1, pending: 1 });

  const retry = page.getByRole('button', { name: 'Retry sync' });
  await retry.click();
  await expect(status(page)).toContainText('Offline · 1 pending');
  await online(page).click();
  await expect(status(page)).toContainText('Simulated upload failed');
  await expectReceipt(page, { device: edited, remote: original, revision: 1, pending: 1 });
  await page.reload();
  await expect(online(page)).toBeChecked();
  await retry.click();
  await expect(status(page)).toHaveText('Synced · revision 2 · 0 pending');
  await expectReceipt(page, { device: edited, remote: edited, revision: 2, pending: 0 });
  await retry.click();
  await expect(status(page)).toHaveText('Nothing pending.');
  await expectReceipt(page, { device: edited, remote: edited, revision: 2, pending: 0 });

  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(editor(page)).toHaveValue(original);
  await expectReceipt(page, { device: original, remote: original, revision: 1, pending: 0 });

  const context = page.context();
  // Install the fault before creating the page so it applies on the first navigation.
  await context.addInitScript(() => {
    Object.defineProperty(IDBFactory.prototype, 'open', {
      value() { throw new Error('Test: storage unavailable'); },
    });
  });
  const blockedPage = await context.newPage();
  await blockedPage.goto(page.url());
  await expect(status(blockedPage)).toContainText('Device storage is unavailable');
  await editor(blockedPage).fill(edited);
  await save(blockedPage).click();
  await expect(status(blockedPage)).toContainText('Device storage did not confirm');
  await expect(editor(blockedPage)).toHaveValue(edited);
  await expectReceipt(blockedPage, { device: original, remote: original, revision: 1, pending: 0 });
}

export async function mobileState(page) {
  await offline(page).click();
  await expect(offline(page)).toBeChecked();
  await editor(page).fill(edited);
  await save(page).click();
  await expect(status(page)).toHaveText('Saved on device · 1 pending');
  await expectReceipt(page, { device: edited, remote: original, revision: 1, pending: 1 });
}
