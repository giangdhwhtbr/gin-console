// TC: TC-UI-060@78b8fd2d
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-060: Plain text', async ({ page, ev }) => {
  // Precondition: alpha has a bead titled <script>x</script>.
  await stubApi(page, { projects: ['alpha'], beads: [bead('a-1', { title: '<script>x</script>', ready: true })] });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all`', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    const row = page.locator('[data-id="a-1"]');
    await expect(row.getByRole('link', { name: '<script>x</script>' })).toBeVisible();
    await expect(page.getByRole('tree').locator('script')).toHaveCount(0);
  });
});
