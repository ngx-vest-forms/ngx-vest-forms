import { Component, input, output, signal, viewChild } from '@angular/core';
import {
  createFormFeedbackSignals,
  type FormDirective,
  type NgxFieldBlurEvent,
  type NgxSubmitSettledEvent,
  type NgxValidationConfig,
  NgxVestForms,
  type NgxVestSuite,
} from 'ngx-vest-forms';
import { AlertPanel } from '../../ui/alert-panel/alert-panel.component';
import { Card } from '../../ui/card/card.component';
import { FormSectionComponent } from '../../ui/form-section/form-section.component';
import type { AutoSaveDemoModel } from './auto-save-demo.model';

@Component({
  selector: 'ngx-auto-save-demo-form-body',
  imports: [NgxVestForms, AlertPanel, Card, FormSectionComponent],
  templateUrl: './auto-save-demo.form.html',
})
export class AutoSaveDemoFormBody {
  readonly formValue = input.required<AutoSaveDemoModel>();
  readonly suite = input.required<NgxVestSuite<AutoSaveDemoModel>>();
  readonly validationConfig =
    input.required<NgxValidationConfig<AutoSaveDemoModel>>();

  readonly formValueChange = output<AutoSaveDemoModel>();
  readonly submitted = output<NgxSubmitSettledEvent<AutoSaveDemoModel>>();
  readonly resetRequested = output();
  readonly fieldBlurred = output<NgxFieldBlurEvent<AutoSaveDemoModel>>();

  private readonly vestForm =
    viewChild<FormDirective<AutoSaveDemoModel>>('vestForm');

  readonly feedback = createFormFeedbackSignals(this.vestForm);

  /** Counts valid submits in a row, so each one changes the status text. */
  protected readonly validSubmits = signal(0);

  protected onSubmitSettled(
    event: NgxSubmitSettledEvent<AutoSaveDemoModel>
  ): void {
    this.validSubmits.update((count) => (event.valid ? count + 1 : 0));
    this.submitted.emit(event);
  }

  protected onReset(): void {
    this.resetRequested.emit();
  }

  resetFormState(value: AutoSaveDemoModel): void {
    this.validSubmits.set(0);
    this.vestForm()?.resetForm(value);
  }
}
