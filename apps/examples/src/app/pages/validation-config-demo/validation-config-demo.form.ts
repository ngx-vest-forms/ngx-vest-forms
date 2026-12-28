import { Component, input, output, signal, viewChild } from '@angular/core';
import {
  createFormFeedbackSignals,
  type FormDirective,
  type NgxSubmitSettledEvent,
  type NgxValidationConfig,
  NgxVestForms,
  type NgxVestSuite,
  provideFormContract,
} from 'ngx-vest-forms';
import { AlertPanel } from '../../ui/alert-panel/alert-panel.component';
import { Card } from '../../ui/card/card.component';
import { FormSectionComponent } from '../../ui/form-section/form-section.component';
import {
  validationDemoContract,
  type ValidationDemoModel,
} from './validation-demo.model';

@Component({
  selector: 'ngx-validation-config-demo-form-body',
  imports: [NgxVestForms, AlertPanel, Card, FormSectionComponent],
  templateUrl: './validation-config-demo.form.html',
  providers: [provideFormContract(validationDemoContract)],
})
export class ValidationConfigDemoFormBody {
  readonly formValue = input.required<ValidationDemoModel>();
  readonly suite = input.required<NgxVestSuite<ValidationDemoModel>>();
  readonly validationConfig =
    input.required<NgxValidationConfig<ValidationDemoModel>>();

  readonly formValueChange = output<ValidationDemoModel>();
  readonly resetRequested = output();

  private readonly vestForm =
    viewChild<FormDirective<ValidationDemoModel>>('vestForm');
  readonly feedback = createFormFeedbackSignals(this.vestForm);

  /** Counts valid submits in a row, so each one changes the status text. */
  protected readonly validSubmits = signal(0);

  protected onSubmitSettled(
    event: NgxSubmitSettledEvent<ValidationDemoModel>
  ): void {
    this.validSubmits.update((count) => (event.valid ? count + 1 : 0));
  }

  protected onReset(): void {
    this.resetRequested.emit();
  }

  resetFormState(value: ValidationDemoModel): void {
    this.validSubmits.set(0);
    this.vestForm()?.resetForm(value);
  }
}
