import { Component, computed, input, output, viewChild } from '@angular/core';
import {
  createDebouncedPendingState,
  createFormFeedbackSignals,
  type FormDirective,
  NGX_PENDING_LABEL,
  NGX_VALIDATION_DEBOUNCE_PRESETS,
  type NgxSubmitSettledEvent,
  NgxVestForms,
  type NgxVestSuite,
  provideFormContract,
  type ValidationOptions,
} from 'ngx-vest-forms';
import {
  type AsyncUsernameModel,
  asyncUsernameShape,
} from './async-username.model';

@Component({
  selector: 'ngx-async-username-form-body',
  imports: [NgxVestForms],
  templateUrl: './async-username.form.html',
  providers: [
    provideFormContract(asyncUsernameShape),
    // The wrappers' pending message; provide it app-wide to translate it.
    { provide: NGX_PENDING_LABEL, useValue: 'Checking availability…' },
  ],
})
export class AsyncUsernameFormBody {
  readonly formValue = input.required<AsyncUsernameModel>();
  readonly suite = input.required<NgxVestSuite<AsyncUsernameModel>>();

  readonly formValueChange = output<AsyncUsernameModel>();
  readonly submitted = output<NgxSubmitSettledEvent<AsyncUsernameModel>>();
  readonly resetRequested = output();

  private readonly vestForm =
    viewChild<FormDirective<AsyncUsernameModel>>('vestForm');
  readonly feedback = createFormFeedbackSignals(this.vestForm);

  /** Wait until typing pauses before calling the availability endpoint. */
  protected readonly usernameValidationOptions: ValidationOptions = {
    debounceTime: NGX_VALIDATION_DEBOUNCE_PRESETS.async,
  };

  /**
   * When the wrapper shows "Checking availability…": only for checks slower
   * than 200ms, then for at least 500ms so a fast response does not flash it.
   */
  protected readonly pendingDebounce = { showAfter: 200, minimumDisplay: 500 };

  /**
   * Keeps the success hint apart from the wrapper's pending message. The
   * wrapper has its own timer, so this one ends 100ms later: if both end
   * together, the browser can show the hint before the message has gone.
   */
  private readonly checkingShown = createDebouncedPendingState(
    this.feedback.pending,
    {
      ...this.pendingDebounce,
      minimumDisplay: this.pendingDebounce.minimumDisplay + 100,
    }
  ).showPendingMessage;

  private readonly usernameErrors = computed(
    () => this.feedback.formState()?.errors['username'] ?? []
  );

  protected readonly usernameResolved = computed(() => {
    const validated = this.feedback.validatedFields() ?? [];
    return (
      !this.feedback.pending() &&
      !this.checkingShown() &&
      validated.includes('username') &&
      this.usernameErrors().length === 0 &&
      !!this.formValue().username
    );
  });

  protected onSubmitSettled(
    event: NgxSubmitSettledEvent<AsyncUsernameModel>
  ): void {
    this.submitted.emit(event);
  }

  protected onReset(): void {
    this.resetRequested.emit();
  }

  resetFormState(value: AsyncUsernameModel): void {
    this.vestForm()?.resetForm(value);
  }
}
