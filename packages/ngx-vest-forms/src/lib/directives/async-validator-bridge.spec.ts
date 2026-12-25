import { signal } from '@angular/core';
import {
  type AbstractControl,
  FormControl,
  FormGroup,
  type ValidationErrors,
} from '@angular/forms';
import { firstValueFrom, type Observable, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ValidationOptions } from '../utils/validation-options';
import { runAsyncValidationBridge } from './async-validator-bridge';
import { registerFormDirectiveInternals } from './form-directive-internals';
import type { FormDirective } from './form.directive';

type Context = FormDirective<Record<string, unknown>>;

const options: ValidationOptions = { debounceTime: 0 };

function contextReturning(result: ValidationErrors | null): {
  context: Context;
  createValidator: ReturnType<typeof vi.fn>;
  validator: ReturnType<typeof vi.fn>;
  result$: Observable<ValidationErrors | null>;
} {
  const result$ = of(result);
  const validator = vi.fn(() => result$);
  const createValidator = vi.fn(() => validator);
  const context = {} as Context;
  registerFormDirectiveInternals(context, {
    fieldWarnings: signal(new Map()),
    createValidator,
  });
  return { context, createValidator, validator, result$ };
}

function controlInGroup(): FormControl {
  const control = new FormControl('');
  const group = new FormGroup({ email: control });
  expect(control.parent).toBe(group);
  return control;
}

/** Runs `fn` with Angular's dev mode switched off (what enableProdMode does). */
function inProdMode<T>(fn: () => T): T {
  const global = globalThis as { ngDevMode?: unknown };
  const previous = global.ngDevMode;
  global.ngDevMode = false;
  try {
    return fn();
  } finally {
    global.ngDevMode = previous;
  }
}

describe('runAsyncValidationBridge', () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('fails open without warning when there is no control', async () => {
    const { context, createValidator } = contextReturning({ x: true });

    const result = runAsyncValidationBridge(
      null as unknown as AbstractControl,
      context,
      () => 'email',
      options,
      'FormModelDirective'
    );

    expect(await firstValueFrom(result)).toBeNull();
    expect(createValidator).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  describe('without a FormDirective context', () => {
    it('fails open and logs NGX-103 with the source in dev mode', async () => {
      const resolveField = vi.fn(() => 'email');

      const result = runAsyncValidationBridge(
        controlInGroup(),
        null,
        resolveField,
        options,
        'FormModelGroupDirective'
      );

      expect(await firstValueFrom(result)).toBeNull();
      expect(resolveField).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy).toHaveBeenCalledWith(
        '[NGX-103] [ngx-vest-forms] FormModelGroupDirective: No FormDirective context found. Validation skipped (fail-open).'
      );
    });

    it('fails open silently in production mode', async () => {
      const result = inProdMode(() =>
        runAsyncValidationBridge(
          controlInGroup(),
          null,
          () => 'email',
          options,
          'FormModelDirective'
        )
      );

      expect(await firstValueFrom(result)).toBeNull();
      expect(warnSpy).not.toHaveBeenCalled();
    });
  });

  describe('when the field path cannot be resolved', () => {
    it('fails open silently for a standalone control without a parent', async () => {
      const { context, createValidator } = contextReturning({ x: true });

      const result = runAsyncValidationBridge(
        new FormControl(''),
        context,
        () => '',
        options,
        'FormModelDirective'
      );

      expect(await firstValueFrom(result)).toBeNull();
      expect(createValidator).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('fails open and logs NGX-104 for a control inside a form tree', async () => {
      const { context, createValidator } = contextReturning({ x: true });

      const result = runAsyncValidationBridge(
        controlInGroup(),
        context,
        () => '',
        options,
        'FormModelDirective'
      );

      expect(await firstValueFrom(result)).toBeNull();
      expect(createValidator).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringMatching(
          /^\[NGX-104\] \[ngx-vest-forms\] FormModelDirective: Could not resolve control path\./
        )
      );
    });

    it('does not log NGX-104 in production mode', async () => {
      const { context } = contextReturning({ x: true });

      const result = inProdMode(() =>
        runAsyncValidationBridge(
          controlInGroup(),
          context,
          () => '',
          options,
          'FormModelDirective'
        )
      );

      expect(await firstValueFrom(result)).toBeNull();
      expect(warnSpy).not.toHaveBeenCalled();
    });
  });

  it('runs the validator of the resolved field on the control', () => {
    const control = controlInGroup();
    const { context, createValidator, validator, result$ } = contextReturning({
      required: true,
    });
    const resolveField = vi.fn(() => 'address.street');

    const result = runAsyncValidationBridge(
      control,
      context,
      resolveField,
      options,
      'FormModelDirective'
    );

    expect(resolveField).toHaveBeenCalledWith(control, context);
    expect(createValidator).toHaveBeenCalledWith('address.street', options);
    expect(validator).toHaveBeenCalledWith(control);
    expect(result).toBe(result$);
  });
});
