import {
  Component,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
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
import {
  businessHoursFormContract,
  type BusinessHoursFormModel,
} from './business-hours-form.model';
import {
  BusinessHoursComponent,
  type BusinessHoursMap,
} from './ui/business-hours/business-hours.component';

@Component({
  selector: 'ngx-business-hours-form-body',
  imports: [NgxVestForms, BusinessHoursComponent, AlertPanel],
  templateUrl: './business-hours.form.html',
  providers: [provideFormContract(businessHoursFormContract)],
})
export class BusinessHoursFormBody {
  readonly formValue = input.required<BusinessHoursFormModel>();
  readonly suite = input.required<NgxVestSuite<BusinessHoursFormModel>>();
  readonly validationConfig =
    input.required<NgxValidationConfig<BusinessHoursFormModel>>();
  readonly rootFormError = input<string | undefined>();
  readonly businessHoursValues = input<BusinessHoursMap>({});

  readonly formValueChange = output<BusinessHoursFormModel>();
  readonly businessHoursChange = output<BusinessHoursMap>();
  readonly resetRequested = output();

  private readonly vestForm =
    viewChild<FormDirective<BusinessHoursFormModel>>('vestForm');
  readonly feedback = createFormFeedbackSignals(this.vestForm);

  /** Counts valid submits in a row, so each one changes the status text. */
  protected readonly validSubmits = signal(0);

  /**
   * True once the user has changed the list or submitted. The rule for "at
   * least one slot" fails on an empty form, and nobody needs that on load.
   */
  private readonly listTouched = signal(false);
  protected readonly visibleRootFormError = computed(() =>
    this.listTouched() ? this.rootFormError() : undefined
  );

  protected onBusinessHoursChange(values: BusinessHoursMap): void {
    this.listTouched.set(true);
    this.businessHoursChange.emit(values);
  }

  protected onSubmitSettled(
    event: NgxSubmitSettledEvent<BusinessHoursFormModel>
  ): void {
    this.listTouched.set(true);
    this.validSubmits.update((count) => (event.valid ? count + 1 : 0));
  }

  protected onReset(): void {
    this.resetRequested.emit();
  }

  resetFormState(value: BusinessHoursFormModel): void {
    this.listTouched.set(false);
    this.validSubmits.set(0);
    this.vestForm()?.resetForm(value);
  }

  triggerValidation(): void {
    this.vestForm()?.triggerFormValidation();
  }
}
