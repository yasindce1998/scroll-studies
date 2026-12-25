import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from '../web/node_modules/@playwright/test/index.mjs';

const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');
const gallery = process.argv[2];
if (!gallery) throw new Error('Supply the gallery URL, including its trailing slash.');

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const routes = [
    { name: 'gallery', url: gallery },
    { name: 'story (animated)', url: new URL('stories/architecture-interiors/the-36-m2-home/', gallery).href },
    { name: 'portfolio', url: new URL('portfolios/frontend/', gallery).href },
    { name: 'motion', url: new URL('motion/decision-field/', gallery).href },
  ];
  const failures = [];
  for (const route of routes) {
    await page.goto(route.url);
    await page.waitForLoadState('domcontentloaded');
    if (route.url.includes('/motion/')) {
      await page.waitForSelector('main.page[data-phase="ready"]', { timeout: 60000 });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await Promise.all(
          document.getAnimations()
            .filter(animation => animation instanceof CSSTransition)
            .map(animation => animation.finished.catch(() => null)),
        );
      });
    }
    await page.addScriptTag({ path: axePath });
    const results = await page.evaluate(() => window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
    }));
    const serious = results.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
    if (serious.length) {
      failures.push({
        route: route.name,
        violations: serious.map(v => `${v.id} (${v.impact}): ${v.help} [${v.nodes.length} nodes]`),
      });
    } else {
      console.log(`[axe] ${route.name}: 0 serious/critical violations (${results.violations.length} minor/moderate).`);
    }
  }
  assert.deepEqual(failures, [], `Accessibility violations:\n${JSON.stringify(failures, null, 2)}`);
} finally {
  await browser.close();
}
