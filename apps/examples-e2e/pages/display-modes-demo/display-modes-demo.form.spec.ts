import { expect, test } from '../../fixtures';

test.describe('Display Modes Demo Form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/display-modes-demo');
    await expect(
      page.getByRole('heading', { name: /display modes demo/i, level: 1 })
    ).toBeVisible();
  });

  test('should show always-mode error immediately on pristine field', async ({
    page,
  }) => {
    const alwaysError = page.getByLabel(/username \(always mode\)/i);

    await expect(alwaysError).toHaveAttribute('aria-invalid', 'true');
    await expect(
      page
        .locator('form')
        .getByRole('status')
        .filter({
          hasText: /username is required/i,
        })
    ).toHaveCount(1);
  });

  test('should use the token-provided error mode for wrappers without overrides', async ({
    page,
  }) => {
    const tokenDefaultError = page.getByLabel(
      /username \(token default error\)/i
    );
    const tokenDefaultWrapper = tokenDefaultError.locator(
      'xpath=ancestor::ngx-control-wrapper[1]'
    );

    await tokenDefaultError.focus();
    await tokenDefaultError.blur();

    await expect(
      tokenDefaultWrapper.getByRole('status').filter({
        hasText: /username is required/i,
      })
    ).toHaveCount(0);

    await page
      .getByRole('button', { name: /programmatically submit demo form/i })
      .click();

    await expect(
      tokenDefaultWrapper.getByRole('status').filter({
        hasText: /username is required/i,
      })
    ).toHaveCount(1);
  });

  test('should show invalid submit feedback from the settled submit', async ({
    page,
  }) => {
    await page.getByRole('button', { name: /^save usernames$/i }).click();

    await expect(page.getByText('Form not submitted')).toBeVisible();
    await expect(page.getByText('Form submitted')).toHaveCount(0);
  });

  test('should show invalid submit feedback from the programmatic submit', async ({
    page,
  }) => {
    await page
      .getByRole('button', { name: /programmatically submit demo form/i })
      .click();

    await expect(page.getByText('Form not submitted')).toBeVisible();
    await expect(page.getByText('Form submitted')).toHaveCount(0);
  });

  test('should show success feedback once the four required fields are filled', async ({
    page,
  }) => {
    // Warnings never block the submit; only the four error fields gate it.
    await page.locator('#tokenDefaultError').fill('ada');
    await page.locator('#alwaysError').fill('ada');
    await page.locator('#dirtyError').fill('ada');
    await page.locator('#submitError').fill('ada');

    await page.getByRole('button', { name: /^save usernames$/i }).click();

    await expect(page.getByText('Form submitted')).toBeVisible();
    await expect(page.getByText('Form not submitted')).toHaveCount(0);
  });

  test('should show on-dirty error after typing in dirty error field', async ({
    page,
  }) => {
    const dirtyError = page.getByLabel(/username \(on-dirty mode\)/i);
    const dirtyWrapper = dirtyError.locator(
      'xpath=ancestor::ngx-control-wrapper[1]'
    );

    await dirtyError.fill('a');
    await dirtyError.fill('');
    await dirtyError.blur();

    await expect(
      dirtyWrapper.getByRole('status').filter({
        hasText: /username is required/i,
      })
    ).toHaveCount(1);
    await expect(dirtyError).toHaveAttribute('aria-invalid', 'true');
  });

  test('should show on-submit error after programmatic parent submission', async ({
    page,
  }) => {
    const submitError = page.getByLabel(/username \(on-submit mode\)/i);
    const submitErrorWrapper = submitError.locator(
      'xpath=ancestor::ngx-control-wrapper[1]'
    );

    await submitError.focus();
    await submitError.blur();

    await expect(
      submitErrorWrapper.getByRole('status').filter({
        hasText: /username is required/i,
      })
    ).toHaveCount(0);

    await page
      .getByRole('button', { name: /programmatically submit demo form/i })
      .click();

    await expect(
      submitErrorWrapper.getByRole('status').filter({
        hasText: /username is required/i,
      })
    ).toHaveCount(1);
    await expect(submitError).toHaveAttribute('aria-invalid', 'true');
  });

  test('should show always warning for short value', async ({ page }) => {
    const alwaysWarning = page.getByLabel(/username \(always warning\)/i);
    const alwaysWarningWrapper = alwaysWarning.locator(
      'xpath=ancestor::ngx-control-wrapper[1]'
    );

    await alwaysWarning.fill('abc');
    await alwaysWarning.blur();

    await expect(
      alwaysWarningWrapper.getByRole('status').filter({
        hasText: /username should be at least 5 characters/i,
      })
    ).toHaveCount(1);
  });

  test('should use the token-provided warning mode for wrappers without overrides', async ({
    page,
  }) => {
    const tokenDefaultWarning = page.getByLabel(
      /username \(token default warning\)/i
    );
    const tokenDefaultWrapper = tokenDefaultWarning.locator(
      'xpath=ancestor::ngx-control-wrapper[1]'
    );

    await tokenDefaultWarning.fill('abc');

    await expect(
      tokenDefaultWrapper.getByRole('status').filter({
        hasText: /username should be at least 5 characters/i,
      })
    ).toHaveCount(0);

    await tokenDefaultWarning.blur();

    await expect(
      tokenDefaultWrapper.getByRole('status').filter({
        hasText: /username should be at least 5 characters/i,
      })
    ).toHaveCount(1);
  });

  test('should show on-dirty warning after typing in dirty warning field', async ({
    page,
  }) => {
    const dirtyWarning = page.getByLabel(/username \(on-dirty warning\)/i);
    const dirtyWarningWrapper = dirtyWarning.locator(
      'xpath=ancestor::ngx-control-wrapper[1]'
    );

    await dirtyWarning.fill('abc');

    await expect(
      dirtyWarningWrapper.getByRole('status').filter({
        hasText: /username should be at least 5 characters/i,
      })
    ).toHaveCount(1);
  });

  test('should show on-touch warning only after blur for touch warning field', async ({
    page,
  }) => {
    const touchWarning = page.getByLabel(/username \(on-touch warning\)/i);
    const touchWarningWrapper = touchWarning.locator(
      'xpath=ancestor::ngx-control-wrapper[1]'
    );

    await touchWarning.fill('abc');
    await expect(
      touchWarningWrapper.getByRole('status').filter({
        hasText: /username should be at least 5 characters/i,
      })
    ).toHaveCount(0);

    await touchWarning.blur();

    await expect(
      touchWarningWrapper.getByRole('status').filter({
        hasText: /username should be at least 5 characters/i,
      })
    ).toHaveCount(1);
  });
});
