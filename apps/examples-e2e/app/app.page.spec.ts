import { expect, test } from '../fixtures';

test.describe('App Shell', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('opens the Starter Form by default', async ({ page }) => {
    await expect(page).toHaveURL(/\/starter$/);
    await expect(page).toHaveTitle('Starter Contact Form | ngx-vest-forms');
    await expect(
      page.getByRole('navigation', { name: 'Demo navigation' })
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /skip to main content/i })
    ).toBeAttached();
  });

  test('the skip link moves focus to the content of the current page', async ({
    page,
  }) => {
    await page.goto('/purchase');
    const skipLink = page.getByRole('link', { name: 'Skip to main content' });
    await skipLink.focus();
    await skipLink.press('Enter');

    await expect(page.getByRole('main')).toBeFocused();
    await expect(page).toHaveURL(/\/purchase$/);
  });

  test('the skip link does not leave the heading under the mobile header', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/purchase');
    const skipLink = page.getByRole('link', { name: 'Skip to main content' });
    await skipLink.focus();
    await skipLink.press('Enter');

    await expect(page.getByRole('main')).toBeFocused();
    const header = await page.getByRole('banner').boundingBox();
    const heading = await page.getByRole('heading', { level: 1 }).boundingBox();
    expect(heading?.y).toBeGreaterThanOrEqual(
      (header?.y ?? 0) + (header?.height ?? Infinity)
    );
  });

  test('opens each example with its heading, tab title, and Form State panel', async ({
    page,
  }) => {
    const links = page
      .getByRole('navigation', { name: 'Demo navigation' })
      .getByRole('link');
    const main = page.getByRole('main');
    const heading = main.getByRole('heading', { level: 1 });
    await expect(links.first()).toBeVisible();
    const hrefs = await links.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href'))
    );

    for (const [index, href] of hrefs.entries()) {
      await test.step(`Open ${href}`, async () => {
        const link = links.nth(index);
        await link.click();
        await expect(page).toHaveURL((url) => url.pathname === href);
        await expect(link).toHaveAttribute('aria-current', 'page');
        await expect(heading).toBeVisible();
        await expect(page).toHaveTitle(
          `${await heading.innerText()} | ngx-vest-forms`
        );
        await expect(
          main.getByRole('heading', { name: 'Form State', exact: true })
        ).toBeVisible();
        await expect(
          main.getByRole('heading', { name: 'Form Value', exact: true })
        ).toBeVisible();

        // One h1, then no jump of more than one level.
        const levels = await main
          .getByRole('heading')
          .evaluateAll((elements) =>
            elements.map((element) => Number(element.tagName.slice(1)))
          );
        expect(levels.filter((level) => level === 1)).toHaveLength(1);
        expect(
          levels.filter((level, at) => level > (levels[at - 1] ?? 0) + 1)
        ).toEqual([]);
      });
    }
  });
});
