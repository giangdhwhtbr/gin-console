// TC: TC-UI-424@8b7d8bc6
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-424: Count', async ({ page, ev }) => {
  // Precondition: alpha has 83 open beads, of which 5 are P1 (REQ-UI-024).
  const beads = Array.from({ length: 83 }, (_, i) => bead(`a-${i + 1}`, { title: `Bead ${i + 1}`, ready: true, priority: i < 5 ? 1 : 2 }));
  await stubApi(page, { projects: ['alpha'], beads });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all`', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    await expect(page.getByText('83 of 83', { exact: true })).toBeVisible();
  });

  await ev.step('2. Open `/beads?project=alpha&milestone=all&priority=1`', async () => {
    await page.goto('/beads?project=alpha&milestone=all&priority=1');
    await expect(page.getByText('5 of 83', { exact: true })).toBeVisible();
  });
});
