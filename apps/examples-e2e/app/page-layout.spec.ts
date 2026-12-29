import { expect, test } from '../fixtures';

/** Every example page; long code names and wide groups can push one wide. */
const routes = [
  '/starter',
  '/validation-config-demo',
  '/display-modes-demo',
  '/business-hours',
  '/async-username',
  '/business-policy',
  '/conditional-structure',
  '/native-schema-demo',
  '/zod-schema-demo',
  '/date-range-adapter',
  '/complex-nested',
  '/custom-controls',
  '/signal-forms-interop',
  '/accessible-wrapper',
  '/purchase',
  '/submission-patterns',
  '/auto-save-demo',
  '/wizard',
];

test.describe('Page layout', () => {
  for (const route of routes) {
    test(`${route} fits a 390px screen`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route);
      await expect(page.locator('form').first()).toBeVisible();

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      );
      expect(overflow).toBe(0);
    });
  }

  for (const [route, label, option] of [
    ['/validation-config-demo', 'Country', 'Select country...'],
    ['/business-policy', 'Account type', 'Select account type...'],
    ['/business-policy', 'Country', 'Select country...'],
  ] as const) {
    test(`${route} shows the placeholder of ${label}`, async ({ page }) => {
      await page.goto(route);

      await expect(page.getByLabel(label).locator('option:checked')).toHaveText(
        option
      );
    });
  }
});
