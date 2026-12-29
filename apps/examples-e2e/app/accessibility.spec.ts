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
  test('the keyboard reaches each named preview', async ({ page }) => {
    await page.goto('/conditional-structure');
    const formValue = page.getByRole('region', { name: 'Form Value' });
    const payload = page.getByRole('region', { name: 'Payload preview' });
    await expect(formValue).toBeVisible();
    await expect(payload).toBeVisible();

    for (const preview of [formValue, payload]) {
      await expect(preview).toHaveAttribute('tabindex', '0');
    }

    // The sidebar and theme switch come first, so allow plenty of presses.
    for (let presses = 0; presses < 60; presses++) {
      await page.keyboard.press('Tab');
      if (await formValue.evaluate((node) => node === document.activeElement)) {
        break;
      }
    }
    await expect(formValue).toBeFocused();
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
