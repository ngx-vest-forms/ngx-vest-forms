import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { EXAMPLE_ROUTES } from '../helpers/routes';
import {
  clickNext,
  expectWizardStep,
  fillValidStep1,
  fillValidStep2,
  goToProfileStep,
  STEP_HEADINGS,
} from '../helpers/wizard-helpers';

/** The theme tokens each colour must resolve to. */
const themes = [
  {
    colorScheme: 'light',
    accent: '--color-primary-600',
    surface: '--color-white',
    border: '--color-gray-200',
  },
  {
    colorScheme: 'dark',
    accent: '--color-primary-400',
    surface: '--color-gray-800',
    border: '--color-gray-700',
  },
] as const;

test.describe('Decoration', () => {
  for (const route of EXAMPLE_ROUTES) {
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
  }

  test('Composite Adapter has no blue accent', async ({ page }) => {
    await page.goto('/date-range-adapter');
    await page.getByRole('radio', { name: 'Composite Adapter' }).check();
    await expect(
      page.getByRole('heading', { name: 'Date Range (Composite Adapter)' })
    ).toBeVisible();

    expect(await blueAccents(page)).toEqual([]);
  });

  for (const { colorScheme, accent, surface, border } of themes) {
    test.describe(`${colorScheme} theme`, () => {
      test.use({ colorScheme });

      test('every form section has the neutral border and background', async ({
        page,
      }) => {
        await page.goto('/validation-config-demo');
        const sections = page.locator('main ngx-form-section > section');
        await expect(sections).toHaveCount(5);
        const [surfaceColor, borderColor] = [
          await tokenColor(page, surface),
          await tokenColor(page, border),
        ];
        expect(surfaceColor).not.toBe(borderColor);

        for (const section of await sections.all()) {
          await expect(section).toHaveCSS('background-color', surfaceColor);
          await expect(section).toHaveCSS('border-top-color', borderColor);
        }
      });

      test('the checked approach has the teal accent', async ({ page }) => {
        await page.goto('/date-range-adapter');
        const checked = page.getByRole('radio', { checked: true });

        await expectTealAccent(checked, accent);
      });

      test('steps 2 and 3 of the wizard have only the teal accent', async ({
        page,
      }) => {
        await page.goto('/wizard');
        await fillValidStep1(page);
        await goToProfileStep(page);
        expect(await blueAccents(page)).toEqual([]);
        const newsletter = page.getByLabel('Subscribe to Newsletter');
        await newsletter.check();
        await expectTealAccent(newsletter, accent);
        await newsletter.uncheck();

        await fillValidStep2(page);
        await clickNext(page);
        await expectWizardStep(page, 3, STEP_HEADINGS[3]);
        expect(await blueAccents(page)).toEqual([]);
        for (const name of [/accept.*terms/i, /accept.*privacy/i]) {
          const checkbox = page.getByLabel(name);
          await checkbox.check();
          await expectTealAccent(checkbox, accent);
        }
      });

      test('Reset and Add show a teal outline on keyboard focus', async ({
        page,
      }) => {
        await page.goto('/purchase');
        const outline = await tokenColor(page, accent);

        for (const name of ['Add', 'Reset']) {
          const button = page.getByRole('button', { name, exact: true });
          await button.focus();
          await expect(button).toHaveCSS('outline-style', 'solid');
          await expect(button).toHaveCSS('outline-width', '2px');
          await expect(button).toHaveCSS('outline-color', outline);
        }
      });
    });
  }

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
});

async function expectTealAccent(
  control: Locator,
  token: string
): Promise<void> {
  await expect(control).toBeChecked();
  await expect(control).toHaveCSS(
    'accent-color',
    await tokenColor(control.page(), token)
  );
}

/** The computed colour of a theme token, as the browser writes it. */
function tokenColor(page: Page, token: string): Promise<string> {
  return page.evaluate((name) => {
    const value = getComputedStyle(document.documentElement)
      .getPropertyValue(name)
      .trim();
    if (!value) throw new Error(`The theme has no ${name}.`);
    const probe = document.createElement('div');
    probe.style.color = value;
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, token);
}

/** Class lists with a blue utility, outside an info alert. */
function blueAccents(page: Page): Promise<string[]> {
  return page
    .getByRole('main')
    .locator('[class]')
    .evaluateAll((elements) =>
      elements
        .filter((element) => !element.closest('[data-tone="info"]'))
        .map((element) => element.getAttribute('class') ?? '')
        .filter((classes) => /(?:blue|sky|indigo)-\d/.test(classes))
    );
}
