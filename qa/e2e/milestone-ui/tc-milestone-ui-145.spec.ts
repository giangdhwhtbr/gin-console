// TC: TC-MILESTONE-UI-145@91553d5d
import { test, expect } from '../evidence';
import { entry, forecast, forecastEpic, forecastMilestone, list, stubApi } from '../support/api';
import { axisHeader, boxOf, timeline, widthOf, zoomButton } from '../support/timeline';

test('TC-MILESTONE-UI-145: Opens at the active milestone\'s kick-off', async ({ page, ev }) => {
  // Precondition: ex-m2 (active) starts 9 Nov 2026, kicks off 16 Nov and ends 4 Dec; an epic is planned until 30 Jun 2028; today is 1 Dec 2026.
  await stubApi(page, {
    projects: ['example'],
    milestones: list([entry('ex-m2', { title: 'Beta readiness', status: 'active', start: '2026-11-09', kickoff: '2026-11-16', end: '2026-12-04', finish: '2028-06-30' })], {
      today: '2026-12-01',
      forecast: forecast({
        finish: '2028-06-30', open_epics: 1,
        milestones: [forecastMilestone('ex-m2', { start: '2026-12-11', finish: '2028-06-30' })],
        epics: [forecastEpic('ex-e13', { milestone: 'ex-m2', title: 'Multi-currency pricing', planned_start: '2026-12-11', planned_end: '2028-06-30', remaining_days: 400, lane: 1 })],
      }),
    }),
  });

  // 1 Dec is 15 days after 16 Nov; the day width is read from the 26-day milestone bar (9 Nov to 4 Dec).
  const expectTodayAfterKickoff = async () => {
    const label = await boxOf(axisHeader(page).locator('> div').first());
    await expect
      .poll(async () => {
        const dayWidth = (await widthOf(timeline(page).locator('[data-bar="milestone"]'))) / 26;
        const today = await boxOf(page.locator('[data-line="today"]'));
        return Math.abs(today.x - (label.x + label.width) - 15 * dayWidth);
      })
      .toBeLessThan(1);
  };

  await ev.step('1. Set the window width to 1280 px', async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  await ev.step('2. Open /milestones?project=example', async () => {
    await page.goto('/milestones?project=example');
    await expect(zoomButton(page, 'Months')).toHaveAttribute('aria-pressed', 'true');
    await expectTodayAfterKickoff();
  });

  await ev.step('3. Press Quarters', async () => {
    await zoomButton(page, 'Quarters').click();
    await expect(zoomButton(page, 'Quarters')).toHaveAttribute('aria-pressed', 'true');
    await expectTodayAfterKickoff();
  });
});
