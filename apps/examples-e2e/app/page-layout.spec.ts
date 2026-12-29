import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import {
  clickNext,
  expectWizardStep,
  fillValidStep1,
  fillValidStep2,
  goToProfileStep,
  STEP_HEADINGS,
} from '../helpers/wizard-helpers';

const REPO_URL =
  'https://github.com/ngx-vest-forms/ngx-vest-forms/blob/master/';
const MIN_TEXT_INPUT_WIDTH = 140;

/** Every example page; long code names and wide groups can push one wide. */
const routes = [
  '/starter',
  '/validation-config-demo',
  '/display-modes-demo',
  '/business-hours',
  '/async-username',
  '/business-policy',
  '/conditional-structure',
  '/native-schema-demo',
  '/zod-schema-demo',
  '/date-range-adapter',
  '/complex-nested',
  '/custom-controls',
  '/signal-forms-interop',
  '/accessible-wrapper',
  '/purchase',
  '/submission-patterns',
  '/auto-save-demo',
  '/wizard',
];

test.describe('Page layout', () => {
  for (const route of routes) {
    test(`${route} shows its first field on a 1280px screen, with Form State beside the form`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(route);

      await expectFirstFieldInView(page);
      await expectTextInputsWideEnough(page);
      const { form, formState } = await formAndFormState(page);
      expect(formState.left).toBeGreaterThanOrEqual(form.right);
      expect(formState.top).toBeLessThan(form.bottom);
      expect(form.width).toBeGreaterThan(formState.width);
    });

    test(`${route} fits a 390px screen, with Form State below the form`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route);

      await expectFirstFieldInView(page);
      await expectTextInputsWideEnough(page);
      const { form, formState } = await formAndFormState(page);
      expect(formState.top).toBeGreaterThanOrEqual(form.bottom);

      expect(await sidewaysOverflow(page)).toBe(0);
    });

    test(`${route} reflows on a 320px screen`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(route);
      await expect(page.locator('form').first()).toBeVisible();

      expect(await sidewaysOverflow(page)).toBe(0);
    });

    test(`${route} has a Reset button and no blue accent`, async ({ page }) => {
      await page.goto(route);

      await expect(
        page
          .getByRole('main')
          .locator('form')
          .getByRole('button', { name: 'Reset', exact: true })
      ).toBeVisible();
      expect(await blueAccents(page)).toEqual([]);
    });

    test(`${route} links to source files that exist`, async ({ page }) => {
      await page.goto(route);
      const links = page
        .getByRole('list', { name: 'View source' })
        .getByRole('link');
      // The Starter template is inline in its component.
      const targets =
        route === '/starter'
          ? [/component/i, /suite/i]
          : [/template/i, /component/i, /suite/i];
      for (const target of targets) {
        await expect(links.filter({ hasText: target }).first()).toBeVisible();
      }

      const hrefs = await links.evaluateAll((elements) =>
        elements.map((element) => element.getAttribute('href') ?? '')
      );
      expect(new Set(hrefs).size).toBe(hrefs.length);
      const repoRoot = join(test.info().config.rootDir, '../..');
      for (const href of hrefs) {
        expect(href.startsWith(REPO_URL), href).toBe(true);
        const file = join(repoRoot, href.slice(REPO_URL.length));
        expect(existsSync(file), file).toBe(true);
      }
    });
  }

  test('Composite Adapter has no blue accent', async ({ page }) => {
    await page.goto('/date-range-adapter');
    await page.getByRole('radio', { name: 'Composite Adapter' }).check();
    await expect(
      page.getByRole('heading', { name: 'Date Range (Composite Adapter)' })
    ).toBeVisible();

    expect(await blueAccents(page)).toEqual([]);
  });

  test('steps 2 and 3 of the wizard have no blue accent', async ({ page }) => {
    await page.goto('/wizard');
    await fillValidStep1(page);
    await goToProfileStep(page);
    expect(await blueAccents(page)).toEqual([]);

    await fillValidStep2(page);
    await clickNext(page);
    await expectWizardStep(page, 3, STEP_HEADINGS[3]);
    expect(await blueAccents(page)).toEqual([]);
  });

  test('the sections of a form share one tone', async ({ page }) => {
    await page.goto('/validation-config-demo');
    const sections = page.locator('main ngx-form-section > section');
    await expect(sections).toHaveCount(5);

    const tones = await sections.evaluateAll((elements) =>
      elements.map((element) => {
        const { backgroundColor, borderColor } = getComputedStyle(element);
        return `${backgroundColor} ${borderColor}`;
      })
    );
    expect(new Set(tones).size).toBe(1);
  });

  test('the navigation badges only the demo to start with', async ({
    page,
  }) => {
    await page.goto('/starter');
    const navigation = page.getByRole('navigation', {
      name: 'Demo navigation',
    });

    await expect(navigation.getByText('Start', { exact: true })).toHaveCount(1);
    await expect(navigation.getByText('New', { exact: true })).toHaveCount(0);
  });

  // The open app sidebar appears at 1024px and narrows the page.
  test('a wider screen never moves Form State back below the form', async ({
    page,
  }) => {
    await page.goto('/purchase');
    const beside: boolean[] = [];
    for (const width of [900, 1000, 1023, 1024, 1040, 1100, 1184, 1240, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expectTextInputsWideEnough(page);
      const { form, formState } = await formAndFormState(page);
      beside.push(formState.left >= form.right);
    }

    expect(beside.at(-1)).toBe(true);
    expect(beside.lastIndexOf(false)).toBeLessThan(beside.indexOf(true));
  });

  test('Form State stays in view while a long form scrolls', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/purchase');
    const formState = page
      .getByRole('main')
      .getByRole('complementary', { name: 'Form State' });
    const heading = formState.getByRole('heading', { name: 'Form State' });
    await expect(heading).toBeInViewport();

    await page.getByLabel('City').focus();
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(400);
    await expect(heading).toBeInViewport({ ratio: 1 });

    // At the end of the form the column leaves with it, heading first.
    await page.getByRole('button', { name: 'Submit Order' }).focus();
    await expect(formState).toBeInViewport();
  });

  for (const [route, label, option] of [
    ['/validation-config-demo', 'Country', 'Select country...'],
    ['/business-policy', 'Account type', 'Select account type...'],
    ['/business-policy', 'Country', 'Select country...'],
  ] as const) {
    test(`${route} shows the placeholder of ${label}`, async ({ page }) => {
      await page.goto(route);

      await expect(page.getByLabel(label).locator('option:checked')).toHaveText(
        option
      );
    });
  }
});

/** Class lists with a blue utility, outside the info tone of an alert panel. */
function blueAccents(page: Page): Promise<string[]> {
  return page
    .getByRole('main')
    .locator('[class]')
    .evaluateAll((elements) =>
      elements
        .filter((element) => !element.closest('ngx-alert-panel'))
        .map((element) => element.getAttribute('class') ?? '')
        .filter((classes) => /(?:blue|sky|indigo)-\d/.test(classes))
    );
}

function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  );
}

async function expectFirstFieldInView(page: Page): Promise<void> {
  // Two demos start with a custom control, whose first focusable is a button.
  const field = page
    .getByRole('main')
    .locator('form')
    .first()
    .locator('input, select, textarea, button')
    .filter({ visible: true })
    .first();
  await expect(field).toBeInViewport({ ratio: 1 });
}

async function expectTextInputsWideEnough(page: Page): Promise<void> {
  const inputs = page
    .getByRole('main')
    .locator('input:not([type=checkbox], [type=radio]), textarea')
    .filter({ visible: true });
  await expect(inputs.first()).toBeVisible();
  const widths = await inputs.evaluateAll((elements) =>
    elements.map((element) => ({
      field: element.id || element.getAttribute('name'),
      width: element.getBoundingClientRect().width,
    }))
  );
  expect(
    widths.filter(({ width }) => width < MIN_TEXT_INPUT_WIDTH)
  ).toHaveLength(0);
}

/** Boxes of the form and the Form State card, which follows it in the DOM. */
async function formAndFormState(
  page: Page
): Promise<{ form: DOMRect; formState: DOMRect }> {
  const formState = page
    .getByRole('main')
    .getByRole('complementary', { name: 'Form State' });
  await expect(formState).toBeVisible();

  return formState.evaluate((panel) => {
    const form = document.querySelector('main form');
    if (!form) throw new Error('The page has no form.');
    const follows =
      form.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING;
    if (!follows) throw new Error('Form State comes before the form.');
    return {
      form: form.getBoundingClientRect().toJSON(),
      formState: panel.getBoundingClientRect().toJSON(),
    };
  });
}
