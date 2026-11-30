import { type Injector, isDevMode } from '@angular/core';
import {
  AbstractControl,
  type AsyncValidatorFn,
  NG_ASYNC_VALIDATORS,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  type NgModel,
  type ValidatorFn,
} from '@angular/forms';
import {
  logDiagnostic,
  NGX_VEST_FORMS_DIAGNOSTICS,
} from '../errors/error-catalog';

/**
 * Support for `[ngModel]` on a Signal Forms custom control
 * (`FormValueControl` / `FormCheckboxControl` from `@angular/forms/signals`).
 *
 * Angular binds such a control through `NgControl.setupCustomControl()`
 * instead of `setUpControlValueAccessor()`. On Angular 22.2 that path never
 * calls `setUpValidators()`, so the validators collected from
 * `NG_VALIDATORS` / `NG_ASYNC_VALIDATORS` (including ngx-vest-forms' Vest
 * bridge) are never attached to the `FormControl`, and validator directives
 * such as `[required]` never get a change callback. Angular 22.3+ does call
 * `setUpValidators()`, but re-merges the same functions on every re-setup.
 * Everything here uses public Angular API only.
 */

/**
 * Whether the element certainly takes Angular's ControlValueAccessor path,
 * so `setUpValidators()` runs and there is nothing to check.
 *
 * Only the cheap, certain case is skipped: an `NG_VALUE_ACCESSOR` provider on
 * the element (native inputs, provider-based CVAs) without `ngNoCva`.
 * Everything else (Signal Forms controls, components that assign
 * `ngControl.valueAccessor` themselves, `ngNoCva` hosts) goes through the
 * idempotent attach check, which adds nothing where Angular already did.
 */
export function hasValueAccessorProvider(
  injector: Injector,
  element: Element
): boolean {
  const accessors = injector.get(NG_VALUE_ACCESSOR, null, {
    self: true,
    optional: true,
  });
  return (
    !!accessors && accessors.length > 0 && !element.hasAttribute('ngNoCva')
  );
}

/**
 * Whether Angular has finished setting up this control. A form container
 * registers the control and sets it up in the same synchronous step, so a
 * control reachable at its path in its own form is a set-up control. An
 * `NgModel` without a form (no parent container, or `standalone`) is set up
 * synchronously in its first `ngOnChanges()`.
 */
export function isControlSetUp(ngModel: NgModel): boolean {
  if (ngModel.options?.standalone) {
    return true;
  }
  const formDirective: unknown = ngModel.formDirective;
  const form = hasForm(formDirective) ? formDirective.form : null;
  if (!form) {
    return true;
  }
  return form.get(ngModel.path) === ngModel.control;
}

function hasForm(value: unknown): value is { form: AbstractControl } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'form' in value &&
    value.form instanceof AbstractControl
  );
}

/** Dev-mode diagnostic for a control that never registered in its form. */
export function reportNotRegistered(ngModel: NgModel): void {
  if (isDevMode()) {
    logDiagnostic(
      NGX_VEST_FORMS_DIAGNOSTICS.SIGNAL_CONTROL_NOT_REGISTERED,
      ngModel.name
    );
  }
}

/** What `syncControlValidators()` left on a control. */
export type AttachedValidators = {
  control: AbstractControl;
  validator: ValidatorFn | null;
  asyncValidator: AsyncValidatorFn | null;
};

/**
 * Ensures `NgModel`'s composed sync and async validators are attached to its
 * control exactly once, the way `setUpValidators()` does for a CVA control.
 *
 * Angular 22.2 never attaches them on the custom-control path, so this adds
 * them there. Angular 22.3+ attaches them in `setupCustomControl()` itself,
 * but re-merges the same function on every re-setup (e.g. a `name` change),
 * which would run the validator twice; the identity check plus remove/add
 * normalizes the control back to a single copy. It does not revalidate.
 *
 * When this call is the one adding the functions (the Angular 22.2 path), it
 * also registers the revalidation callback on the element's validator
 * directives (such as a bound `[required]`); on 22.3+ Angular already did.
 *
 * Returns what the control now holds, and whether this call added anything.
 */
export function syncControlValidators(
  ngModel: NgModel,
  injector: Injector
): AttachedValidators & { added: boolean } {
  const control = ngModel.control;
  const validator = ngModel.validator;
  const asyncValidator = ngModel.asyncValidator;
  const result: AttachedValidators & { added: boolean } = {
    control,
    validator,
    asyncValidator,
    added: false,
  };

  if (validator) {
    if (control.hasValidator(validator)) {
      control.removeValidators(validator);
    } else {
      result.added = true;
    }
    control.addValidators(validator);
  }
  if (asyncValidator) {
    if (control.hasAsyncValidator(asyncValidator)) {
      control.removeAsyncValidators(asyncValidator);
    } else {
      result.added = true;
    }
    control.addAsyncValidators(asyncValidator);
  }

  if (result.added) {
    const revalidate = () => {
      ngModel.control.updateValueAndValidity();
    };
    for (const source of validatorChangeSources(injector)) {
      source.registerOnValidatorChange(revalidate);
    }
  }
  return result;
}

/**
 * Removes the given validator functions from the control by identity,
 * whatever attached them (this library on Angular 22.2, Angular's own
 * `setUpValidators()` on 22.3+). `removeValidators` drops every copy, so a
 * 22.3 re-merge duplicate goes away with it.
 */
export function detachValidators(attached: AttachedValidators): void {
  if (attached.validator) {
    attached.control.removeValidators(attached.validator);
  }
  if (attached.asyncValidator) {
    attached.control.removeAsyncValidators(attached.asyncValidator);
  }
}

type ValidatorChangeSource = {
  registerOnValidatorChange(fn: () => void): void;
};

function validatorChangeSources(injector: Injector): ValidatorChangeSource[] {
  const options = { self: true, optional: true } as const;
  const validators: readonly unknown[] = [
    ...(injector.get(NG_VALIDATORS, null, options) ?? []),
    ...(injector.get(NG_ASYNC_VALIDATORS, null, options) ?? []),
  ];
  return validators.filter((candidate) => isValidatorChangeSource(candidate));
}

function isValidatorChangeSource(
  candidate: unknown
): candidate is ValidatorChangeSource {
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    'registerOnValidatorChange' in candidate &&
    typeof candidate.registerOnValidatorChange === 'function'
  );
}
