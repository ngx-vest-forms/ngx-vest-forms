import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../fixtures';

const REQUIRED = 'Username is required';
const TOO_SHORT = 'Username should be at least 5 characters';

/** What the user does, in this order, until the message shows. */
const steps = ['load', 'change', 'blur', 'submit'] as const;
type Step = (typeof steps)[number];

type ModeCase = readonly [mode: string, showsAt: Step, description: string];

const errorModes: readonly ModeCase[] = [
  [
    'on-blur-or-submit',
    'blur',
    'Default. The error shows after you leave the field or submit.',
  ],
  ['on-submit', 'submit', 'The error shows only after you submit.'],
  [
    'on-dirty',
    'change',
    'The error shows while you type, or after you leave the field or submit.',
  ],
  ['always', 'load', 'The error shows at once, before you touch the field.'],
];

const warningModes: readonly ModeCase[] = [
  // The check that starts with the field has finished, so this mode shows it.
  [
    'on-validated-or-touch',
    'load',
    'Default. The warning shows once validation has finished, or after you leave the field or submit.',
  ],
  [
    'on-touch',
    'blur',
    'The warning shows after you leave the field or submit.',
  ],
  [
    'on-dirty',
    'change',
    'The warning shows while you type, or after you leave the field or submit.',
  ],
  ['always', 'load', 'The warning shows at once, before you touch the field.'],
];

test.describe('Display Modes Demo Form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/display-modes-demo');
    await expectFreshField(page);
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

  for (const [mode, showsAt, description] of errorModes) {
    test(`error mode ${mode} shows the error at ${showsAt}`, async ({
      page,
    }) => {
      await pickMode(errorPicker(page), mode, description);
      const username = usernameField(page);

      for (const step of steps) {
        if (step === 'change') {
          await username.pressSequentially('a');
          await username.press('Backspace');
          await expect(formValue(page)).toContainText('"username": ""');
          await expect(username).toHaveClass(/ng-invalid/);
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

      // Leaving the field without a change. Only on-submit ignores that.
      await reset(page);
      await expectError(page, mode === 'always');
      await username.press('Tab');
      await expect(formState(page).getByText(REQUIRED)).toBeVisible();
      await expectError(page, mode !== 'on-submit');

      // Enter submits without leaving the field, which every mode reacts to.
      await reset(page);
      await username.press('Enter');
      await expectError(page, true);
    });
  }

  for (const [mode, showsAt, description] of warningModes) {
    test(`warning mode ${mode} shows the warning at ${showsAt}`, async ({
      page,
    }) => {
      await pickMode(warningPicker(page), mode, description);
      const username = usernameField(page);

      for (const step of steps) {
        if (step === 'change') {
          await username.pressSequentially('abc');
          await expect(formValue(page)).toContainText('"username": "abc"');
          await expect(username).toHaveClass(/ng-valid/);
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

      // Leaving the field without a change shows the warning in every mode.
      await reset(page);
      await expectWarning(page, showsAt === 'load');
      await username.press('Tab');
      await expectWarning(page, true);

      await reset(page);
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
    await expectFreshField(page);
    await expectError(page, false);
    await expect(page.getByText('Form not submitted')).toHaveCount(0);

    await username.fill('abc');
    await expect(formValue(page)).toContainText('"username": "abc"');
    await warningPicker(page).selectOption('on-touch');
    await expect(username).toHaveValue('');
    await expect(formValue(page)).not.toContainText('username');
    await expectFreshField(page);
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

function formState(page: Page): Locator {
  return page
    .getByRole('main')
    .getByRole('complementary', { name: 'Form State' });
}

function formValue(page: Page): Locator {
  return formState(page).getByRole('region', { name: 'Form Value' });
}

/**
 * An untouched field whose first check has finished. A message that is absent
 * while the check runs proves nothing, so wait here before asserting that.
 *
 * Angular sets `ng-pending` on the input during the check. An empty username
 * gets `ng-invalid` only from the finished result, in the same render as the
 * messages. The Form State badge is no use: it says "Pristine" both before the
 * check starts and after it ends.
 */
async function expectFreshField(page: Page): Promise<void> {
  const username = usernameField(page);
  await expect(username).toHaveClass(/ng-untouched/);
  await expect(username).toHaveClass(/ng-pristine/);
  await expect(username).toHaveClass(/ng-invalid/);
}

/**
 * Picks a mode and waits until the field has restarted. The description changes
 * in the render that restarts the field, so the old result cannot pass for the
 * new one. The default mode needs no pick: the page starts in it.
 */
async function pickMode(
  picker: Locator,
  mode: string,
  description: string
): Promise<void> {
  if ((await picker.inputValue()) !== mode) {
    await picker.selectOption(mode);
  }
  await expect(picker).toHaveAccessibleDescription(
    new RegExp(`^${description}`)
  );
  await expectFreshField(picker.page());
}

async function reset(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Reset' }).click();
  await expectFreshField(page);
}

async function expectError(page: Page, shown: boolean): Promise<void> {
  await expectMessage(page, REQUIRED, shown);
  const field = expect(usernameField(page));
  await (shown ? field : field.not).toHaveAttribute('aria-invalid', 'true');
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
  const field = expect(usernameField(page));
  await (shown ? field : field.not).toHaveAccessibleDescription(
    new RegExp(message)
  );
}
