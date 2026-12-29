import { Component, input, output, viewChild } from '@angular/core';
import {
  createFormFeedbackSignals,
  FormDirective,
  type NgxSubmitSettledEvent,
  NgxVestForms,
  type NgxVestSuite,
} from 'ngx-vest-forms';
import { clearResetValues } from '../../shared/clear-reset-values';
import { Card } from '../../ui/card/card.component';
import { FormSectionComponent } from '../../ui/form-section/form-section.component';
import {
  zodSchemaDemoContract,
  type ZodSchemaDemoModel,
} from './zod-schema-demo.model';

@Component({
  selector: 'ngx-zod-schema-demo-form-body',
  imports: [NgxVestForms, Card, FormSectionComponent],
  templateUrl: './zod-schema-demo.form.html',
})
export class ZodSchemaDemoFormBody {
  readonly formValue = input.required<ZodSchemaDemoModel>();
  readonly suite = input.required<NgxVestSuite<ZodSchemaDemoModel>>();
  readonly formContract = zodSchemaDemoContract;

  readonly formValueChange = output<ZodSchemaDemoModel>();
  readonly submitted = output<NgxSubmitSettledEvent<ZodSchemaDemoModel>>();
  readonly resetRequested = output();

  private readonly vestForm = viewChild('vestForm', {
    read: FormDirective<ZodSchemaDemoModel>,
  });

  readonly feedback = createFormFeedbackSignals(this.vestForm);

  protected onSubmitSettled(
    event: NgxSubmitSettledEvent<ZodSchemaDemoModel>
  ): void {
    this.submitted.emit(event);
  }

  protected onReset(): void {
    this.resetRequested.emit();
  }

  resetFormState(value: ZodSchemaDemoModel): void {
    const vestForm = this.vestForm();
    if (vestForm) {
      vestForm.resetForm(value);
      clearResetValues(vestForm.ngForm.form);
    }
  }
}
