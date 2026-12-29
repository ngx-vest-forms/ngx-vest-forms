import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../fixtures';

const REQUIRED = 'Username is required';
const TOO_SHORT = 'Username should be at least 5 characters';

/** What the user does, in this order, until the message shows. */
const steps = ['load', 'change', 'blur', 'submit'] as const;
type Step = (typeof steps)[number];

const errorModes: readonly [mode: string, showsAt: Step][] = [
  ['on-blur-or-submit', 'blur'],
  ['on-submit', 'submit'],
  ['on-dirty', 'change'],
  ['always', 'load'],
];

const warningModes: readonly [mode: string, showsAt: Step][] = [
  // The form validates its fields when it loads, so this mode shows then.
  ['on-validated-or-touch', 'load'],
  ['on-touch', 'blur'],
  ['on-dirty', 'change'],
  ['always', 'load'],
];

test.describe('Display Modes Demo Form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/display-modes-demo');
    await expect(usernameField(page)).toBeVisible();
  });

  test('the pickers offer every mode and start at the defaults', async ({
    page,
  }) => {
    await expect(errorPicker(page)).toHaveValue('on-blur-or-submit');
    await expect(errorPicker(page).getByRole('option')).toHaveText(
      errorModes.map(([mode]) => mode)
    );
    await expect(warningPicker(page)).toHaveValue('on-validated-or-touch');
    await expect(warningPicker(page).getByRole('option')).toHaveText(
      warningModes.map(([mode]) => mode)
    );
  });

  for (const [mode, showsAt] of errorModes) {
    test(`error mode ${mode} shows the error at ${showsAt}`, async ({
      page,
    }) => {
      await errorPicker(page).selectOption(mode);
      const username = usernameField(page);

      for (const step of steps) {
        if (step === 'change') {
          await username.pressSequentially('a');
          await username.press('Backspace');
          await expect(formValue(page)).toContainText('"username": ""');
        } else if (step === 'blur') {
          await username.press('Tab');
          // Form State lists the error of a field once it is validated and
          // left, whatever the display mode.
          await expect(formState(page).getByText(REQUIRED)).toBeVisible();
        } else if (step === 'submit') {
          await saveButton(page).click();
          await expect(page.getByText('Form not submitted')).toBeVisible();
          await expect(username).toBeFocused();
        }
        await expectError(page, isShown(step, showsAt));
      }

      // Enter submits without leaving the field, which every mode reacts to.
      await resetButton(page).click();
      await expectError(page, mode === 'always');
      await username.press('Enter');
      await expectError(page, true);
    });
  }

  for (const [mode, showsAt] of warningModes) {
    test(`warning mode ${mode} shows the warning at ${showsAt}`, async ({
      page,
    }) => {
      await warningPicker(page).selectOption(mode);
      const username = usernameField(page);

      for (const step of steps) {
        if (step === 'change') {
          await username.pressSequentially('abc');
          await expect(formValue(page)).toContainText('"username": "abc"');
        } else if (step === 'blur') {
          await username.press('Tab');
          await expect(formState(page).getByText(TOO_SHORT)).toBeVisible();
        } else if (step === 'submit') {
          // A warning does not block the submit.
          await saveButton(page).click();
          await expect(page.getByText('Form submitted')).toBeVisible();
        }
        await expectWarning(page, isShown(step, showsAt));
      }
      await expectError(page, false);

      await resetButton(page).click();
      await expectWarning(page, showsAt === 'load');
      await username.press('Enter');
      await expectWarning(page, true);

      await username.fill('abcde');
      await expectWarning(page, false);
    });
  }

  test('changing a mode starts the field from the beginning', async ({
    page,
  }) => {
    const username = usernameField(page);
    await saveButton(page).click();
    await expectError(page, true);
    await expect(username).toBeFocused();

    await errorPicker(page).selectOption('on-dirty');
    await expectError(page, false);
    await expect(page.getByText('Form not submitted')).toHaveCount(0);
    await expect(errorPicker(page)).toHaveAccessibleDescription(
      /^The error shows while you type/
    );

    await username.fill('abc');
    await expect(formValue(page)).toContainText('"username": "abc"');
    await warningPicker(page).selectOption('on-touch');
    await expect(username).toHaveValue('');
    await expect(formValue(page)).not.toContainText('username');
    await expectWarning(page, false);
    // The other picker keeps its mode.
    await expect(errorPicker(page)).toHaveValue('on-dirty');
  });

  test('the keyboard operates the pickers', async ({ page }) => {
    await errorPicker(page).focus();
    await page.keyboard.press('a');
    await expect(errorPicker(page)).toHaveValue('always');
    await expect(errorPicker(page)).toBeFocused();
    await expectError(page, true);

    await page.keyboard.press('Tab');
    await expect(warningPicker(page)).toBeFocused();
    await page.keyboard.press('a');
    await expect(warningPicker(page)).toHaveValue('always');

    await page.keyboard.press('Tab');
    await expect(usernameField(page)).toBeFocused();
  });

  test('a button outside the form submits it', async ({ page }) => {
    await errorPicker(page).selectOption('on-submit');
    const submit = page.getByRole('button', {
      name: 'Programmatically submit demo form',
    });

    await submit.click();
    await expect(page.getByText('Form not submitted')).toBeVisible();
    await expectError(page, true);
    await expect(usernameField(page)).toBeFocused();

    await usernameField(page).fill('ada');
    await expect(page.getByText('Form not submitted')).toHaveCount(0);
    await submit.click();
    await expect(page.getByText('Form submitted')).toBeVisible();
    await expectError(page, false);
  });
});

function isShown(step: Step, showsAt: Step): boolean {
  return steps.indexOf(step) >= steps.indexOf(showsAt);
}

function errorPicker(page: Page): Locator {
  return page.getByLabel('Error display mode');
}

function warningPicker(page: Page): Locator {
  return page.getByLabel('Warning display mode');
}

function usernameField(page: Page): Locator {
  return page.getByRole('textbox', { name: 'Username' });
}

function saveButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Save username' });
}

function resetButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Reset' });
}

function formState(page: Page): Locator {
  return page
    .getByRole('main')
    .getByRole('complementary', { name: 'Form State' });
}

function formValue(page: Page): Locator {
  return formState(page).getByRole('region', { name: 'Form Value' });
}

async function expectError(page: Page, shown: boolean): Promise<void> {
  await expectMessage(page, REQUIRED, shown);
  const username = usernameField(page);
  if (shown) {
    await expect(username).toHaveAttribute('aria-invalid', 'true');
  } else {
    await expect(username).not.toHaveAttribute('aria-invalid', 'true');
  }
}

async function expectWarning(page: Page, shown: boolean): Promise<void> {
  await expectMessage(page, TOO_SHORT, shown);
}

/** The message shows in a status region and describes the field. */
async function expectMessage(
  page: Page,
  message: string,
  shown: boolean
): Promise<void> {
  await expect(
    page.locator('form').getByRole('status').filter({ hasText: message })
  ).toHaveCount(shown ? 1 : 0);
  const username = usernameField(page);
  if (shown) {
    await expect(username).toHaveAccessibleDescription(new RegExp(message));
  } else {
    await expect(username).not.toHaveAccessibleDescription(new RegExp(message));
  }
}
