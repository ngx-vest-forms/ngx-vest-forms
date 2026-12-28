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

  protected readonly submitted = signal(false);

  protected onSubmitSettled(
    event: NgxSubmitSettledEvent<ValidationDemoModel>
  ): void {
    this.submitted.set(event.valid);
  }

  protected onReset(): void {
    this.resetRequested.emit();
  }

  resetFormState(value: ValidationDemoModel): void {
    this.submitted.set(false);
    this.vestForm()?.resetForm(value);
  }
}
