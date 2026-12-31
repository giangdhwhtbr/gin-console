// TC: TC-REPORTS-110@5ab619b1
import { test, expect } from '../evidence';
import { burndownBody, stubReports, teamBody } from '../support/reports';

test('TC-REPORTS-110: Overall burndown chart, markers and tooltip (REQ-REPORTS-049)', async ({ page, ev }) => {
  await page.addInitScript(() => window.localStorage.setItem('gin-console.email', 'qa@example.com'));
  await page.setViewportSize({ width: 1280, height: 900 });

  const firstMilestones = [
    {
      id: 'm1', title: 'Foundation', status: 'closed' as const,
      start: '2026-11-02', end: '2026-11-13', closed_on: '2026-11-13',
      scope_points: 70, burned_points: 70, remaining_points: 0, unestimated_epics: 0,
      projected_burn: null, projected_remaining_at_end: 130,
    },
    {
      id: 'm2', title: 'Checkout v2', status: 'active' as const,
      start: '2026-11-16', end: '2026-12-04', closed_on: null,
      scope_points: 70, burned_points: 0, remaining_points: 70, unestimated_epics: 0,
      projected_burn: 30, projected_remaining_at_end: 100,
    },
    {
      id: 'm3', title: 'Launch', status: 'planned' as const,
      start: '2026-12-07', end: '2026-12-18', closed_on: null,
      scope_points: 60, burned_points: 0, remaining_points: 60, unestimated_epics: 0,
      projected_burn: 20, projected_remaining_at_end: 80,
    },
  ];
  const teamMilestones = firstMilestones.map(({ id, title, status, start, end, closed_on }) => ({
    id, title, status, start, end, closed_on,
  }));

  let useSecondFixture = false;

  await stubReports(page, { projects: ['alpha'] });
  await page.route('**/api/reports/team**', (route) => {
    const ms = new URL(route.request().url()).searchParams.get('milestone') ?? 'm2';
    return route.fulfill({ json: { ...teamBody('alpha', { milestone: ms }), milestones: teamMilestones } });
  });
  await page.route('**/api/reports/burndown**', (route) => {
    if (!useSecondFixture) {
      return route.fulfill({
        json: burndownBody('alpha', {
          today: '2026-11-13',
          project_start: '2026-11-02',
          project_end: '2026-12-18',
          summary: {
            scope_points: 200,
            scope_at_start: 180,
            burned_points: 70,
            remaining_points: 130,
            working_days: 35,
            elapsed_days: 10,
            days_left: 25,
            burn_rate: 7.0,
            needed_rate: 5.2,
            forecast_finish: '2027-01-05',
            overflow_days: 12,
          },
          series: [
            { day: '2026-11-02', scope_points: 180, burned_points: 0, remaining_points: 180 },
            { day: '2026-11-06', scope_points: 180, burned_points: 30, remaining_points: 150 },
            { day: '2026-11-13', scope_points: 200, burned_points: 70, remaining_points: 130 },
          ],
          milestones: firstMilestones,
        }),
      });
    }
    return route.fulfill({
      json: burndownBody('alpha', {
        today: '2026-11-11',
        project_start: '2026-11-02',
        project_end: '2026-11-27',
        summary: {
          scope_points: 21,
          scope_at_start: 8,
          burned_points: 4,
          remaining_points: 17,
          working_days: 20,
          elapsed_days: 8,
          days_left: 12,
          burn_rate: 0.5,
          needed_rate: 1.42,
          forecast_finish: '2026-12-18',
          overflow_days: 15,
        },
        series: [
          { day: '2026-11-02', scope_points: 8, burned_points: 0, remaining_points: 8 },
          { day: '2026-11-03', scope_points: 8, burned_points: 0, remaining_points: 8 },
          { day: '2026-11-04', scope_points: 8, burned_points: 0, remaining_points: 8 },
          { day: '2026-11-05', scope_points: 8, burned_points: 0, remaining_points: 8 },
          { day: '2026-11-06', scope_points: 8, burned_points: 0, remaining_points: 8 },
          { day: '2026-11-09', scope_points: 8, burned_points: 0, remaining_points: 8 },
          { day: '2026-11-10', scope_points: 8, burned_points: 4, remaining_points: 4 },
          { day: '2026-11-11', scope_points: 21, burned_points: 4, remaining_points: 17 },
        ],
        milestones: [
          {
            id: 'm1', title: 'Foundation', status: 'active',
            start: '2026-11-02', end: '2026-11-13', closed_on: null,
            scope_points: 8, burned_points: 4, remaining_points: 4, unestimated_epics: 0,
            projected_burn: 1, projected_remaining_at_end: 16,
          },
          {
            id: 'm2', title: 'Checkout v2', status: 'planned',
            start: '2026-11-16', end: '2026-11-27', closed_on: null,
            scope_points: 13, burned_points: 0, remaining_points: 13, unestimated_epics: 0,
            projected_burn: 5, projected_remaining_at_end: 11,
          },
        ],
      }),
    });
  });

  await ev.step('1. Open `/reports/burndown?project=alpha&milestone=m2` with the first fixture', async () => {
    await page.goto('/reports/burndown?project=alpha&milestone=m2');
    const chart = page.getByRole('img', {
      name: 'Overall burndown: 70 of 200 points burned; 130 points remaining',
    });
    await expect(page.getByRole('heading', { level: 3, name: 'Overall burndown' })).toBeVisible();
    await expect(chart).toBeVisible();

    const section = chart.locator('xpath=ancestor::section[1]');
    for (const legendItem of ['Remaining', 'Ideal pace', 'Forecast']) {
      await expect(section.getByText(legendItem, { exact: true })).toBeVisible();
    }
    await expect(chart.locator('.recharts-line-curve')).toHaveCount(3);
    await expect(chart.locator('.recharts-reference-area-rect')).toHaveCount(1);
    for (const marker of ['Today', 'Foundation', 'Checkout v2', 'Launch']) {
      await expect(chart.locator('text', { hasText: marker }).first()).toBeVisible();
    }
  });

  await ev.step('2. Open `/reports/burndown?project=alpha&milestone=m1` with the second fixture and hover the chart on 2026-11-11', async () => {
    useSecondFixture = true;
    await page.goto('/reports/burndown?project=alpha&milestone=m1');
    const chart = page.getByRole('img', {
      name: 'Overall burndown: 4 of 21 points burned; 17 points remaining',
    });
    await expect(chart).toBeVisible();
    const svg = chart.locator('svg').first();
    const box = await svg.boundingBox();
    expect(box).not.toBeNull();

    let found = false;
    for (let frac = 0.12; frac <= 0.45; frac += 0.015) {
      await page.mouse.move(box!.x + box!.width * frac, box!.y + box!.height * 0.5);
      if (
        await page.getByText('Remaining 17 pts', { exact: true }).isVisible() &&
        await page.getByText('Total scope 21 pts', { exact: true }).isVisible()
      ) {
        found = true;
        break;
      }
    }
    expect(found).toBe(true);
    await expect(page.getByText('11 Nov', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Remaining 17 pts', { exact: true })).toBeVisible();
    await expect(page.getByText('Burned 4 pts', { exact: true })).toBeVisible();
    await expect(page.getByText('Total scope 21 pts', { exact: true })).toBeVisible();
  });
});
