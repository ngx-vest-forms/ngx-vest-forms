import { expect, test } from '../fixtures';

/**
 * Reset after a failed submit gives back an empty form without errors. The
 * other pages with a Reset button cover this in their own spec.
 */
const cases: {
  route: string;
  submit: RegExp;
  field: string;
  value: string;
  /** The page shows a "Form not submitted" panel after a failed submit. */
  outcomePanel?: boolean;
}[] = [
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
  {
    route: '/native-schema-demo',
    submit: /save profile/i,
    field: 'First Name',
    value: 'Ada',
    outcomePanel: true,
  },
  {
    route: '/zod-schema-demo',
    submit: /save profile/i,
    field: 'First Name',
    value: 'Ada',
    outcomePanel: true,
  },
];

test.describe('Reset after a failed submit', () => {
  for (const { route, submit, field, value, outcomePanel } of cases) {
    test(`${route} clears the values and the errors`, async ({ page }) => {
      await page.goto(route);
      const form = page.locator('form');
      const input = form.getByLabel(field, { exact: true });
      const invalidFields = form.locator('[aria-invalid="true"]');
      const reset = form.getByRole('button', { name: /^reset/i });

      await form.getByRole('button', { name: submit }).click();
      await expect(input).toHaveAttribute('aria-invalid', 'true');
      const outcome = page.getByText('Form not submitted');
      await expect(outcome).toHaveCount(outcomePanel ? 1 : 0);

      await reset.click();
      await expect(invalidFields).toHaveCount(0);
      // The outcome panel of the failed submit goes away with the errors.
      await expect(outcome).toHaveCount(0);

      await input.fill(value);
      await reset.click();
      await expect(input).toHaveValue('');
      await expect(invalidFields).toHaveCount(0);
    });
  }
});

/**
 * Display Modes cannot join the cases above: its `always` field is invalid
 * before any input, so Reset must bring that initial state back.
 */
test('/display-modes-demo Reset restores the initial state', async ({
  page,
}) => {
  await page.goto('/display-modes-demo');
  const form = page.locator('form');
  const submitError = form.getByLabel('Username (On-Submit Mode)');
  const alwaysError = form.getByLabel('Username (Always Mode)');
  const reset = form.getByRole('button', { name: 'Reset' });
  const outcome = page.getByText('Form not submitted');

  await form.getByRole('button', { name: 'Save usernames' }).click();
  await expect(submitError).toHaveAttribute('aria-invalid', 'true');
  await expect(outcome).toBeVisible();

  await reset.click();
  await expect(submitError).not.toHaveAttribute('aria-invalid', 'true');
  await expect(outcome).toHaveCount(0);
  await expect(alwaysError).toHaveAttribute('aria-invalid', 'true');
  await expect(form.locator('[aria-invalid="true"]')).toHaveCount(1);

  await alwaysError.fill('Ada');
  await reset.click();
  await expect(alwaysError).toHaveValue('');
  await expect(alwaysError).toHaveAttribute('aria-invalid', 'true');
});
