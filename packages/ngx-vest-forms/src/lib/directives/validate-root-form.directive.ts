import {
  type AfterViewInit,
  booleanAttribute,
  computed,
  DestroyRef,
  Directive,
  effect,
  ErrorHandler,
  inject,
  Injector,
  input,
  isDevMode,
  signal,
  untracked,
  type WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type AbstractControl,
  type AsyncValidator,
  type AsyncValidatorFn,
  isFormGroup,
  NG_ASYNC_VALIDATORS,
  NgForm,
  type ValidationErrors,
} from '@angular/forms';
import { catchError, map, type Observable, of } from 'rxjs';
import { ROOT_FORM } from '../constants';
import {
  logDiagnostic,
  NGX_VEST_FORMS_DIAGNOSTICS,
} from '../errors/error-catalog';
import { scheduleMicrotask } from '../utils/destroy-scheduler';
import { fastDeepEqual } from '../utils/equality';
import { copyFormValue, overlayFormValue } from '../utils/form-utils';
import type { ValidationOptions } from '../utils/validation-options';
import type { NgxVestSuite } from '../utils/validation-suite';
import {
  extractFieldErrors,
  extractFieldWarnings,
  FALLBACK_ERROR_MESSAGE,
  reportToErrorHandler,
  runFieldValidation,
} from '../utils/vest-runner';
import { setFieldWarnings } from './field-validator';
import {
  getFormSubmittedSignal,
  isSubmitValidationPass,
} from './form-submitted-state';
import { FormDirective } from './form.directive';
import { announceOnSilentRevalidation } from './revalidation-triggers';

/**
 * The Root Form errors when the Suite throws. `vestInternalError` is the key
 * a field validator sets in the same case; `errors` is the key that
 * `getAllFormErrors` reads for the ROOT_FORM entry.
 */
function rootFormInternalError(): ValidationErrors {
  return {
    vestInternalError: FALLBACK_ERROR_MESSAGE,
    errors: [FALLBACK_ERROR_MESSAGE],
  };
}

/**
 * Validates the root form (cross-field validation) using a Vest suite.
 *
 * Use this directive for form-wide validations that span multiple fields, such as:
 * - Password confirmation (`password` must match `confirmPassword`)
 * - Date range validation (`startDate` must be before `endDate`)
 * - Business rules like "at least one contact method required"
 *
 * @usageNotes
 *
 * ### Basic Usage
 * ```html
 * <form ngxVestForm ngxValidateRootForm
 *       [suite]="suite"
 *       [formValue]="formValue()"
 *       (formValueChange)="formValue.set($event)"
 *       (errorsChange)="errors.set($event)">
 *   <!-- form fields -->
 *   @if (errors()['rootForm']) {
 *     <div role="alert">{{ errors()['rootForm'][0] }}</div>
 *   }
 * </form>
 * ```
 *
 * ### Validation Modes
 * - `'submit'` (default): Validates only after form submission. Better UX for complex cross-field rules.
 * - `'live'`: Validates on every value change. Use sparingly for simple two-field comparisons.
 *
 * ```html
 * <form ngxVestForm ngxValidateRootForm [ngxValidateRootFormMode]="'live'">
 * ```
 *
 * ### The model the rules get
 * The `[formValue]` input with the current value of every control on top.
 * Rules can read model properties that have no control, and they never see an
 * older value than the form shows, also when `[formValue]` is not bound.
 *
 * ### Warnings
 * A `warn()` test on `ROOT_FORM` leaves the form valid. Its messages are in
 * `FormDirective.fieldWarnings()` under `ROOT_FORM`.
 *
 * ### When the Suite throws
 * The Root Form fails closed: it becomes invalid with the message
 * `'Validation failed'` under `ROOT_FORM`, and the thrown error goes to
 * Angular's `ErrorHandler`. A field validator does the same for its field.
 * The next validation run clears the error when the Suite no longer throws.
 *
 * ### Vest Suite Pattern
 * ```typescript
 * import { ROOT_FORM } from 'ngx-vest-forms';
 *
 * test(ROOT_FORM, 'Passwords must match', () => {
 *   enforce(model.confirmPassword).equals(model.password);
 * });
 * ```
 *
 * @see {@link https://github.com/ngx-vest-forms/ngx-vest-forms/blob/master/docs/VALIDATION-CONFIG-VS-ROOT-FORM.md}
 *
 * @example
 * ```html
 * <form ngxVestForm
 *       ngxValidateRootForm
 *       [suite]="suite"
 *       [formValue]="formValue()"
 *       [ngxValidateRootFormMode]="'submit'"
 *       (errorsChange)="errors.set($event)"
 *       #form="ngForm">
 *   <!-- form fields -->
 *   @if (errors()['rootForm']) {
 *     <div role="alert">{{ errors()['rootForm'][0] }}</div>
 *   }
 * </form>
 * ```
 *
 * @example
 * Validation suite:
 * ```typescript
 * import { ROOT_FORM } from 'ngx-vest-forms';
 *
 * export const suite = create((model) => {
 *   test(ROOT_FORM, 'Passwords must match', () => {
 *     enforce(model.confirmPassword).equals(model.password);
 *   });
 * });
 * ```
 *
 * @publicApi
 */
@Directive({
  selector: 'form[ngxValidateRootForm]',

  providers: [
    {
      provide: NG_ASYNC_VALIDATORS,
      useExisting: ValidateRootFormDirective,
      multi: true,
    },
  ],
})
export class ValidateRootFormDirective<T>
  implements AsyncValidator, AfterViewInit
{
  readonly #injector = inject(Injector);
  readonly #destroyRef = inject(DestroyRef);
  readonly #errorHandler = inject(ErrorHandler);
  readonly #lastControl = signal<NgForm | null>(null);
  readonly validationOptions = input<ValidationOptions>({ debounceTime: 0 });
  /**
   * `validationOptions` compared by value, so a new options object with the
   * same settings (e.g. from a method call in the template) does not
   * revalidate the root form.
   */
  readonly #validationOptionsValue = computed(() => this.validationOptions(), {
    equal: fastDeepEqual,
  });
  /** Bumped on every ngSubmit so the effect revalidates after a submit. */
  readonly #submitCount = signal(0);
  /**
   * The form's shared submitted signal (set once NgForm is resolved). Tracked
   * by the effect so `clearSubmittedState()` clears stale ROOT_FORM errors
   * even when the model does not change.
   */
  readonly #sharedSubmitted = signal<WritableSignal<boolean> | null>(null);
  /** Whether the last effect run had root validation active. */
  #wasActive = false;
  /**
   * The model the submit pass validated, so the effect run that the same
   * submit triggers can skip an identical second run (which would flash the
   * form back to PENDING and clear the ROOT_FORM errors meanwhile).
   */
  #submitPassModel: { value: T | null } | null = null;

  readonly formValue = input<T | null>(null);
  readonly suite = input<NgxVestSuite<T> | null>(null);

  readonly ngxValidateRootForm = input(false, {
    transform: booleanAttribute,
  });

  /**
   * Validation mode:
   * - `'submit'` (effective default): Only validates after form submission.
   * - `'live'`: Validates on every value change.
   */
  readonly ngxValidateRootFormMode = input<'submit' | 'live' | undefined>(
    undefined
  );

  constructor() {
    // Revalidate the root form when the model, the suite or the settings
    // change, or when the form is submitted. Skips the run while root
    // validation is inactive (directive off, or submit mode before submit),
    // except for one last run after it turns inactive so stale ROOT_FORM
    // errors are cleared.
    effect(() => {
      this.#submitCount();
      this.#sharedSubmitted()?.();
      this.formValue();
      this.suite();
      this.#validationOptionsValue();
      const enabled = this.ngxValidateRootForm();
      const mode = this.ngxValidateRootFormMode() ?? 'submit';

      // untracked(): the effect must not re-run on lastControl changes.
      const ngForm = untracked(() => this.#lastControl());
      if (!ngForm?.control) {
        return;
      }

      const active = enabled && (mode === 'live' || ngForm.submitted);
      const shouldRun = active || this.#wasActive;
      this.#wasActive = active;
      const submitPassModel = this.#submitPassModel;
      this.#submitPassModel = null;
      if (!shouldRun) {
        return;
      }
      if (
        active &&
        submitPassModel &&
        submitPassModel.value === untracked(() => this.formValue())
      ) {
        return;
      }

      // Defer to the next microtask so Angular has a chance to finish
      // wiring up controls/groups (ngModel/ngModelGroup) on initial render.
      // The scheduleMicrotask primitive auto-cancels if the directive is
      // destroyed before the microtask fires.
      // emitEvent stays true so the form directive can update its errors.
      scheduleMicrotask(
        () => ngForm.control.updateValueAndValidity(),
        this.#destroyRef
      );
    });
  }

  /**
   * Subscribe to form submit event using NgForm.ngSubmit EventEmitter
   * This approach avoids conflicts with component's (ngSubmit) handlers
   * Uses Injector to lazily get NgForm, avoiding circular dependency
   * (Directive → NgForm → AsyncValidators → Directive)
   */
  ngAfterViewInit(): void {
    // Lazily inject NgForm to avoid circular dependency
    const ngForm = this.#injector.get(NgForm, null);
    this.#lastControl.set(ngForm);

    if (!ngForm) {
      if (isDevMode()) {
        logDiagnostic(NGX_VEST_FORMS_DIAGNOSTICS.ROOT_FORM_NGFORM_MISSING);
      }
      return;
    }

    // Ensure we run at least one validation pass after the form is ready.
    // This matters for 'live' mode root-form errors that should appear
    // without requiring a user interaction.
    scheduleMicrotask(
      () => ngForm.control.updateValueAndValidity(),
      this.#destroyRef
    );

    const sharedSubmitted = getFormSubmittedSignal(ngForm);
    this.#sharedSubmitted.set(sharedSubmitted);

    // Revalidate on submit. Submitted state itself is read from
    // `ngForm.submitted`, so a form reset or `clearSubmittedState()` turns
    // submit-mode root validation off again.
    ngForm.ngSubmit.pipe(takeUntilDestroyed(this.#destroyRef)).subscribe(() => {
      sharedSubmitted.set(true);
      this.#submitCount.update((count) => count + 1);
    });
  }

  /** Whether the last run stored ROOT_FORM warnings. */
  #hasWarnings = false;

  /** Stores the ROOT_FORM warnings, or clears them when there are none. */
  #setWarnings(warnings?: readonly string[]): void {
    const hasWarnings = !!warnings?.length;
    // NgForm also validates while it is being built. FormDirective cannot be
    // looked up then, and there is nothing to clear.
    if (!hasWarnings && !this.#hasWarnings) {
      return;
    }
    this.#hasWarnings = hasWarnings;
    // Looked up here, not in a field: FormDirective injects NgForm, which
    // injects this directive as an async validator.
    const formDirective = this.#injector.get(FormDirective, null, {
      self: true,
      optional: true,
    });
    if (formDirective) {
      setFieldWarnings(formDirective.fieldWarnings, ROOT_FORM, warnings);
    }
  }

  validate(control: AbstractControl): Observable<ValidationErrors | null> {
    // Skip validation only if the suite is not set. We deliberately do NOT
    // gate on `formValue()` being falsy: cross-field root-form rules (e.g.
    // "at least one contact method required") must still run on submit even
    // when the model is empty/null — that is exactly the case they guard.
    if (!this.suite()) {
      this.#setWarnings();
      return of(null);
    }

    if (!this.ngxValidateRootForm()) {
      this.#setWarnings();
      return of(null);
    }

    const mode = this.ngxValidateRootFormMode() ?? 'submit';

    // In 'submit' mode, skip validation until form is submitted
    if (mode === 'submit' && !this.#lastControl()?.submitted) {
      this.#setWarnings();
      return of(null);
    }

    // Call the validator and return its Observable
    // Angular expects this to complete after emitting once
    // On the submit pass (started by `ngxVestForm` before the consumer's
    // `(ngSubmit)` handler) the suite runs right away, so the handler sees
    // the settled status for synchronous rules.
    const immediate = isSubmitValidationPass(this.#lastControl());
    if (immediate) {
      this.#submitPassModel = { value: this.formValue() };
    }
    const validationResult = this.#createValidator(
      ROOT_FORM,
      this.validationOptions(),
      immediate
    )(control);

    return announceOnSilentRevalidation(
      control,
      validationResult,
      this.#destroyRef
    );
  }

  /**
   * Creates an async validator function for root-form validation.
   *
   * @deprecated Library plumbing for `ValidateRootFormDirective`, not meant to
   * be called from applications. It will leave the public API in v4.
   */
  createAsyncValidator(
    field: typeof ROOT_FORM,
    validationOptions: ValidationOptions
  ): AsyncValidatorFn {
    return this.#createValidator(field, validationOptions, false);
  }

  #createValidator(
    field: typeof ROOT_FORM,
    validationOptions: ValidationOptions,
    immediate: boolean
  ): (control: AbstractControl) => Observable<ValidationErrors | null> {
    if (!this.suite()) {
      return () => of(null);
    }

    return (control: AbstractControl) => {
      const suite = this.suite();
      if (!suite) {
        return of(null);
      }

      // The formValue input can hold properties without a control, and it can
      // lag behind the form (unbound, bound one-way, or not rendered yet), so
      // the live control values go on top. A null model becomes an empty
      // object: the rules must also run when every field is missing, e.g.
      // "at least one contact method required".
      const model: object = this.formValue() ?? {};
      const mod = copyFormValue(model) as T & object;
      if (isFormGroup(control)) {
        overlayFormValue(mod, control);
      }

      return runFieldValidation(
        suite,
        { only: field },
        mod,
        validationOptions,
        this.#destroyRef,
        immediate
      ).pipe(
        map((result) => {
          this.#setWarnings(extractFieldWarnings(result, field));
          return extractFieldErrors(result, field);
        }),
        // `runFieldValidation` already applies `take(1)` and `takeUntilDestroyed`,
        // so no additional terminal operators are needed here.
        // A suite that throws fails closed, as a field validator does: data
        // that was not validated must not submit (ADR 0014). The `errors`
        // entry puts the message under ROOT_FORM in `formState().errors`, so
        // the blocked submit has a visible reason. The original error goes
        // to Angular's ErrorHandler with its stack.
        catchError((err: unknown) => {
          this.#setWarnings();
          reportToErrorHandler(this.#errorHandler, err);
          if (isDevMode()) {
            logDiagnostic(
              NGX_VEST_FORMS_DIAGNOSTICS.ROOT_FORM_VALIDATION_ERROR,
              err instanceof Error ? err.message : String(err)
            );
          }
          return of(rootFormInternalError());
        })
      );
    };
  }
}
