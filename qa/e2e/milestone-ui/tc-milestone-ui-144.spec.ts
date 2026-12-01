// TC: TC-MILESTONE-UI-144@5fd543dc
import { test, expect } from '../evidence';
import { entry, list, stubApi } from '../support/api';
import { timeline, widthOf } from '../support/timeline';

test('TC-MILESTONE-UI-144: A long project keeps the zoom\'s day width', async ({ page, ev }) => {
  // Precondition: ex-l1 runs 16 Nov 2026 to 20 Dec 2027 (400 days) and is the only bar; today is 1 Dec 2026.
  await stubApi(page, {
    projects: ['example'],
    milestones: list([entry('ex-l1', { title: 'Long run', status: 'active', start: '2026-11-16', end: '2027-12-20', finish: '2027-12-20' })], { today: '2026-12-01' }),
  });

  await ev.step('1. Set the window width to 1440 px', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await ev.step('2. Open /milestones?project=example', async () => {
    await page.goto('/milestones?project=example');
    expect(await widthOf(timeline(page).locator('[data-bar="milestone"]'))).toBeCloseTo(400 * 6, 0);
    const sizes = await timeline(page).locator('[data-scroller]').evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.scroll).toBeGreaterThan(sizes.client);
  });
});
