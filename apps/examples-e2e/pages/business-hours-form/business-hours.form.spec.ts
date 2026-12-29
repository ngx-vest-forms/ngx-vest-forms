import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures';
import {
  expectFieldHasError,
  expectFieldValid,
  fillAndBlur,
  navigateToBusinessHoursForm,
  typeAndBlur,
} from '../../helpers/form-helpers';

function digitsToMaskedTime(value: string): string {
  // Expect 4 digits: HHMM -> HH:MM
  if (!/^\d{4}$/.test(value)) return value;
  return `${value.slice(0, 2)}:${value.slice(2, 4)}`;
}

function selectAllShortcut(): string {
  return process.platform === 'darwin' ? 'Meta+A' : 'Control+A';
}

/**
 * Helper to wait for the add form to be ready for new input.
 * After adding a slot, Angular clears the addValue inputs via unidirectional flow.
 * This helper waits for those inputs to be cleared before filling them again.
 */
async function waitForAddFormReady(
  fromTime: ReturnType<Page['locator']>,
  toTime: ReturnType<Page['locator']>
): Promise<void> {
  // Wait for both inputs to be cleared (empty value)
  await expect(fromTime).toHaveValue('');
  await expect(toTime).toHaveValue('');
}

/**
 * Helper to fill a masked time input.
 * The ngx-mask directive requires specific input handling.
 * This helper clears the input first, then types the value sequentially
 * to ensure the mask processes each character correctly.
 */
async function fillMaskedTimeInput(
  input: ReturnType<Page['locator']>,
  value: string
): Promise<void> {
  await input.focus();

  // Clearing masked inputs with keyboard shortcuts tends to be more reliable
  // than programmatic value setting.
  await input.press(selectAllShortcut());
  await input.press('Backspace');

  await input.pressSequentially(value, { delay: 50 });
  await input.blur();

  // Ensure the mask actually processed the input.
  await expect(input).toHaveValue(digitsToMaskedTime(value));
}

/**
 * Helper to add a time slot (fill inputs and click Add button).
 * Uses sequential key presses for reliable input handling with ngx-mask.
 */
async function addTimeSlot(
  page: Page,
  fromValue: string,
  toValue: string
): Promise<void> {
  const fromTime = getAddFromTime(page);
  const toTime = getAddToTime(page);
  const addButton = getAddButton(page);

  await fillMaskedTimeInput(fromTime, fromValue);
  await fillMaskedTimeInput(toTime, toValue);

  // The Add button is disabled until the unidirectional model sync completes.
  await expect(addButton).toBeEnabled();
  await addButton.click();
}

async function readJsonPanel(page: Page) {
  const pre = page
    .locator('ngx-json-preview')
    .filter({ has: page.getByRole('heading', { name: 'Form Value' }) })
    .locator('pre');
  const text = await pre.innerText();
  return JSON.parse(text) as Record<string, unknown>;
}

function normalizeTime(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value.replace(':', '');
}

function readBusinessHoursValues(
  formValue: Record<string, unknown>
): Array<Record<string, unknown>> | [] {
  const businessHours = formValue['businessHours'];
  if (!businessHours || typeof businessHours !== 'object') return [];

  const values = (businessHours as Record<string, unknown>)['values'];
  if (!values) return [];
  if (Array.isArray(values)) return values;
  if (typeof values === 'object') return Object.values(values);
  return [];
}

function getAddFromTime(page: Page) {
  return page.locator('#business-hours-add-from');
}

function getAddToTime(page: Page) {
  return page.locator('#business-hours-add-to');
}

function getAddButton(page: Page) {
  return page.getByRole('button', { name: /^Add$/i });
}

function getRemoveButtons(page: Page) {
  return page.getByRole('button', {
    name: /remove business hour slot/i,
  });
}

function getRootFormError(page: Page) {
  return page
    .locator('form')
    .getByText('There should be no overlap between business hours', {
      exact: true,
    });
}

test.describe('Business Hours Form', () => {
  test.beforeEach(async ({ page }) => {
    await navigateToBusinessHoursForm(page);
  });

  test.describe('ROOT_FORM Array Validation', () => {
    test('should show the ROOT_FORM error after an empty submit, not on load', async ({
      page,
    }) => {
      const status = page.locator('form').getByRole('status');
      const error = status.getByText(
        'You should have at least one business hour',
        { exact: true }
      );

      // An invalid form proves that the suite has already run.
      await expect(page.locator('form')).toHaveClass(/ng-invalid/);
      await expect(error).toHaveCount(0);

      await page.getByRole('button', { name: 'Save hours' }).click();
      await expect(error).toBeVisible();

      await page.getByRole('button', { name: 'Reset' }).click();
      await expect(error).toHaveCount(0);
    });

    test('should confirm a valid submit', async ({ page }) => {
      await addTimeSlot(page, '0900', '1700');
      await waitForAddFormReady(getAddFromTime(page), getAddToTime(page));
      await page.getByRole('button', { name: 'Save hours' }).click();

      await expect(
        page
          .locator('form')
          .getByRole('status')
          .filter({ hasText: 'Business hours saved' })
      ).toBeVisible();
    });

    test('should clear ROOT_FORM error when a valid business hour is added', async ({
      page,
    }) => {
      await test.step('Add valid business hour', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);

        await fillAndBlur(fromTime, '0900');
        await fillAndBlur(toTime, '1700');

        await getAddButton(page).click();

        await expect(
          page
            .locator('form')
            .getByText('You should have at least one business hour', {
              exact: true,
            })
        ).not.toBeVisible();

        // Verify the business hour was added successfully
        // Check that the form value now contains the added business hour
        await expect
          .poll(async () =>
            normalizeTime(
              readBusinessHoursValues(await readJsonPanel(page))[0]?.['from']
            )
          )
          .toBe('0900');
        await expect
          .poll(async () =>
            normalizeTime(
              readBusinessHoursValues(await readJsonPanel(page))[0]?.['to']
            )
          )
          .toBe('1700');
      });
    });
  });

  test.describe('Layout', () => {
    for (const width of [390, 820, 1280, 1440]) {
      test(`should give the time inputs room at ${width}px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 900 });

        for (const input of [getAddFromTime(page), getAddToTime(page)]) {
          const box = await input.boundingBox();
          // Room for "00:00" and the padding of the input.
          expect(box?.width).toBeGreaterThanOrEqual(80);
        }
      });
    }
  });

  test.describe('Time Field Validation', () => {
    test('should not show addValue errors when empty', async ({ page }) => {
      await test.step('Focus and blur without input', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);

        await fromTime.focus();
        await fromTime.blur();
        await toTime.focus();
        await toTime.blur();

        // addValue fields should remain valid when untouched/empty
        await expectFieldValid(fromTime);
        await expectFieldValid(toTime);
      });
    });

    test('should require the missing pair field when only one addValue time is provided', async ({
      page,
    }) => {
      await test.step('Fill only from time and verify to time becomes required', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);

        await fillAndBlur(fromTime, '0900');
        await toTime.focus();
        await toTime.blur();

        await expectFieldHasError(toTime, /required/i);
      });

      await test.step('Fill only to time and verify the add row stays incomplete', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);
        const addButton = getAddButton(page);

        await fillAndBlur(fromTime, '');
        await fillAndBlur(toTime, '1700');
        await fromTime.focus();
        await fromTime.blur();

        await expect(addButton).toBeDisabled();
        await expect(fromTime).toHaveValue('');
      });
    });

    test('should clear error when "to" time is corrected to be after "from" time', async ({
      page,
    }) => {
      await test.step('Fix time order', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);
        const addButton = getAddButton(page);

        await typeAndBlur(fromTime, '1700');
        await typeAndBlur(toTime, '0900');
        await expect(addButton).toBeDisabled();

        await typeAndBlur(toTime, '1800');
        await expect(addButton).toBeEnabled();
      });
    });

    test('should associate addValue cross-field message via aria-describedby', async ({
      page,
    }) => {
      await test.step('Trigger addValue cross-field error and verify group describedby target', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);

        await typeAndBlur(fromTime, '1700');
        await typeAndBlur(toTime, '0900');

        const addValueGroupFieldset = page.getByRole('group', {
          name: /add new business hour slot/i,
        });
        await expect(addValueGroupFieldset).toHaveAttribute(
          'aria-describedby',
          /\S+/
        );
        // Accessible-description computation skips ids that resolve to no
        // element, so the per-id check below is what catches a dangling id.
        await expect(addValueGroupFieldset).toHaveAccessibleDescription(
          /From time should be earlier than to time/
        );
        const describedByIds = (
          (await addValueGroupFieldset.getAttribute('aria-describedby')) ?? ''
        )
          .split(/\s+/)
          .filter(Boolean);
        for (const id of describedByIds) {
          await expect(page.locator(`[id="${id}"]`)).toBeAttached();
        }
      });
    });
  });

  test.describe('Multiple Time Slots Validation', () => {
    test('should add multiple valid time slots', async ({ page }) => {
      await test.step('Add two valid, non-overlapping time slots', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);
        const valuesGroup = page.locator('[ngModelGroup="values"]');

        // Add first slot
        await addTimeSlot(page, '0900', '1200');

        await expect(valuesGroup.locator('input[name="from"]')).toHaveCount(1);

        // Wait for add form to be ready (inputs cleared by Angular)
        await waitForAddFormReady(fromTime, toTime);

        // Add second slot
        await addTimeSlot(page, '1300', '1700');

        await expect(valuesGroup.locator('input[name="from"]')).toHaveCount(2);

        // The group names count from 1, like the remove buttons inside them.
        for (const slot of [1, 2]) {
          await expect(
            page
              .getByRole('group', {
                name: `Business hour slot ${slot}`,
                exact: true,
              })
              .getByRole('button', {
                name: `Remove business hour slot ${slot}`,
              })
          ).toBeVisible();
        }

        await expect
          .poll(async () =>
            normalizeTime(
              readBusinessHoursValues(await readJsonPanel(page))[0]?.['from']
            )
          )
          .toBe('0900');
        await expect
          .poll(async () =>
            normalizeTime(
              readBusinessHoursValues(await readJsonPanel(page))[1]?.['from']
            )
          )
          .toBe('1300');
      });
    });

    test('should clear overlap error when overlapping slot is removed', async ({
      page,
    }) => {
      await test.step('Add overlapping slots, then remove one', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);
        const valuesGroup = page.locator('[ngModelGroup="values"]');

        // Add first slot
        await addTimeSlot(page, '0900', '1200');

        await expect(valuesGroup.locator('input[name="from"]')).toHaveCount(1);

        // Wait for add form to be ready (inputs cleared by Angular)
        await waitForAddFormReady(fromTime, toTime);

        // Add overlapping slot
        await addTimeSlot(page, '1100', '1400');

        await expect(valuesGroup.locator('input[name="from"]')).toHaveCount(2);

        const removeButtons = getRemoveButtons(page);
        await expect(removeButtons).toHaveCount(2);

        await expect(getRootFormError(page)).toBeVisible();

        // Remove the second slot
        await removeButtons.nth(1).click();

        await expect(valuesGroup.locator('input[name="from"]')).toHaveCount(1);
        await expect(getRootFormError(page)).not.toBeVisible();
        // The last slot went, so focus moves to the previous slot's Remove.
        await expect(removeButtons.first()).toBeFocused();
        await expect(
          page.getByText('Business hour slot 2 removed')
        ).toBeAttached();
      });
    });

    test('should validate each added slot individually', async ({ page }) => {
      await test.step('Add slot with invalid time format', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);
        const addButton = getAddButton(page);

        // Add slot with valid times
        await fillAndBlur(fromTime, '0900');
        await fillAndBlur(toTime, '1200');
        await addButton.click();

        // Edit the added slot to have invalid format
        const firstSlotFrom = page
          .locator('[ngModelGroup="values"]')
          .locator('input[name="from"]')
          .first();
        await fillAndBlur(firstSlotFrom, '2500');

        await expectFieldHasError(firstSlotFrom, 'Should be a valid time');
      });
    });
  });

  test.describe('Edit Business Hour', () => {
    test('should allow editing existing business hours', async ({ page }) => {
      await test.step('Add a business hour and edit it', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);
        const addButton = getAddButton(page);

        await fillAndBlur(fromTime, '0900');
        await fillAndBlur(toTime, '1200');
        await addButton.click();

        // Edit the added slot
        const valuesGroup = page.locator('[ngModelGroup="values"]');
        const firstSlotFrom = valuesGroup.locator('input[name="from"]').first();
        const firstSlotTo = valuesGroup.locator('input[name="to"]').first();

        await fillAndBlur(firstSlotFrom, '1000');
        await fillAndBlur(firstSlotTo, '1300');

        await expect(firstSlotFrom).toHaveValue('10:00');
        await expect(firstSlotTo).toHaveValue('13:00');
      });
    });
  });

  test.describe('Remove Business Hour', () => {
    test('should remove business hour and revalidate form', async ({
      page,
    }) => {
      await test.step('Add two business hours and remove one', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);
        const addButton = getAddButton(page);

        // Add first slot
        await fillAndBlur(fromTime, '0900');
        await fillAndBlur(toTime, '1200');
        await addButton.click();

        // Add second slot
        await fillAndBlur(fromTime, '1300');
        await fillAndBlur(toTime, '1700');
        await addButton.click();

        const removeButtons = getRemoveButtons(page);
        await expect(removeButtons).toHaveCount(2);
        await removeButtons.first().click();

        // Wait for form value to update after removal
        await expect
          .poll(async () => {
            const formValue = await readJsonPanel(page);
            const businessHours = formValue['businessHours'];
            if (!businessHours || typeof businessHours !== 'object') {
              return null;
            }

            const values = (businessHours as Record<string, unknown>)['values'];
            if (!values || typeof values !== 'object') {
              return null;
            }

            const first = (values as Record<string, unknown>)['0'];
            if (!first || typeof first !== 'object') {
              return null;
            }

            return normalizeTime((first as Record<string, unknown>)['from']);
          })
          .toBe('1300');
      });
    });

    test('should show ROOT_FORM error if all business hours are removed', async ({
      page,
    }) => {
      await test.step('Add and then remove all business hours', async () => {
        const fromTime = getAddFromTime(page);
        const toTime = getAddToTime(page);
        const addButton = getAddButton(page);

        await fillAndBlur(fromTime, '0900');
        await fillAndBlur(toTime, '1200');
        await addButton.click();

        const removeButtons = getRemoveButtons(page);
        await expect(removeButtons).toHaveCount(1);
        await removeButtons.first().click();

        await expect(
          page
            .locator('form')
            .getByText('You should have at least one business hour', {
              exact: true,
            })
        ).toBeVisible();
      });
    });
  });

  test.describe('Form State Display', () => {
    // FIXME: Requirements list wording doesn't match test expectations
    test('should display validation requirements list', async ({ page }) => {
      await test.step('Verify validation requirements are listed', async () => {
        await expect(
          page.getByText(/at least one entry is required/i)
        ).toBeVisible();
        await expect(
          page.getByText(/"to" time must be later than the "from" time/i)
        ).toBeVisible();
        await expect(
          page.getByText(/no two ranges may overlap/i)
        ).toBeVisible();
      });
    });
  });
});
