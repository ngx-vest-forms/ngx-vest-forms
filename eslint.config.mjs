import angular from 'angular-eslint';
import { defineConfig } from 'eslint/config';

// Oxlint checks TypeScript and Vitest. Angular's processor extracts inline
// templates so they receive the same checks as external HTML.
export default defineConfig([
  {
    files: ['**/*.ts'],
    extends: [angular.configs.tsRecommended],
    processor: angular.createProcessor(),
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'ngx', style: 'camelCase' },
      ],
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'ngx', style: 'kebab-case' },
      ],
    },
  },
  {
    files: ['apps/examples/**/*.ts'],
    rules: {
      '@angular-eslint/prefer-signals': 'error',
      '@angular-eslint/sort-keys-in-type-decorator': 'error',
      '@angular-eslint/no-duplicates-in-metadata-arrays': 'error',
    },
  },
  {
    files: ['**/*.html'],
    extends: [
      angular.configs.templateRecommended,
      angular.configs.templateAccessibility,
    ],
    rules: {
      '@angular-eslint/template/label-has-associated-control': 'warn',
    },
  },
  { ignores: ['node_modules/', 'dist/', 'coverage/', '**/_backup/'] },
]);
