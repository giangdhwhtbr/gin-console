// TC: TC-MILESTONE-UI-143@b8d16939
import { test, expect } from '../evidence';
import { entry, list, stubApi } from '../support/api';
import { boxOf, timeline, widthOf, zoomButton } from '../support/timeline';

test('TC-MILESTONE-UI-143: A short project fills the frame', async ({ page, ev }) => {
  // Precondition: ex-s1 runs 16 Nov 2026 to 15 Mar 2027 (120 days) and is the only bar; today is 1 Dec 2026.
  await stubApi(page, {
    projects: ['example'],
    milestones: list([entry('ex-s1', { title: 'Short run', status: 'active', start: '2026-11-16', end: '2027-03-15', finish: '2027-03-15' })], { today: '2026-12-01' }),
  });
  const bar = () => timeline(page).locator('[data-bar="milestone"]');

  // The axis header ends at the right edge of the scroller and nothing scrolls sideways.
  const expectFilled = async (minBar: number) => {
    const scroller = timeline(page).locator('[data-scroller]');
    const frame = await boxOf(scroller);
    const header = await boxOf(timeline(page).getByTestId('axis-header'));
    expect(Math.abs(header.x + header.width - (frame.x + frame.width))).toBeLessThanOrEqual(2);
    const sizes = await scroller.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.scroll).toBe(sizes.client);
    expect(await widthOf(bar())).toBeGreaterThan(minBar);
  };

  await ev.step('1. Set the window width to 1440 px', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await ev.step('2. Open /milestones?project=example&zoom=quarters', async () => {
    await page.goto('/milestones?project=example&zoom=quarters');
    await expect(zoomButton(page, 'Quarters')).toHaveAttribute('aria-pressed', 'true');
    await expectFilled(120 * 2);
  });

  await ev.step('3. Press Months', async () => {
    await zoomButton(page, 'Months').click();
    await expect(zoomButton(page, 'Months')).toHaveAttribute('aria-pressed', 'true');
    await expectFilled(120 * 6);
  });
});
