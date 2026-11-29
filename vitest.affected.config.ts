/// <reference types="vitest" />
import { defineConfig, mergeConfig } from 'vitest/config';
import baseConfig from './vitest.config';

/**
 * Config for `pnpm test:affected` (`vitest run --since-last-run`).
 *
 * The regular `test` target goes through the `@angular/build:unit-test`
 * builder, which injects Angular's own TestBed initialization. A direct
 * `vitest run` does not get that, so this config adds a setup file that
 * initializes the TestBed itself.
 */
export default defineConfig((env) =>
  mergeConfig(baseConfig(env), {
    test: {
      setupFiles: ['packages/ngx-vest-forms/src/test-setup.direct.ts'],
      // Playwright e2e specs are not unit tests; the `e2e` target runs them.
      exclude: ['**/examples-e2e/**'],
    },
  })
);
