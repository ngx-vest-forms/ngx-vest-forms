import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import {
  createFormFeedbackSignals,
  type FormDirective,
  type NgxErrorDisplayMode,
  type NgxSubmitSettledEvent,
  NgxVestForms,
  type NgxVestSuite,
  type NgxWarningDisplayMode,
} from 'ngx-vest-forms';
import { clearResetValues } from '../../shared/clear-reset-values';
import { Card } from '../../ui/card/card.component';
import type { DisplayModesDemoModel } from './display-modes-demo.model';

@Component({
  selector: 'ngx-display-modes-demo-form-body',
  imports: [NgxVestForms, Card],
  templateUrl: './display-modes-demo.form.html',
})
export class DisplayModesDemoFormBody {
  readonly formValue = input.required<DisplayModesDemoModel>();
  readonly suite = input.required<NgxVestSuite<DisplayModesDemoModel>>();
  readonly errorMode = input.required<NgxErrorDisplayMode>();
  readonly warningMode = input.required<NgxWarningDisplayMode>();

  readonly formValueChange = output<DisplayModesDemoModel>();
  readonly submitted = output<NgxSubmitSettledEvent<DisplayModesDemoModel>>();
  readonly resetRequested = output();

  private readonly vestForm =
    viewChild<FormDirective<DisplayModesDemoModel>>('vestForm');
  private readonly formElement = viewChild('vestForm', {
    read: ElementRef<HTMLFormElement>,
  });
  readonly feedback = createFormFeedbackSignals(this.vestForm);

  protected submitProgrammatically(): void {
    // A real submit event goes through NgForm and the ngx-vest-forms submit
    // pipeline, like a click on a submit button.
    this.formElement()?.nativeElement.requestSubmit();
  }

  resetFormState(value: DisplayModesDemoModel): void {
    const vestForm = this.vestForm();
    if (vestForm) {
      vestForm.resetForm(value);
      clearResetValues(vestForm.ngForm.form);
    }
  }
}
