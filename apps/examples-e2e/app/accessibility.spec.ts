import { expect, test } from '../fixtures';

test.describe('Confirm Password is required from the start', () => {
  for (const [route, submit] of [
    ['/purchase', 'Submit Order'],
    ['/validation-config-demo', 'Save details'],
  ] as const) {
    test(`${route} reports it after an empty submit`, async ({ page }) => {
      await page.goto(route);
      const confirm = page.getByLabel('Confirm Password');

      await page.getByRole('button', { name: submit }).click();

      await expect(confirm).toHaveAttribute('aria-invalid', 'true');
      await expect(confirm).toHaveAccessibleDescription(
        /Confirm password is required/
      );
    });
  }
});

test.describe('JSON preview', () => {
  test('the keyboard reaches and scrolls a named preview', async ({ page }) => {
    await page.goto('/purchase');
    // A long value makes the preview wider than its box. It grows with its
    // lines, so sideways is the direction it scrolls.
    await page.getByLabel('First Name').fill('A'.repeat(200));

    const preview = page.getByRole('region', { name: 'Form Value' });
    await expect(preview).toHaveAttribute('tabindex', '0');
    await expect
      .poll(() =>
        preview.evaluate((node) => node.scrollWidth > node.clientWidth)
      )
      .toBe(true);

    // The sidebar and theme switch come first, so allow plenty of presses.
    for (let presses = 0; presses < 60; presses++) {
      await page.keyboard.press('Tab');
      if (await preview.evaluate((node) => node === document.activeElement)) {
        break;
      }
    }
    await expect(preview).toBeFocused();

    const before = await preview.evaluate((node) => node.scrollLeft);
    await page.keyboard.press('ArrowRight');
    await expect
      .poll(() => preview.evaluate((node) => node.scrollLeft))
      .toBeGreaterThan(before);
  });
});

test.describe('Error summary', () => {
  test('its buttons are at least 24px high', async ({ page }) => {
    await page.goto('/submission-patterns');
    await page.getByRole('button', { name: 'Create account' }).click();

    const buttons = page
      .getByRole('status', { name: 'Submit was blocked by these errors' })
      .getByRole('button');
    await expect(buttons.first()).toBeVisible();

    for (const button of await buttons.all()) {
      const box = await button.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(24);
    }
  });
});
