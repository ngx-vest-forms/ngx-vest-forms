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

    // The preview follows the form, so the rest of the fields come first.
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

test.describe('Form State column', () => {
  test('the keyboard scrolls it and leaves it on a short screen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    await page.goto('/purchase');
    await page.getByRole('button', { name: 'Submit Order' }).click();
    // The async User ID check settles first; then the form focuses this field.
    await expect(page.getByLabel('Product')).toBeFocused();

    const column = page.getByRole('region', { name: 'Live form output' });
    await expect(column).toHaveAttribute('tabindex', '0');

    await page.getByRole('button', { name: 'Submit Order' }).focus();
    await page.keyboard.press('Tab');
    await expect(column).toBeFocused();

    await expect
      .poll(async () => {
        for (let presses = 0; presses < 8; presses++) {
          await page.keyboard.press('ArrowDown');
        }
        return column.evaluate(
          (node) => node.scrollHeight - node.clientHeight - node.scrollTop
        );
      })
      .toBeLessThanOrEqual(1);

    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('region', { name: 'Form Value' })
    ).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(column.locator(':focus')).toHaveCount(0);
    await expect(column).not.toBeFocused();
  });

  test('it is no tab stop when everything fits', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/starter');
    await expect(
      page.getByRole('complementary', { name: 'Form State' })
    ).toBeVisible();

    await expect(
      page.getByRole('region', { name: 'Live form output' })
    ).toHaveCount(0);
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
