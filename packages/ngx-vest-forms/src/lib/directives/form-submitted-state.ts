import { signal, type WritableSignal } from '@angular/core';
import {
  FormResetEvent,
  FormSubmittedEvent,
  type NgForm,
} from '@angular/forms';

const formSubmittedSignals = new WeakMap<NgForm, WritableSignal<boolean>>();
const formsInSubmitValidation = new WeakSet<NgForm>();

/**
 * The form's submitted state as a signal, shared by every directive on the
 * form. Created on first use together with one subscription to the form's
 * submit/reset events (not one per field).
 *
 * `NgForm.submitted` itself can't be tracked: its getter reads Angular's
 * internal signal with `untracked()`. Mapping the events keeps programmatic
 * `NgForm.onSubmit()` reactive in zoneless apps. The subscription lives as
 * long as the form's `FormGroup`, the same as the signal.
 */
export function getFormSubmittedSignal(
  ngForm: NgForm
): WritableSignal<boolean> {
  let submitted = formSubmittedSignals.get(ngForm);
  if (!submitted) {
    const state = signal(ngForm.submitted);
    const form = ngForm.form;
    form.events.subscribe((event) => {
      if (event.source !== form) return;
      if (event instanceof FormSubmittedEvent) {
        state.set(true);
      } else if (event instanceof FormResetEvent) {
        state.set(false);
      }
    });
    formSubmittedSignals.set(ngForm, state);
    submitted = state;
  }
  return submitted;
}

export function setAngularFormSubmittedState(
  ngForm: NgForm,
  submitted: boolean
): void {
  // NgForm's `submitted` getter is read-only; its state lives in the private
  // `submittedReactive` signal. If a later Angular renames it, skip the
  // write instead of throwing: callers also update the shared signal, so
  // error display stays reactive. The clearSubmittedState test also checks
  // Angular's submitted flag.
  (
    ngForm as unknown as { submittedReactive?: WritableSignal<boolean> }
  ).submittedReactive?.set(submitted);
}

/**
 * Re-runs the form's root-level validators as part of a submit. While this
 * runs, {@link isSubmitValidationPass} returns true for the form, so a
 * root-form validator can skip its usual one-task deferral and give the
 * `(ngSubmit)` handler a settled status for synchronous suites.
 *
 * Angular runs a group's async validators only while the group is VALID or
 * PENDING without them. While a field is invalid and none is pending, a
 * revalidation would therefore reset the form's own errors and run nothing,
 * so the handler would lose a ROOT_FORM error that is still current. The
 * pass is skipped then, unless the form also has a synchronous validator
 * of its own, whose result the pass still refreshes.
 */
export function runSubmitValidation(ngForm: NgForm): void {
  const fields = Object.values(ngForm.form.controls);
  if (
    !ngForm.form.validator &&
    fields.some((field) => field.invalid) &&
    !fields.some((field) => field.pending)
  ) {
    return;
  }
  formsInSubmitValidation.add(ngForm);
  try {
    ngForm.form.updateValueAndValidity();
  } finally {
    formsInSubmitValidation.delete(ngForm);
  }
}

export function isSubmitValidationPass(ngForm: NgForm | null): boolean {
  return ngForm !== null && formsInSubmitValidation.has(ngForm);
}
