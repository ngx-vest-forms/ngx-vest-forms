import { defineConfig } from 'oxlint';

// NOTE: `options.typeAware` enables the type-aware rules, which the
// `tsrs` package runs (see
// https://oxc.rs/docs/guide/usage/linter/type-aware). Type checking
// itself stays tsc's responsibility; `typeCheck` is intentionally NOT
// enabled so oxlint does not become a second, noisy type checker. With
// it on, spec files report missing Vitest globals (`expect`, `vi`).
//
// The type-aware `no-unsafe-*` family and the assertion rules are set
// to `warn` here: this workspace allows `any` in utility and test code
// (`no-explicit-any` was already a warning under the previous eslint
// config), so they surface findings without blocking. Non-spec library
// source already has none for four of them, so an override near the end
// of this file sets those to `error` there. Ratchet the rest once the
// findings are worked off.
const LIBRARY_TEST_GLOBS = [
  '**/*.spec.ts',
  '**/*.stories.ts',
  '**/testing/**/*.ts',
];

// Restrictions for the consumer apps. Each entry says how to fix the import.
const CONSUMER_IMPORT_RESTRICTIONS = {
  patterns: [
    {
      group: ['ngx-vest-forms/**'],
      message:
        "Import from the Stable Import Path 'ngx-vest-forms' only. Subpaths such as 'ngx-vest-forms/internal' are not public API. If a consumer needs the symbol, export it from packages/ngx-vest-forms/src/public-api.ts.",
    },
    {
      group: ['**/packages/ngx-vest-forms/**'],
      message:
        "Do not import library source paths. Import from the Stable Import Path 'ngx-vest-forms' instead.",
    },
  ],
};

export default defineConfig({
  plugins: [
    'typescript',
    'unicorn',
    'oxc',
    'import',
    'promise',
    'node',
    'vitest',
  ],
  categories: {
    correctness: 'error',
    suspicious: 'error',
    pedantic: 'warn',
    perf: 'warn',
    // `style` intentionally off — oxfmt owns formatting concerns.
    // `restriction` intentionally off — opt into individual restriction
    // rules below instead of enabling the category wholesale.
  },
  options: {
    typeAware: true,
  },
  env: {
    browser: true,
    node: true,
    es2024: true,
  },
  globals: {
    ngDevMode: 'readonly',
  },
  ignorePatterns: [
    '.angular',
    '.nx',
    '.worktrees',
    '.agents',
    '.claude',
    '.github',
    '**/dist',
    '**/tmp',
    '**/node_modules',
    '**/coverage',
    'playwright-report',
    'test-results',
  ],
  rules: {
    // Keep the errors previously supplied by ESLint's recommended and
    // TypeScript strict and stylistic presets outside the default categories.
    'no-case-declarations': 'error',
    'no-empty': 'error',
    'no-fallthrough': 'error',
    'no-prototype-builtins': 'error',
    'no-regex-spaces': 'error',
    'no-useless-assignment': 'error',
    'no-var': 'error',
    'prefer-const': 'error',
    'prefer-rest-params': 'error',
    'prefer-spread': 'error',
    'no-array-constructor': 'error',
    'no-empty-function': 'error',
    'typescript/ban-ts-comment': ['error', { minimumDescriptionLength: 10 }],
    'typescript/no-dynamic-delete': 'error',
    'typescript/no-empty-object-type': 'error',
    'typescript/no-invalid-void-type': 'error',
    'typescript/no-namespace': 'error',
    'typescript/no-require-imports': 'error',
    'typescript/prefer-literal-enum-member': 'error',
    'typescript/unified-signatures': 'error',
    'typescript/adjacent-overload-signatures': 'error',
    'typescript/array-type': ['error', { default: 'array-simple' }],
    'typescript/ban-tslint-comment': 'error',
    'typescript/class-literal-property-style': 'error',
    'typescript/consistent-generic-constructors': 'error',
    'typescript/consistent-indexed-object-style': ['error', 'record'],
    'typescript/consistent-type-assertions': 'error',
    'typescript/consistent-type-definitions': ['error', 'type'],
    'typescript/no-inferrable-types': 'error',
    'typescript/prefer-for-of': 'error',
    'typescript/prefer-function-type': 'error',
    'typescript/explicit-member-accessibility': [
      'error',
      { accessibility: 'no-public' },
    ],

    // Opt-ins from the `restriction` category (kept off as a whole).
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-non-null-assertion': 'warn',

    // Never enforced under the previous eslint config; high churn for
    // no behavioral gain in this codebase.
    'require-unicode-regexp': 'off',
    'no-underscore-dangle': 'off', // flags Zod's public `_def` field
    'import/no-unassigned-import': 'off', // side-effect imports (styles, zone.js)
    'typescript/no-generated-empty-object-type': 'warn',
    'no-inline-comments': 'off',
    'max-lines-per-function': 'off',
    'typescript/prefer-readonly-parameter-types': 'off',
    'typescript/strict-boolean-expressions': 'off',
    'typescript/strict-void-return': 'off',
    'no-await-in-loop': 'off', // e2e steps are sequential by design
    'vitest/no-conditional-in-test': 'off', // branched table-driven specs
    'vitest/require-mock-type-parameters': 'off',
    'unicorn/consistent-function-scoping': 'warn',
    'unicorn/no-array-sort': 'warn',

    // With `verbatimModuleSyntax`, an import is kept exactly as written:
    // a value import of something used only as a type stays a runtime
    // import, and `import { type X }` leaves a side-effect `import {}`.
    // Classes Angular needs at runtime (DI tokens, decorator metadata,
    // `viewChild()` locators, `instanceof`) are value usages, so the rule
    // keeps them as value imports.
    'typescript/consistent-type-imports': [
      'error',
      { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
    ],
    'typescript/no-import-type-side-effects': 'error',

    // Type-aware families: warn in production code (see header note).
    'typescript/no-unsafe-call': 'warn',
    'typescript/no-unsafe-member-access': 'warn',
    'typescript/no-unsafe-assignment': 'warn',
    'typescript/no-unsafe-return': 'warn',
    'typescript/no-unsafe-argument': 'warn',
    'typescript/no-unsafe-type-assertion': 'warn',
    'typescript/no-unnecessary-type-assertion': 'warn',
    'typescript/no-unnecessary-type-conversion': 'warn',
    'typescript/no-unnecessary-type-parameters': 'warn',
    'typescript/no-unnecessary-type-arguments': 'warn',
    'typescript/restrict-template-expressions': 'warn',
    'typescript/no-base-to-string': 'warn',
    'typescript/no-redundant-type-constituents': 'warn',
    'typescript/no-deprecated': 'warn',
    // Enabled by type-aware tsrs, but tsgolint does not know this rule name
    // yet, so configuring it hard-errors the lint run.
    'typescript/no-unsafe-class-instance-assignment': 'off',
  },
  overrides: [
    {
      files: ['apps/examples/**/*.ts'],
      rules: {
        'typescript/explicit-member-accessibility': 'off',
        'typescript/consistent-indexed-object-style': 'off',
      },
    },
    {
      files: LIBRARY_TEST_GLOBS,
      rules: {
        'no-empty-function': 'off',
        'typescript/array-type': 'off',
        'typescript/consistent-indexed-object-style': 'off',
        'typescript/consistent-type-definitions': 'off',
        'typescript/no-inferrable-types': 'off',
      },
    },
    {
      // Test files — match the leniency of the previous eslint config.
      files: [
        '**/*.spec.ts',
        '**/*.stories.ts',
        '**/testing/**/*.ts',
        'apps/examples-e2e/**',
      ],
      rules: {
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/no-non-null-assertion': 'off',
        '@typescript-eslint/no-unused-vars': 'off',
        'typescript/no-unsafe-call': 'off',
        'typescript/no-unsafe-member-access': 'off',
        'typescript/no-unsafe-assignment': 'off',
        'typescript/no-unsafe-return': 'off',
        'typescript/no-unsafe-argument': 'off',
        'typescript/no-unsafe-type-assertion': 'off',
        'typescript/no-unnecessary-type-assertion': 'off',
        'typescript/unbound-method': 'off',
        'typescript/await-thenable': 'warn',
        'no-shadow': 'warn',
        'unicorn/no-thenable': 'off',
        'unicorn/no-useless-spread': 'warn',
        'import/no-unassigned-import': 'off',
        'vitest/no-focused-tests': 'error',
        'vitest/no-identical-title': 'error',
        'vitest/valid-expect': 'error',
        'vitest/no-conditional-expect': 'error',
        'vitest/expect-expect': [
          'error',
          { assertFunctionNames: ['expect', 'assert', 'expectTypeOf'] },
        ],
        'vitest/no-disabled-tests': 'error',
        'vitest/warn-todo': 'off',
        'typescript/no-extraneous-class': 'off', // fixture classes with statics
        'typescript/no-floating-promises': 'warn',
        'promise/no-callback-in-promise': 'warn',
      },
    },
    {
      // Non-spec library source: the type-safety rules that are `warn`
      // elsewhere have no findings here, so they block the build. The
      // spec/story/testing globs are excluded, so the test override above
      // is unaffected, and the examples app stays at `warn`.
      files: ['packages/ngx-vest-forms/src/**/*.ts'],
      excludeFiles: LIBRARY_TEST_GLOBS,
      rules: {
        '@typescript-eslint/no-explicit-any': 'error',
        '@typescript-eslint/no-non-null-assertion': 'error',
        'typescript/no-unsafe-call': 'error',
        'typescript/no-unsafe-member-access': 'error',
        'typescript/switch-exhaustiveness-check': 'error',
        // Library code stays silent; the dev-guarded loggers in
        // `error-catalog.ts` are the one exception (next override).
        'no-console': 'error',
        // Timers go through `scheduleTimeout`, which clears them on
        // destroy. The two files that own timers are allowed below.
        'no-restricted-globals': [
          'error',
          {
            name: 'setTimeout',
            message:
              'Use scheduleTimeout from utils/destroy-scheduler.ts so the timer is cleared on destroy.',
          },
          {
            name: 'setInterval',
            message:
              'Do not poll in library code. If a timer is unavoidable, use scheduleTimeout from utils/destroy-scheduler.ts.',
          },
        ],
      },
    },
    {
      // The shared loggers are the only library code that may print.
      files: ['packages/ngx-vest-forms/src/lib/errors/error-catalog.ts'],
      rules: { 'no-console': 'off' },
    },
    {
      // `scheduleTimeout` wraps `setTimeout`; the pending-state helpers own
      // their debounce and minimum-display timers.
      files: [
        'packages/ngx-vest-forms/src/lib/utils/destroy-scheduler.ts',
        'packages/ngx-vest-forms/src/lib/utils/pending-state.utils.ts',
      ],
      rules: { 'no-restricted-globals': 'off' },
    },
    {
      // The consumers (Examples App and Examples E2E App) use the library only
      // through the Stable Import Path. Relative and deep paths into the
      // library source are not public API.
      files: ['apps/examples/**/*.ts', 'apps/examples-e2e/**/*.ts'],
      rules: {
        'no-restricted-imports': ['error', CONSUMER_IMPORT_RESTRICTIONS],
      },
    },
    {
      // `test` from `apps/examples-e2e/fixtures.ts` fails a test on an
      // unexpected `[NGX-nnn]` diagnostic. Playwright's own `test` skips that.
      // This entry replaces the consumer entry above for these files, so it
      // repeats the consumer restrictions.
      files: ['apps/examples-e2e/**/*.spec.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {
                name: '@playwright/test',
                importNames: ['test'],
                message:
                  'Import test from the fixtures.ts of apps/examples-e2e, so an unexpected NGX diagnostic fails the test.',
              },
            ],
            patterns: CONSUMER_IMPORT_RESTRICTIONS.patterns,
          },
        ],
      },
    },
    {
      // Library utilities are the bottom layer: they must not depend on the
      // directives or components built on top of them.
      files: ['packages/ngx-vest-forms/src/lib/utils/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: ['**/directives', '**/directives/**'],
                message:
                  'A utility must not import a directive. Move the shared type or helper into utils/, and let the directive import it from there.',
              },
              {
                group: ['**/components', '**/components/**'],
                message:
                  'A utility must not import a component. Move the shared type or helper into utils/, and let the component import it from there.',
              },
            ],
          },
        ],
      },
    },
    {
      // Library source has no import cycle. Type-only imports count too
      // (the default skips them), so a shared type lives in the lower module.
      files: ['packages/ngx-vest-forms/src/**/*.ts'],
      rules: { 'import/no-cycle': ['error', { ignoreTypes: false }] },
    },
  ],
});
