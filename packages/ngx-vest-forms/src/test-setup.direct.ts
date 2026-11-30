/**
 * Extra setup for running Vitest directly (`pnpm test:affected`), without
 * the `@angular/build:unit-test` builder. The builder injects Angular's
 * TestBed initialization itself; a direct `vitest run` needs it here.
 * The shared jsdom setup is `test-setup.ts`, listed alongside this file in
 * `vitest.affected.config.ts`.
 *
 * Written against `@angular/core/testing` directly (instead of
 * `@analogjs/vitest-angular/setup-testbed`) because Vite externalizes that
 * package to native ESM, where it cannot resolve `@angular/core` from the
 * pnpm store.
 */
import { NgModule, provideZonelessChangeDetection } from '@angular/core';
import { getTestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import '@angular/compiler';

const GUARD = Symbol.for('ngx-vest-forms/testbed-setup');
if (!globalThis[GUARD]) {
  globalThis[GUARD] = true;

  // Applied as a plain call: decorator syntax would pull in an oxc runtime
  // helper that Vite cannot resolve from this file.
  // eslint-disable-next-line @typescript-eslint/no-extraneous-class -- Angular needs a module class here
  class TestModule {}
  NgModule({ providers: [provideZonelessChangeDetection()] })(TestModule);

  getTestBed().initTestEnvironment(
    [BrowserTestingModule, TestModule],
    platformBrowserTesting(),
    { teardown: { destroyAfterEach: true } }
  );
}
