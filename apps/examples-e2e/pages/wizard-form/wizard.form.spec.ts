import { expect, test } from '../../fixtures';
import {
  expectFieldHasError,
  fillAndBlur,
  getMainContentSidebar,
} from '../../helpers/form-helpers';
import {
  clickNext,
  clickPrevious,
  clickSubmitAll,
  expectValidStep1,
  expectValidStep2,
  expectWizardStep,
  fillValidStep1,
  fillValidStep2,
  goToProfileStep,
  navigateToWizard,
  STEP_HEADINGS,
  waitForValidationsToSettle,
} from '../../helpers/wizard-helpers';

test.describe('Wizard Form - Multi-Form Validation', () => {
  test.beforeEach(async ({ page }) => {
    await navigateToWizard(page);
  });

  test.describe('Step 1: Account Information', () => {
    test('should validate required email field on blur', async ({ page }) => {
      await test.step('Focus and blur email field', async () => {
        const emailField = page.getByLabel(/email address/i);
        await emailField.focus();
        await emailField.blur();
        await expectFieldHasError(emailField, /required/i);
      });
    });

    test('should show validation errors when trying to proceed with invalid form', async ({
      page,
    }) => {
      await test.step('Click Save & Continue on empty form shows validation errors', async () => {
        const nextButton = page.getByRole('button', {
          name: /save & continue/i,
        });

        // Button is always enabled (a11y best practice)
        await expect(nextButton).toBeEnabled();

        // Click to trigger validation
        await nextButton.click();

        // Primary required fields should show errors
        // The confirm fields are required from the start; only their match
        // rules wait for two values.
        await expectFieldHasError(
          page.getByLabel(/confirm email/i),
          /confirm email is required/i
        );
        await expectFieldHasError(
          page.getByLabel('Confirm Password'),
          /confirm password is required/i
        );
        await expectFieldHasError(
          page.getByLabel(/email address/i),
          /required/i
        );
        await expectFieldHasError(
          page.getByLabel('Password', { exact: true }),
          /required/i
        );

        // Verify the account section has proper heading structure in accessibility tree
        const accountSection = page.getByRole('heading', {
          name: /step 1: account setup/i,
        });
        await expect(accountSection).toBeVisible();

        await expectWizardStep(page, 1, STEP_HEADINGS[1]);
      });

      await test.step('Fill email but not confirm, the confirm error stays', async () => {
        await fillAndBlur(
          page.getByLabel(/email address/i),
          'test@example.com'
        );

        const nextButton = page.getByRole('button', {
          name: /save & continue/i,
        });
        await nextButton.click();

        await expectFieldHasError(
          page.getByLabel(/confirm email/i),
          /confirm email is required/i
        );

        await expectWizardStep(page, 1, STEP_HEADINGS[1]);
      });
    });
  });

  test.describe('Step 2: Profile Information', () => {
    test.beforeEach(async ({ page }) => {
      // Navigate to step 2 by completing step 1
      await fillValidStep1(page);
      await goToProfileStep(page);
    });

    test('should validate required profile fields', async ({ page }) => {
      await test.step('Verify firstName and lastName show errors on blur', async () => {
        const firstName = page.getByLabel(/first name/i);
        const lastName = page.getByLabel(/last name/i);

        await firstName.focus();
        await firstName.blur();
        await expectFieldHasError(firstName, /required/i);

        await lastName.focus();
        await lastName.blur();
        await expectFieldHasError(lastName, /required/i);
      });

      await test.step('Verify phone number shows error on blur', async () => {
        const phone = page.getByLabel(/phone number/i);

        await phone.focus();
        await phone.blur();
        await expectFieldHasError(phone, /required/i);
      });

      await test.step('Verify date of birth shows error on blur', async () => {
        const dateOfBirth = page.getByLabel(/date of birth/i);

        await dateOfBirth.focus();
        await dateOfBirth.blur();
        await expectFieldHasError(dateOfBirth, /required/i);
      });
    });

    test('should focus first invalid field with configured helper options on step submit', async ({
      page,
    }) => {
      await test.step('Click Save & Continue on empty step 2 and focus first name', async () => {
        const nextButton = page.getByRole('button', {
          name: /save & continue/i,
        });
        const firstName = page.getByLabel(/first name/i);

        await nextButton.click();

        await expectWizardStep(page, 2, STEP_HEADINGS[2]);
        await expectFieldHasError(firstName, /required/i);
        await expect(firstName).toBeFocused();
      });
    });

    test('should validate conditional newsletter frequency', async ({
      page,
    }) => {
      await test.step('Newsletter frequency not required when checkbox unchecked', async () => {
        const newsletterCheckbox = page.getByLabel(/subscribe.*newsletter/i);
        const frequencyField = page.getByRole('combobox', {
          name: /newsletter frequency/i,
        });

        // Initially unchecked
        await expect(newsletterCheckbox).not.toBeChecked();

        // Frequency field should not be visible (conditionally rendered)
        await expect(frequencyField).toBeHidden();
      });

      await test.step('Newsletter frequency required when checkbox checked', async () => {
        const newsletterCheckbox = page.getByLabel(/subscribe.*newsletter/i);
        const frequencyField = page.getByRole('combobox', {
          name: /newsletter frequency/i,
        });

        // Check newsletter subscription
        await newsletterCheckbox.check();
        await expect(newsletterCheckbox).toBeChecked();

        // Frequency field should be visible and enabled
        await expect(frequencyField).toBeVisible();

        await frequencyField.focus();
        await frequencyField.blur();
        await expectFieldHasError(
          frequencyField,
          /newsletter frequency is required/i
        );
      });

      await test.step('Unchecking newsletter should hide frequency field', async () => {
        const newsletterCheckbox = page.getByLabel(/subscribe.*newsletter/i);
        const frequencyField = page.getByRole('combobox', {
          name: /newsletter frequency/i,
        });

        // Check then uncheck
        await newsletterCheckbox.check();
        await expect(frequencyField).toBeVisible();

        await newsletterCheckbox.uncheck();
        await expect(newsletterCheckbox).not.toBeChecked();
        await expect(frequencyField).toBeHidden();
      });
    });
  });

  test.describe('Step 3: Review & Confirmation', () => {
    test.beforeEach(async ({ page }) => {
      // Complete steps 1 and 2
      await fillValidStep1(page, {
        email: 'john@example.com',
        password: 'SecurePass123!',
      });

      await goToProfileStep(page);

      // Step 2: Fill all required fields
      await fillValidStep2(page);
      await expectValidStep2(page);

      // Note: Sidebar validity depends on validChange output timing which can lag behind
      // actual form validity. Field validity checks above confirm the form IS valid.

      await clickNext(page);

      // Verify we're on step 3 (with extended timeout for parallel test runs)
      await expectWizardStep(page, 3, STEP_HEADINGS[3]);
    });

    test('should display summary of previous steps', async ({ page }) => {
      await test.step('Verify step 1 data is summarized', async () => {
        // Look for email in summary (exact check depends on template)
        await expect(page.getByText(/john@example\.com/i)).toBeVisible();
      });
    });

    // This test is flaky in parallel execution due to navigation timing
    // Adding retry to handle occasional timeout in beforeEach setup
    test('should validate required terms and privacy checkboxes', async ({
      page,
    }) => {
      await test.step('Submit button is always enabled (a11y best practice)', async () => {
        const termsCheckbox = page.getByLabel(/accept.*terms/i);
        const privacyCheckbox = page.getByLabel(/accept.*privacy/i);

        await expect(termsCheckbox).not.toBeChecked();
        await expect(privacyCheckbox).not.toBeChecked();

        // Complete registration button is always enabled (not disabled based on validity)
        // This is a11y best practice: users can click to see validation errors
        const submitButton = page.getByRole('button', {
          name: /complete registration/i,
        });
        await expect(submitButton).toBeEnabled();
      });

      await test.step('Click Complete registration shows validation errors for unchecked fields', async () => {
        const submitButton = page.getByRole('button', {
          name: /complete registration/i,
        });
        await submitButton.click();

        await expect(
          page.getByText(/^complete all steps before submitting/i)
        ).toBeVisible();

        // Field-level validation errors should also appear (fields are now touched)
        await expect(
          page
            .locator('form')
            .getByText(/accept the terms of service to continue/i)
        ).toBeVisible();
        await expect(
          page
            .locator('form')
            .getByText(/accept the privacy policy to continue/i)
        ).toBeVisible();
      });

      await test.step('Check both checkboxes clears errors', async () => {
        const termsCheckbox = page.getByLabel(/accept.*terms/i);
        const privacyCheckbox = page.getByLabel(/accept.*privacy/i);

        await termsCheckbox.check();
        await privacyCheckbox.check();

        await expect(termsCheckbox).toBeChecked();
        await expect(privacyCheckbox).toBeChecked();

        // Validation errors should be gone
        await expect(
          page
            .locator('form')
            .getByText(/accept the terms of service to continue/i)
        ).not.toBeVisible();
        await expect(
          page
            .locator('form')
            .getByText(/accept the privacy policy to continue/i)
        ).not.toBeVisible();

        // Complete registration button remains enabled
        const submitButton = page.getByRole('button', {
          name: /complete registration/i,
        });
        await expect(submitButton).toBeEnabled();
      });
    });

    test('should allow editing previous steps via summary cards', async ({
      page,
    }) => {
      await test.step('Click edit link to go back to step 1', async () => {
        // The Account Details card is the first one on the review page
        // Use first() to avoid strict mode violation since both cards have Edit buttons
        const editAccountLink = page
          .getByRole('button', { name: /edit/i })
          .first();

        await editAccountLink.click();

        // Should navigate back to step 1
        await expect(
          page.getByRole('heading', { name: /step 1: account setup/i })
        ).toBeVisible();
      });
    });
  });

  test.describe('Final Submit - All Forms Validation', () => {
    test('CRITICAL: Complete registration triggers validation on ALL forms', async ({
      page,
    }) => {
      await test.step('Complete step 1 and step 2 fully, leave step 3 incomplete', async () => {
        await fillValidStep1(page);

        await goToProfileStep(page);

        await fillValidStep2(page);
        await expectValidStep2(page);

        await clickNext(page);

        await expectWizardStep(page, 3, STEP_HEADINGS[3]);

        // On step 3, check only terms (not privacy) - form is incomplete
        await page.getByLabel(/accept.*terms/i).check();
        // Leave privacy unchecked

        // Complete registration button is enabled (a11y: never disable based on validity)
        const submitButton = page.getByRole('button', {
          name: /complete registration/i,
        });
        await expect(submitButton).toBeEnabled();

        // Click submit to trigger validation
        await submitButton.click();

        // Should show error about incomplete steps
        await expect(
          page.getByText(/^complete all steps before submitting/i)
        ).toBeVisible();

        // Field-level validation error should appear for unchecked privacy checkbox
        await expect(
          page
            .locator('form')
            .getByText(/accept the privacy policy to continue/i)
        ).toBeVisible();
      });
    });

    test('CRITICAL: Complete registration with invalid step 1 navigates to step 1', async ({
      page,
    }) => {
      await test.step('Complete all steps, then break step 1, and submit', async () => {
        await fillValidStep1(page);

        // Verify all step 1 fields are valid before checking sidebar
        await expectValidStep1(page);

        await goToProfileStep(page);

        await fillValidStep2(page);

        // Verify all step 2 fields are valid before proceeding
        await expectValidStep2(page);

        // Note: Sidebar validity depends on validChange output timing which can lag behind
        // actual form validity. Field validity checks above confirm the form IS valid.
        await clickNext(page);

        // Wait for step 3 heading (with extended timeout for parallel test runs)
        await expectWizardStep(page, 3, STEP_HEADINGS[3], 20_000);

        // Fill step 3 completely
        await page.getByLabel(/accept.*terms/i).check();
        await page.getByLabel(/accept.*privacy/i).check();

        // Now go back to step 1 and break the email confirmation
        await clickPrevious(page);
        await expectWizardStep(page, 2, STEP_HEADINGS[2], 20_000);
        await clickPrevious(page);

        await expectWizardStep(page, 1, STEP_HEADINGS[1], 20_000);

        // Break email confirmation (mismatch)
        const emailField = page.getByLabel(/email address/i);
        await expect(emailField).toHaveValue('test@example.com');

        await fillAndBlur(
          page.getByLabel(/confirm email/i),
          'broken@example.com'
        );

        // Wait for validation to process the change
        await waitForValidationsToSettle(page);

        // Save & Continue button is always enabled (a11y)
        const nextButton = page.getByRole('button', {
          name: /save & continue/i,
        });
        await expect(nextButton).toBeEnabled();

        // Click to trigger validation - should show error
        await nextButton.click();

        // Wait for validation triggered by submit
        await waitForValidationsToSettle(page);

        // Confirm email mismatch should show user-visible error feedback
        const confirmEmail = page.getByLabel(/confirm email/i);
        await expect(confirmEmail).toBeVisible();
        await expect(
          page
            .locator('form')
            .getByText(/email addresses do not match/i)
            .first()
        ).toBeVisible();

        await expectWizardStep(page, 1, STEP_HEADINGS[1]);
      });
    });

    test('CRITICAL: Successful submission with all valid forms', async ({
      page,
    }) => {
      await test.step('Complete all steps and submit successfully', async () => {
        await fillValidStep1(page, {
          email: 'john@example.com',
          password: 'SecurePass123!',
        });

        // Verify all step 1 fields are valid before checking sidebar
        await expectValidStep1(page);

        await goToProfileStep(page);

        await fillValidStep2(page);

        // Verify all step 2 fields are valid before checking sidebar
        await expectValidStep2(page);

        // Note: Sidebar validity depends on validChange output timing which can lag behind
        // actual form validity. Field validity checks above confirm the form IS valid.
        await clickNext(page);

        // Wait for step 3 heading (with extended timeout for parallel test runs)
        await expectWizardStep(page, 3, STEP_HEADINGS[3]);

        // Step 3: Review
        await page.getByLabel(/accept.*terms/i).check();
        await page.getByLabel(/accept.*privacy/i).check();

        // Complete registration
        await clickSubmitAll(page);

        // Should show success message
        const successHeading = page.getByRole('heading', {
          name: /registration complete/i,
        });
        await expect(successHeading).toBeVisible({ timeout: 3000 }); // Wait for API simulation

        // "Complete registration" is gone; focus on the heading announces the result.
        await expect(successHeading).toBeFocused();

        // Every step was validated and submitted, so the sidebar must not
        // fall back to "Pristine" once the step forms are gone.
        await expect(
          getMainContentSidebar(page).locator('ngx-status-badge span').first()
        ).toHaveAttribute('aria-label', 'Valid');
      });

      await test.step('Start a new registration', async () => {
        await page
          .getByRole('button', { name: /start new registration/i })
          .click();

        // The pressed button is gone; focus lands on the step 1 heading.
        await expect(
          page.getByRole('heading', { name: STEP_HEADINGS[1], level: 2 })
        ).toBeFocused();
      });
    });

    test('Reset clears every step and returns to step 1', async ({ page }) => {
      const reset = page.getByRole('button', { name: 'Reset', exact: true });
      const step1Heading = page.getByRole('heading', {
        name: STEP_HEADINGS[1],
        level: 2,
      });
      const email = page.getByLabel(/email address/i);
      const newsletter = page.getByLabel('Subscribe to Newsletter');
      const frequency = page.getByLabel('Newsletter Frequency');
      const invalidFields = page.locator('form [aria-invalid="true"]');
      // One row per step; the overall badge has its own labels.
      const wizardState = page
        .locator('ngx-card')
        .filter({ has: page.getByRole('heading', { name: 'Wizard State' }) });
      const validSteps = wizardState.getByLabel('Valid', { exact: true });
      const invalidSteps = wizardState.getByLabel('Invalid', { exact: true });

      await test.step('On step 1, after a failed submit', async () => {
        await fillAndBlur(email, 'john@example.com');
        await clickNext(page);
        await expect(invalidFields).not.toHaveCount(0);

        // By keyboard, because a click does not focus a button in WebKit.
        await reset.press('Enter');

        await expect(email).toHaveValue('');
        await expect(invalidFields).toHaveCount(0);
        await expect(reset).toBeFocused();
      });

      await test.step('On step 2, with a newsletter frequency', async () => {
        await fillValidStep1(page);
        await goToProfileStep(page);
        await newsletter.check();
        await fillValidStep2(page);
        await frequency.selectOption('weekly');
        await expect(validSteps).toHaveCount(2);

        await reset.click();

        await expect(step1Heading).toBeFocused();
        await expect(email).toHaveValue('');
        await expect(invalidSteps).toHaveCount(3);
      });

      await test.step('Step 2 starts empty again', async () => {
        await fillValidStep1(page);
        await goToProfileStep(page);
        await expect(page.getByLabel(/first name/i)).toHaveValue('');
        await expect(invalidFields).toHaveCount(0);
        await expect(newsletter).not.toBeChecked();
        await newsletter.check();
        await expect(frequency).toHaveValue('');
        await newsletter.uncheck();
      });

      await test.step('On step 3, with every step valid', async () => {
        await fillValidStep2(page);
        await clickNext(page);
        await expectWizardStep(page, 3, STEP_HEADINGS[3]);
        await page.getByLabel(/accept.*terms/i).check();
        await page.getByLabel(/accept.*privacy/i).check();
        await expect(validSteps).toHaveCount(3);

        await reset.click();

        await expect(step1Heading).toBeFocused();
        await expect(email).toHaveValue('');
        await expect(invalidFields).toHaveCount(0);
        await expect(invalidSteps).toHaveCount(3);
      });

      await test.step('Step 3 starts empty again', async () => {
        await fillValidStep1(page);
        await goToProfileStep(page);
        await fillValidStep2(page);
        await clickNext(page);
        await expect(page.getByLabel(/accept.*terms/i)).not.toBeChecked();
        await expect(page.getByLabel(/accept.*privacy/i)).not.toBeChecked();
        await expect(validSteps).toHaveCount(2);
      });
    });

    test('Previous, Edit and Reset do nothing during the final submit', async ({
      page,
    }) => {
      await fillValidStep1(page);
      await goToProfileStep(page);
      await fillValidStep2(page);
      await clickNext(page);
      await expectWizardStep(page, 3, STEP_HEADINGS[3]);
      await page.getByLabel(/accept.*terms/i).check();
      await page.getByLabel(/accept.*privacy/i).check();
      const locked = [
        page.getByRole('button', { name: 'Previous' }),
        page.getByRole('button', { name: 'Edit Account Details' }),
        page.getByRole('button', { name: 'Edit Profile Details' }),
        page.getByRole('button', { name: 'Reset', exact: true }),
      ];

      // All clicks in one tick, so the buttons are not disabled yet.
      await page.locator('form').evaluate((form) => {
        const buttons = [...form.querySelectorAll('button')];
        const click = (label: string): void => {
          const button = buttons.find((candidate) =>
            candidate.textContent.includes(label)
          );
          if (!button) throw new Error(`No ${label} button.`);
          button.click();
        };
        for (const label of [
          'Complete registration',
          'Previous',
          'Edit',
          'Reset',
        ]) {
          click(label);
        }
      });

      await expect(page.getByRole('button', { name: 'Saving' })).toBeVisible();
      for (const button of locked) {
        await expect(button).toBeDisabled();
      }
      await expect(
        page.getByRole('heading', { name: STEP_HEADINGS[3] })
      ).toBeVisible();
      await expect(page.getByLabel(/accept.*terms/i)).toBeChecked();

      await expect(
        page.getByRole('heading', { name: /registration complete/i })
      ).toBeFocused();
    });

    test('CRITICAL: markAllAsTouched shows errors on all untouched fields', async ({
      page,
    }) => {
      await test.step('Navigate to step 2 and click Save & Continue to show all errors', async () => {
        await fillValidStep1(page);

        await goToProfileStep(page);

        // On Step 2: Touch firstName only, leave others untouched
        await fillAndBlur(page.getByLabel(/first name/i), 'John');

        // Save & Continue button is always enabled (a11y)
        const nextButton = page.getByRole('button', {
          name: /save & continue/i,
        });
        await expect(nextButton).toBeEnabled();

        // Click to trigger validation on ALL fields (markAllAsTouched)
        await nextButton.click();

        // All required fields should now show errors (even untouched ones)
        const lastName = page.getByLabel(/last name/i);
        await expectFieldHasError(lastName, /required/i);

        const phone = page.getByLabel(/phone number/i);
        await expectFieldHasError(phone, /required/i);

        const dateOfBirth = page.getByLabel(/date of birth/i);
        await expectFieldHasError(dateOfBirth, /required/i);
      });
    });
  });

  test.describe('Wizard Navigation & State Persistence', () => {
    test('should persist data when navigating back and forth', async ({
      page,
    }) => {
      await test.step('Fill step 1, navigate to step 2, go back, verify data persists', async () => {
        await fillValidStep1(page, {
          email: 'persist@example.com',
          password: 'Persist123!',
        });
        await expectValidStep1(page);

        // Wait for step 1 to be valid before navigating
        await waitForValidationsToSettle(page);

        await goToProfileStep(page);

        // Go back to step 1
        await clickPrevious(page);

        // Verify data is still there
        await expect(page.getByLabel(/email address/i)).toHaveValue(
          'persist@example.com'
        );
        await expect(page.getByLabel(/confirm email/i)).toHaveValue(
          'persist@example.com'
        );
      });
    });

    test('should track completed steps via step indicator UI', async ({
      page,
    }) => {
      await test.step('Complete step 1 and verify step indicator shows checkmark', async () => {
        // Fill and submit step 1
        await fillValidStep1(page);
        await goToProfileStep(page);

        // After navigating to step 2, step 1 should show completed state
        // The wizard-steps component shows a checkmark SVG for completed steps
        // and applies primary (teal) background color (bg-primary-600) to completed steps
        const step1Circle = page
          .locator('ngx-wizard-steps li')
          .first()
          .locator('span')
          .first();

        // Completed steps have bg-primary-600 class and show checkmark
        await expect(step1Circle).toHaveClass(/bg-primary-600/);
        await expect(step1Circle.locator('svg')).toBeVisible();
      });

      await test.step('Current step (step 2) has aria-current attribute', async () => {
        // The current step indicator exposes aria-current on the step list item.
        const step2Item = page.locator('ngx-wizard-steps li').nth(1);
        await expect(step2Item).toHaveAttribute('aria-current', 'step');
        await expect(step2Item).toContainText('Profile');
      });
    });
  });

  test.describe('Accessibility & ARIA', () => {
    test('should move focus to the step heading when the step changes', async ({
      page,
    }) => {
      await test.step('Continue from a valid step 1', async () => {
        await fillValidStep1(page);
        await goToProfileStep(page);
        await expect(
          page.getByRole('heading', { name: STEP_HEADINGS[2], level: 2 })
        ).toBeFocused();
      });

      await test.step('Go back with Previous', async () => {
        await clickPrevious(page);
        await expect(
          page.getByRole('heading', { name: STEP_HEADINGS[1], level: 2 })
        ).toBeFocused();
      });
    });

    test('should have proper ARIA attributes on form controls', async ({
      page,
    }) => {
      await test.step('Verify invalid fields have aria-invalid', async () => {
        const emailField = page.getByLabel(/email address/i);

        // Trigger validation
        await emailField.focus();
        await emailField.blur();

        // Should have aria-invalid after validation
        await expect(emailField).toHaveAttribute('aria-invalid', 'true', {
          timeout: 2000,
        });
      });
    });

    test('should have accessible wizard step indicators', async ({ page }) => {
      await test.step('Verify wizard steps have proper accessibility structure', async () => {
        // Verify the wizard steps navigation has proper list structure with readable labels.
        const wizardSteps = page.locator('ngx-wizard-steps nav');
        await expect(wizardSteps).toBeVisible();
        await expect(wizardSteps.locator('ol > li')).toHaveCount(3);
        await expect(wizardSteps.locator('ol > li').nth(0)).toContainText(
          'Account'
        );
        await expect(wizardSteps.locator('ol > li').nth(1)).toContainText(
          'Profile'
        );
        await expect(wizardSteps.locator('ol > li').nth(2)).toContainText(
          'Review'
        );
      });

      await test.step('Current step should have aria-current attribute', async () => {
        // The current step indicator should have aria-current="step"
        const currentStep = page.locator('[aria-current="step"]');
        await expect(currentStep).toBeVisible();
        await expect(currentStep).toContainText('Account');
      });
    });

    test('should show validation errors in accessible format', async ({
      page,
    }) => {
      await test.step('Submit empty form and verify error accessibility', async () => {
        // Click next to trigger validation on all fields
        await page.getByRole('button', { name: /save & continue/i }).click();

        await waitForValidationsToSettle(page, 5_000);

        // Verify email field has proper error structure
        const emailField = page.getByLabel(/email address/i);
        await expect(emailField).toHaveAttribute('aria-invalid', 'true');

        // Error should be associated via aria-describedby
        await expect(emailField).toHaveAttribute('aria-describedby', /\S/);
      });
    });
  });
});
