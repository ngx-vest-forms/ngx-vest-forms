import type { WritableSignal } from '@angular/core';
import type { ValidationOptions } from '../utils/validation-options';
import type { FieldValidatorFn, FieldWarningsMap } from './field-validator';

/**
 * @internal
 * What the library's other directives need from `FormDirective` and
 * applications must not reach: the writable side of `fieldWarnings`, and the
 * Vest validator of a field.
 */
export type FormDirectiveInternals = {
  readonly fieldWarnings: WritableSignal<FieldWarningsMap>;
  readonly createValidator: (
    field: string,
    validationOptions: ValidationOptions
  ) => FieldValidatorFn;
};

// Keyed by `object`: importing the `FormDirective` type would be a cycle.
const internals = new WeakMap<object, FormDirectiveInternals>();

/** @internal Called once by each `FormDirective`, from its constructor. */
export function registerFormDirectiveInternals(
  directive: object,
  value: FormDirectiveInternals
): void {
  internals.set(directive, value);
}

/** @internal */
export function getFormDirectiveInternals(
  directive: object
): FormDirectiveInternals {
  const value = internals.get(directive);
  if (!value) {
    throw new Error('[ngx-vest-forms] Not a FormDirective instance.');
  }
  return value;
}
