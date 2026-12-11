# E2E tests for the examples app

Playwright tests for the demo pages in `apps/examples`. Each demo page has its
own folder under `pages/`.

## Layout

```
pages/<page>/<page>.page.spec.ts       page-specific interactions
pages/<page>/<page>.form.spec.ts       form behaviour and validation
pages/<page>/<topic>.form.spec.ts      extra suites for a page, one file per topic
app/app.page.spec.ts                   app shell, navigation, shared Form State panels
helpers/form-helpers.ts                field, validation and navigation helpers
helpers/wizard-helpers.ts              wizard step helpers
```

The app shell test checks the heading, tab title, and Form State panel on every
route in the navigation. Use the form tests for field and submit behavior.

Naming rule: every test file ends in `*.spec.ts`. Playwright discovers only
`pages/**/*.spec.ts` and `app/**/*.spec.ts` (see `playwright.config.ts`), so a
file with any other name never runs.

## Running

Playwright's `webServer` runs `nx run examples:serve-static` on port 4400. That
target builds the app with the `development` configuration and serves the
output with `vite preview`. A static build starts faster than the dev server,
and `isDevMode()` stays on, so the ngx-vest-forms diagnostics still log.
Do not start it yourself.

Outside CI, Playwright reuses a server that already listens on port 4400, so
stop it after you change the app. Otherwise the tests run against the old build.

CI runs 3 workers (`ubuntu-latest` has 4 vCPUs). Tests must not share state.

```bash
# All browsers (chromium, firefox, webkit) via Nx
pnpm nx run examples-e2e:e2e

# One browser
pnpm nx run examples-e2e:e2e -- --project=chromium

# One file
pnpm nx run examples-e2e:e2e -- --project=chromium pages/purchase-form/purchase.form.spec.ts

# Flake check: repeat a file
pnpm nx run examples-e2e:e2e -- --project=chromium --repeat-each=5 pages/wizard-form/wizard.form.spec.ts
```

Retries: 0 locally, 2 on CI (`CI=true`). On CI `failOnFlakyTests` is on: a test
that passes only on a retry still fails the run (the retry keeps the trace in
the report). A flake is a defect to fix, not a pass.

Nx caches the e2e target, so re-running with unchanged inputs replays the
cached result. Pass `--skip-nx-cache` to force a real run.

The Nx Atomizer (one `e2e-ci--<spec path>` target per spec file) is off:
`ciTargetName` is `""` in the `@nx/playwright` plugin options in `nx.json`.
Nx runs those targets only with Nx Cloud, which this workspace does not use.
To turn it on, connect Nx Cloud and set `ciTargetName` to `e2e-ci`.

## NGX diagnostics

Import `test` and `expect` from `fixtures.ts`, never `test` from
`@playwright/test`. Lint fails when a spec imports `test` directly (the
`no-restricted-imports` override in `oxlint.config.ts`); type imports such as
`type Page` are fine.

The fixture's auto fixture records every `[NGX-nnn]` console message of the
test, on all pages of its context, and fails the test at the end when one was
not allowed. A wrong control `name` or a missing `vestFormsViewProviders` fails
here even when every assertion passes. Fix the page. When a page shows a
diagnostic on purpose, allow its code with a reason for one test, a describe
block or a file:

<!-- snippet-check: fragment option of the E2E test fixture; the fixture's own setup declares it -->
```ts
test.use({
  allowedNgxDiagnostics: [
    { code: 'NGX-107', reason: 'The demo shows a missing Dependent Field.' },
  ],
});
```

## Writing assertions

- Use web-first matchers (`toBeVisible`, `toHaveAttribute`,
  `toHaveAccessibleDescription`, `toBeChecked`, `toBeEnabled`). They retry
  until the condition holds, so do not add sleeps.
- Every assertion has to be able to fail. Do not guard an assertion with
  `if (element exists)`: assert that the element exists first.
- Use `pressSequentially` for real typing and `fill` only for date or
  non-text inputs. `type()` is deprecated.
- Wait for a condition the page exposes (for example `aria-busy`, a visible
  heading, or the expected error text), not for a fixed time.

## Helpers

- `expectFieldHasError(field, text?)` and `expectFieldValid(field)` wait for
  the Angular state (`ng-invalid`/`ng-valid`) and the error text.
- `fillAndBlur(field, value)` types a value and blurs the field.
- `waitForValidationToSettle(page)` waits until no field is busy.
- `getWarningElementFor(field, pattern)` returns the warning element for a field.

## Accessibility

Tests check `aria-invalid`, `aria-describedby`, and `aria-busy` where the page
sets them. `expectFieldHasError` and `expectFieldValid` assert `aria-invalid`
as a hard check; a missing or stale `aria-invalid` fails the test.

## Debugging

- `pnpm nx run examples-e2e:e2e -- --project=chromium --headed --workers=1`
- `pnpm exec playwright show-report` opens the HTML report with traces.
- Failed tests keep a screenshot and a video in `test-results/`.
