import { isDevMode } from '@angular/core';
import type { AbstractControl, ValidationErrors } from '@angular/forms';
import { from, Observable, of } from 'rxjs';
import {
  logDiagnostic,
  NGX_VEST_FORMS_DIAGNOSTICS,
} from '../errors/error-catalog';
import type { ValidationOptions } from '../utils/validation-options';
import type { FormDirective } from './form.directive';

type FieldResolver = (
  control: AbstractControl,
  context: FormDirective<Record<string, unknown>>
) => string;

type ValidationResult =
  | Observable<ValidationErrors | null>
  | Promise<ValidationErrors | null>
  | ValidationErrors
  | null;

/**
 * @internal
 * Shared bridge for resolving a field path and invoking FormDirective async validation.
 * Keeps fail-open semantics for missing context/path while consolidating behavior.
 *
 * @param control - Control being validated by Angular forms.
 * @param context - Optional parent form directive context.
 * @param resolveField - Resolver that maps the control to a field path.
 * @param validationOptions - Per-control validation options.
 * @param source - Caller identifier for diagnostics.
 */
export function runAsyncValidationBridge(
  control: AbstractControl,
  context: FormDirective<Record<string, unknown>> | null,
  resolveField: FieldResolver,
  validationOptions: ValidationOptions,
  source: 'FormModelDirective' | 'FormModelGroupDirective'
): Observable<ValidationErrors | null> {
  if (!control) {
    return of(null);
  }

  if (!context) {
    if (isDevMode()) {
      logDiagnostic(NGX_VEST_FORMS_DIAGNOSTICS.ASYNC_BRIDGE_NO_CONTEXT, source);
    }
    return of(null);
  }

  const field = resolveField(control, context);
  if (!field) {
    // Standalone helper inputs (for example search/add rows inside form-aware child
    // components) intentionally do not participate in the parent form tree.
    // Treat them as a silent fail-open case instead of logging a confusing warning.
    if (!control.parent) {
      return of(null);
    }

    if (isDevMode()) {
      logDiagnostic(
        NGX_VEST_FORMS_DIAGNOSTICS.ASYNC_BRIDGE_UNRESOLVED_PATH,
        source
      );
    }
    return of(null);
  }

  const asyncValidator = context.createAsyncValidator(field, validationOptions);
  const validationResult: ValidationResult = asyncValidator(control);

  if (validationResult instanceof Observable) {
    return validationResult;
  }

  if (validationResult instanceof Promise) {
    return from(validationResult);
  }

  return of(validationResult ?? null);
}
