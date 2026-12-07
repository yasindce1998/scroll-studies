import { expect } from '@playwright/test';

const scene = '.sticky';
const sceneCounts = (p, counts) => Object.entries(counts).map(([cell, count]) =>
  [p, `${scene} [data-ai-count="${cell}"]`, String(count)]);

export const frames = [
  [.10, `${scene} .ai-score-list li:nth-child(3)`, 'No bicycle'],
  [.35, `${scene} [data-ai-threshold]`, '0.35'],
  ...sceneCounts(.35, { TP: 3, FP: 3, TN: 1, FN: 1 }),
  [.35, `${scene} .stats`, '50%'],
  [.35, `${scene} .stats`, '75%'],
  ...sceneCounts(.61, { TP: 3, FP: 1, TN: 3, FN: 1 }),
  [.90, `${scene} [data-ai-threshold]`, '0.70'],
  ...sceneCounts(.90, { TP: 2, FP: 1, TN: 3, FN: 2 }),
  [.90, `${scene} .stats`, '66.7%'],
  [.90, `${scene} .stats`, '50%'],
  [.90, `${scene} [data-ai-cell="FP"] [data-ai-example="C"]`, 'C'],
  [.90, `${scene} [data-ai-cell="FN"] [data-ai-example="D"]`, 'D'],
  ...sceneCounts(.35, { TP: 3, FP: 3, TN: 1, FN: 1 }),
];

export const heroFrame = .90;

const lab = page => page.locator('#demo');
const slider = page => lab(page).getByRole('slider', { name: 'Review threshold' });

async function expectLab(page, { threshold, outcomes, metrics }) {
  const scope = lab(page);
  await expect(scope.locator('[data-ai-threshold]')).toHaveText(threshold);
  for (const [cell, ids] of Object.entries(outcomes)) {
    await expect(scope.locator(`[data-ai-count="${cell}"]`)).toHaveText(String(ids.length));
    const examples = scope.locator(`[data-ai-cell="${cell}"] [data-ai-example]`);
    await expect(examples).toHaveCount(ids.length);
    for (const [index, id] of ids.entries()) await expect(examples.nth(index)).toHaveAttribute('data-ai-example', id);
  }
  await expect(scope.locator('.stats dd')).toHaveText(metrics);
}

const lower = {
  threshold: '0.35',
  outcomes: { TP: ['A', 'B', 'D'], FP: ['C', 'E', 'F'], TN: ['H'], FN: ['G'] },
  metrics: ['6 / 8', '50%', '75%'],
};

export async function demo(page) {
  await expectLab(page, lower);
  const high = lab(page).getByRole('button', { name: 'Set 0.70' });
  await high.focus();
  await high.press('Enter');
  await expect(high).toHaveAttribute('aria-pressed', 'true');
  const upper = {
    threshold: '0.70',
    outcomes: { TP: ['A', 'B'], FP: ['C'], TN: ['E', 'F', 'H'], FN: ['D', 'G'] },
    metrics: ['3 / 8', '66.7%', '50%'],
  };
  await expectLab(page, upper);

  await slider(page).focus();
  await slider(page).press('ArrowRight');
  await slider(page).press('ArrowRight');
  await expectLab(page, { ...upper, threshold: '0.72' });
  await slider(page).press('ArrowRight');
  await expectLab(page, {
    threshold: '0.73',
    outcomes: { TP: ['A', 'B'], FP: [], TN: ['C', 'E', 'F', 'H'], FN: ['D', 'G'] },
    metrics: ['2 / 8', '100%', '50%'],
  });
  await slider(page).press('End');
  await expectLab(page, {
    threshold: '1.00',
    outcomes: { TP: [], FP: [], TN: ['C', 'E', 'F', 'H'], FN: ['A', 'B', 'D', 'G'] },
    metrics: ['0 / 8', 'Not defined', '0%'],
  });
  const low = lab(page).getByRole('button', { name: 'Set 0.35' });
  await low.focus();
  await low.press('Space');
  await expectLab(page, lower);
}

export async function mobileState(page) {
  await expectLab(page, lower);
}
