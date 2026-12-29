import {
  afterNextRender,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import {
  createFormFeedbackSignals,
  type FormDirective,
  type NgxSubmitSettledEvent,
  NgxVestForms,
  type NgxVestSuite,
} from 'ngx-vest-forms';
import { clearResetValues } from '../../shared/clear-reset-values';
import { Card } from '../../ui/card/card.component';
import { FormSectionComponent } from '../../ui/form-section/form-section.component';
import type { DisplayModesDemoModel } from './display-modes-demo.model';

@Component({
  selector: 'ngx-display-modes-demo-form-body',
  imports: [NgxVestForms, Card, FormSectionComponent],
  templateUrl: './display-modes-demo.form.html',
})
export class DisplayModesDemoFormBody {
  readonly formValue = input.required<DisplayModesDemoModel>();
  readonly suite = input.required<NgxVestSuite<DisplayModesDemoModel>>();

  readonly formValueChange = output<DisplayModesDemoModel>();
  readonly submitted = output<NgxSubmitSettledEvent<DisplayModesDemoModel>>();
  readonly resetRequested = output();

  private readonly vestForm =
    viewChild<FormDirective<DisplayModesDemoModel>>('vestForm');
  private readonly formElement = viewChild('vestForm', {
    read: ElementRef<HTMLFormElement>,
  });
  readonly feedback = createFormFeedbackSignals(this.vestForm);

  constructor() {
    afterNextRender(() => {
      // This demo intentionally shows display modes against an already-validated
      // form state so the differences are immediately visible on first render.
      this.vestForm()?.triggerFormValidation();
    });
  }

  submitProgrammatically(): void {
    // A real submit event goes through NgForm and the ngx-vest-forms submit
    // pipeline, like a click on a submit button.
    this.formElement()?.nativeElement.requestSubmit();
  }

  protected onSubmitSettled(
    event: NgxSubmitSettledEvent<DisplayModesDemoModel>
  ): void {
    this.submitted.emit(event);
  }

  protected onReset(): void {
    this.resetRequested.emit();
  }

  resetFormState(value: DisplayModesDemoModel): void {
    const vestForm = this.vestForm();
    if (vestForm) {
      vestForm.resetForm(value);
      clearResetValues(vestForm.ngForm.form);
    }
  }
}
