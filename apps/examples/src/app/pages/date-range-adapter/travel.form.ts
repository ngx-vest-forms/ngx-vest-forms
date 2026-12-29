import { Component, input, output, signal, viewChild } from '@angular/core';
import {
  ControlWrapperComponent,
  createFormFeedbackSignals,
  type FormDirective,
  type NgxSubmitSettledEvent,
  type NgxValidationConfig,
  NgxVestForms,
  type NgxVestSuite,
  provideFormContract,
  setValueAtPath,
} from 'ngx-vest-forms';
import { AlertPanel } from '../../ui/alert-panel/alert-panel.component';
import { Card } from '../../ui/card/card.component';
import { FormSectionComponent } from '../../ui/form-section/form-section.component';
import {
  DateRangeAdapterComponent,
  type DateRangeValue,
} from './date-range-adapter.component';
import { travelFormContract, type TravelFormModel } from './travel-form.model';

export type TravelFormApproach = 'composite-adapter' | 'split-wrappers';

@Component({
  selector: 'ngx-travel-form-body',
  imports: [
    NgxVestForms,
    AlertPanel,
    Card,
    FormSectionComponent,
    DateRangeAdapterComponent,
    ControlWrapperComponent,
  ],
  templateUrl: './travel.form.html',
  providers: [provideFormContract(travelFormContract)],
})
export class TravelFormBody {
  readonly approach = input<TravelFormApproach>('split-wrappers');
  readonly formValue = input.required<TravelFormModel>();
  readonly suite = input.required<NgxVestSuite<TravelFormModel>>();
  readonly validationConfig =
    input.required<NgxValidationConfig<TravelFormModel>>();

  readonly formValueChange = output<TravelFormModel>();
  readonly resetRequested = output();

  readonly departureErrors = input<string[]>([]);
  readonly returnErrors = input<string[]>([]);
  readonly departureWarnings = input<string[]>([]);
  readonly returnWarnings = input<string[]>([]);

  private readonly vestForm =
    viewChild<FormDirective<TravelFormModel>>('vestForm');
  private readonly dateRangeAdapter = viewChild(DateRangeAdapterComponent);

  readonly formSubmitted = signal(false);

  /** Counts valid submits in a row, so each one changes the status text. */
  protected readonly validSubmits = signal(0);

  readonly feedback = createFormFeedbackSignals(this.vestForm);

  protected onRangeChange(range: DateRangeValue): void {
    const next = structuredClone(this.formValue());
    setValueAtPath(next, 'departureDate', range.departureDate);
    setValueAtPath(next, 'returnDate', range.returnDate);
    // ngxVestForm writes the new model into the hidden proxy fields and
    // revalidates both dates (validationConfig), so nothing else is needed.
    this.formValueChange.emit(next);
  }

  protected onSubmitSettled(
    event: NgxSubmitSettledEvent<TravelFormModel>
  ): void {
    this.formSubmitted.set(true);
    this.validSubmits.update((count) => (event.valid ? count + 1 : 0));
  }

  protected onReset(): void {
    this.resetRequested.emit();
  }

  resetFormState(value: TravelFormModel): void {
    this.formSubmitted.set(false);
    this.validSubmits.set(0);
    this.dateRangeAdapter()?.resetTouched();
    this.vestForm()?.resetForm(value);
  }
}
