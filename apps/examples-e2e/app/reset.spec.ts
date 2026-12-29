import { expect, test } from '../fixtures';

/**
 * Reset after a failed submit gives back an empty form without errors. The
 * other pages with a Reset button cover this in their own spec.
 */
const cases: { route: string; submit: RegExp; field: string; value: string }[] =
  [
    {
      route: '/accessible-wrapper',
      submit: /save preferences/i,
      field: 'Preferred name',
      value: 'Ada',
    },
    {
      route: '/business-policy',
      submit: /submit application/i,
      field: 'Legal name',
      value: 'Acme',
    },
    {
      route: '/complex-nested',
      submit: /register team/i,
      field: 'Company name',
      value: 'Acme',
    },
    {
      route: '/conditional-structure',
      submit: /save delivery plan/i,
      field: 'Contact name',
      value: 'Ada',
    },
    {
      route: '/signal-forms-interop',
      submit: /book seats/i,
      field: 'Seats',
      value: '4',
    },
  ];

test.describe('Reset after a failed submit', () => {
  for (const { route, submit, field, value } of cases) {
    test(`${route} clears the values and the errors`, async ({ page }) => {
      await page.goto(route);
      const form = page.locator('form');
      const input = form.getByLabel(field, { exact: true });
      const invalidFields = form.locator('[aria-invalid="true"]');
      const reset = form.getByRole('button', { name: /^reset/i });

      await form.getByRole('button', { name: submit }).click();
      await expect(input).toHaveAttribute('aria-invalid', 'true');

      await reset.click();
      await expect(invalidFields).toHaveCount(0);

      await input.fill(value);
      await reset.click();
      await expect(input).toHaveValue('');
      await expect(invalidFields).toHaveCount(0);
    });
  }
});
