// TC: TC-REPORTS-109@c8d0628e
import { test, expect } from '../evidence';
import { stubReports, teamBody } from '../support/reports';

test('TC-REPORTS-109: Burndown section figures, notes and table (REQ-REPORTS-048)', async ({ page, ev }) => {
  await page.addInitScript(() => window.localStorage.setItem('gin-console.email', 'qa@example.com'));

  const milestones = [
    {
      id: 'm1', title: 'Foundation', status: 'closed' as const,
      start: '2026-11-02', end: '2026-11-13', closed_on: '2026-11-13',
      scope_points: 40, burned_points: 40, remaining_points: 0, unestimated_epics: 0,
      projected_burn: null, projected_remaining_at_end: 160,
    },
    {
      id: 'm2', title: 'Checkout v2', status: 'active' as const,
      start: '2026-11-16', end: '2026-12-04', closed_on: null,
      scope_points: 50, burned_points: 30, remaining_points: 20, unestimated_epics: 1,
      projected_burn: 20, projected_remaining_at_end: 110,
    },
    {
      id: 'm3', title: 'Very long milestone release title spanning multiple words for narrow phone scroll check',
      status: 'scheduled' as const, start: '2026-12-07', end: '2026-12-18', closed_on: null,
      scope_points: 40, burned_points: 0, remaining_points: 40, unestimated_epics: 1,
      projected_burn: 20, projected_remaining_at_end: 90,
    },
    {
      id: 'm4', title: 'Payments', status: 'planned' as const,
      start: '2026-12-21', end: '2027-01-08', closed_on: null,
      scope_points: 40, burned_points: 0, remaining_points: 40, unestimated_epics: 1,
      projected_burn: 30, projected_remaining_at_end: 60,
    },
    {
      id: 'm5', title: 'Launch', status: 'planned' as const,
      start: '2027-01-11', end: '2027-01-22', closed_on: null,
      scope_points: 30, burned_points: 0, remaining_points: 30, unestimated_epics: 0,
      projected_burn: 20, projected_remaining_at_end: 40,
    },
  ];
  const teamMilestones = milestones.map(({ id, title, status, start, end, closed_on }) => ({
    id, title, status, start, end, closed_on,
  }));

  await stubReports(page, {
    projects: ['alpha'],
    burndown: {
      today: '2026-11-20',
      project_start: '2026-11-02',
      project_end: '2027-01-22',
      summary: {
        scope_points: 200,
        scope_at_start: 180,
        burned_points: 70,
        remaining_points: 130,
        working_days: 60,
        elapsed_days: 15,
        days_left: 45,
        burn_rate: 2.0,
        needed_rate: 2.6,
        forecast_finish: '2027-02-10',
        overflow_days: 12,
      },
      series: [
        { day: '2026-11-02', scope_points: 180, burned_points: 0, remaining_points: 180 },
        { day: '2026-11-13', scope_points: 180, burned_points: 40, remaining_points: 140 },
        { day: '2026-11-20', scope_points: 200, burned_points: 70, remaining_points: 130 },
      ],
      milestones,
      undated_milestones: 1,
      unestimated_epics: 3,
      unassigned_points: 13,
    },
  });
  await page.route('**/api/reports/team**', (route) =>
    route.fulfill({ json: { ...teamBody('alpha', { milestone: 'm2' }), milestones: teamMilestones } }),
  );

  const panel = page.getByRole('region', { name: 'Burndown', exact: true });
  const group = panel.getByRole('group', { name: 'Key figures' });

  await ev.step('1. Set the window width to 1280 px and open `/reports/burndown?project=alpha&milestone=m2`', async () => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/reports/burndown?project=alpha&milestone=m2');

    await expect(group.getByText('200 pts', { exact: true })).toBeVisible();
    const scopeDelta = group.getByText('+20 since start', { exact: true });
    await expect(scopeDelta).toBeVisible();
    await expect(scopeDelta).toHaveClass(/text-state-blocked/);

    await expect(group.getByText('70 pts', { exact: true })).toBeVisible();
    await expect(group.getByText('35% of scope', { exact: true })).toBeVisible();

    await expect(group.getByText('130 pts', { exact: true })).toBeVisible();
    await expect(group.getByText('4 open milestones', { exact: true })).toBeVisible();

    await expect(group.getByText('2.0 pts/day', { exact: true })).toBeVisible();
    const rateSub = group.getByText('needs 2.6 to end on 22 Jan 2027', { exact: true });
    await expect(rateSub).toBeVisible();
    await expect(rateSub).toHaveClass(/text-state-blocked/);

    await expect(group.getByText('10 Feb 2027', { exact: true })).toBeVisible();
    const finishSub = group.getByText('12 working days late', { exact: true });
    await expect(finishSub).toBeVisible();
    await expect(finishSub).toHaveClass(/text-state-blocked/);

    await expect(panel.getByText('1 milestones without start and end dates are not included')).toBeVisible();
    await expect(panel.getByText('3 open epics have no story points')).toBeVisible();
    await expect(panel.getByText('13 points on epics outside dated milestones are not included')).toBeVisible();

    const tableSection = panel.locator('section', { has: page.getByRole('heading', { level: 3, name: 'Milestones & forecast' }) });
    const rows = tableSection.getByRole('row');
    await expect(rows).toHaveCount(6);
    const m2Row = rows.filter({ has: page.getByRole('link', { name: 'Checkout v2' }) });
    await expect(m2Row).toHaveAttribute('aria-current', 'true');
    await expect(m2Row.getByRole('link', { name: 'Checkout v2' })).toHaveAttribute('href', '/milestones/alpha/m2');
  });

  await ev.step('2. Focus the "Total scope" figure value', async () => {
    const scopeValue = group.getByText('200 pts', { exact: true });
    await scopeValue.focus();
    await expect(page.getByRole('tooltip').filter({ hasText: /Total scope:/ })).toBeVisible();
  });

  await ev.step('3. Set the window width to 390 px', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    const boxes = await group.locator(':scope > div').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y) };
      }),
    );
    expect(boxes).toHaveLength(5);
    for (let i = 1; i < boxes.length; i++) {
      expect(boxes[i].y).toBeGreaterThan(boxes[i - 1].y);
    }

    const tablePanel = panel.locator('section', { has: page.getByRole('heading', { level: 3, name: 'Milestones & forecast' }) }).locator('[data-slot="table-container"]');
    const overflow = await tablePanel.evaluate((el) => ({
      tableScroll: el.scrollWidth,
      tableClient: el.clientWidth,
      pageScroll: document.documentElement.scrollWidth,
      pageClient: document.documentElement.clientWidth,
    }));
    expect(overflow.tableScroll).toBeGreaterThan(overflow.tableClient);
    expect(overflow.pageScroll).toBeLessThanOrEqual(overflow.pageClient);
  });
});
