import { expect, test as base, type ConsoleMessage } from '@playwright/test';

/**
 * Every spec imports `test` and `expect` from this module, never `test` from
 * `@playwright/test`. The auto fixture below fails a test when the browser logs
 * an ngx-vest-forms diagnostic (`[NGX-001]`..`[NGX-111]`, see
 * `packages/ngx-vest-forms/src/lib/errors/error-catalog.ts`) that the test does
 * not allow. A lint rule in `oxlint.config.ts` enforces the import rule.
 */

/** A diagnostic code that a test accepts on purpose, with the reason. */
export type AllowedNgxDiagnostic = {
  /** For example `NGX-103`. */
  readonly code: string;
  /** Why this page shows the diagnostic on purpose. */
  readonly reason: string;
};

type NgxDiagnosticOptions = {
  /**
   * Diagnostic codes this test or describe block expects. Set it with
   * `test.use({ allowedNgxDiagnostics: [{ code: 'NGX-103', reason: '...' }] })`.
   */
  allowedNgxDiagnostics: readonly AllowedNgxDiagnostic[];
};

type NgxDiagnosticFixtures = {
  /** Auto fixture: records `[NGX-nnn]` console messages and fails on unexpected ones. */
  ngxDiagnostics: undefined;
};

const NGX_DIAGNOSTIC_CODE = /\[(NGX-\d{3})\]/;

function assertValidAllowances(allowed: readonly AllowedNgxDiagnostic[]): void {
  for (const { code, reason } of allowed) {
    if (!/^NGX-\d{3}$/.test(code)) {
      throw new Error(
        `allowedNgxDiagnostics: "${code}" is not a diagnostic code like "NGX-103".`
      );
    }
    if (reason.trim() === '') {
      throw new Error(
        `allowedNgxDiagnostics: state why ${code} is expected on this page.`
      );
    }
  }
}

function formatUnexpected(records: readonly NgxRecord[]): string {
  const lines = records.map(
    ({ text, count }) =>
      `  ${count > 1 ? `(x${count}) ` : ''}${text.replace(/\n/g, '\n    ')}`
  );
  const codes = [...new Set(records.map((record) => record.code))];
  const allowance = codes
    .map((code) => `{ code: '${code}', reason: '<why the page shows it>' }`)
    .join(', ');
  return [
    'The browser logged ngx-vest-forms diagnostics that this test does not allow:',
    ...lines,
    'Fix the page, or allow the code in this test with a reason:',
    `  test.use({ allowedNgxDiagnostics: [${allowance}] });`,
  ].join('\n');
}

type NgxRecord = { code: string; text: string; count: number };

export const test = base.extend<NgxDiagnosticFixtures & NgxDiagnosticOptions>({
  allowedNgxDiagnostics: [[], { option: true }],

  ngxDiagnostics: [
    async ({ context, allowedNgxDiagnostics }, use) => {
      assertValidAllowances(allowedNgxDiagnostics);

      const records = new Map<string, NgxRecord>();
      const onConsole = (message: ConsoleMessage): void => {
        const text = message.text();
        const code = NGX_DIAGNOSTIC_CODE.exec(text)?.[1];
        if (!code) {
          return;
        }
        const known = records.get(text);
        if (known) {
          known.count += 1;
        } else {
          records.set(text, { code, text, count: 1 });
        }
      };

      // The context sees every page of the test, including popups.
      context.on('console', onConsole);
      await use(undefined);
      context.off('console', onConsole);

      const allowedCodes = new Set(
        allowedNgxDiagnostics.map(({ code }) => code)
      );
      const unexpected = [...records.values()].filter(
        ({ code }) => !allowedCodes.has(code)
      );
      if (unexpected.length > 0) {
        throw new Error(formatUnexpected(unexpected));
      }
    },
    { auto: true },
  ],
});

export { expect };
