// TC: TC-COST-026@0c8785ed
import { test, expect } from '../evidence';
import { E12, PROJECT } from '../support/lanes';
import { openEpicStubs } from '../support/epic';
import { figures, stubCost } from '../support/cost';

test('TC-COST-026: Note on the figures (REQ-COST-008)', async ({ page, ev }) => {
  // Precondition: ex-e12 has a cost with sessions.
  await openEpicStubs(page);
  await stubCost(page, PROJECT, { [E12]: figures(E12) });
  await page.setViewportSize({ width: 1440, height: 900 });
  const note = page.getByRole('tooltip', { name: 'Sessions bound on this machine only' });
  const summary = () => page.getByRole('region', { name: 'Summary' });

  await ev.step(`1. Open /beads/${PROJECT}/${E12}?tab=cost`, async () => {
    await page.goto(`/beads/${PROJECT}/${E12}?tab=cost`);
    await expect(summary()).toBeVisible();
  });

  await ev.step('2. Hover the figure "Main session"', async () => {
    await summary().getByText('1.2M').hover();
    await expect(note).toBeVisible();
  });

  await ev.step('3. Move the pointer away and focus the figure "Reopened" with the Tab key', async () => {
    await page.mouse.move(5, 5);
    await expect(note).toBeHidden();
    const reopened = summary().locator('[data-hint]').last();
    await reopened.focus();
    await expect(reopened).toBeFocused();
    await expect(note).toBeVisible();
  });
});
