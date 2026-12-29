import { Component, computed, signal, viewChild } from '@angular/core';
import { createValidationConfig, ROOT_FORM } from 'ngx-vest-forms';
import { Card } from '../../ui/card/card.component';
import { ExampleCardsComponent } from '../../ui/example-cards/example-cards.component';
import { FormStateCardComponent } from '../../ui/form-state/form-state.component';
import {
  IntroItemComponent,
  IntroSectionComponent,
} from '../../ui/intro-section';
import { PageTitle } from '../../ui/page-title/page-title.component';
import {
  type BusinessHoursFormModel,
  initialBusinessHoursFormValue,
} from './business-hours-form.model';
import { businessHoursContent } from './business-hours.content';
import { BusinessHoursFormBody } from './business-hours.form';
import { businessHoursSuite } from './business-hours.validations';
import type { BusinessHoursMap } from './ui/business-hours/business-hours.component';

@Component({
  selector: 'ngx-business-hours-page',
  imports: [
    PageTitle,
    IntroSectionComponent,
    IntroItemComponent,
    Card,
    FormStateCardComponent,
    BusinessHoursFormBody,
    ExampleCardsComponent,
  ],
  templateUrl: './business-hours.page.html',
})
export class BusinessHoursPageComponent {
  protected readonly feedback = computed(() => this.formBody()?.feedback);
  /** Reference to form-body for triggering validation after structural changes */
  private readonly formBody = viewChild(BusinessHoursFormBody);

  protected readonly exampleContent = businessHoursContent;

  protected readonly formValue = signal<BusinessHoursFormModel>(
    initialBusinessHoursFormValue
  );
  protected readonly businessHoursSuite = businessHoursSuite;
  protected readonly ROOT_FORM = ROOT_FORM;
  protected readonly rootFormError = computed(
    () => this.feedback()?.formState()?.errors[ROOT_FORM]?.[0]
  );

  protected readonly validationConfig =
    createValidationConfig<BusinessHoursFormModel>()
      .bidirectional('businessHours.addValue.from', 'businessHours.addValue.to')
      .build();

  /** Business hours values with proper typing for the child component */
  protected readonly businessHoursValues = computed(() => {
    const values = this.formValue().businessHours?.values ?? {};
    // Filter out any undefined values from the partial form model
    const result: BusinessHoursMap = {};
    for (const [key, value] of Object.entries(values)) {
      if (value !== undefined) {
        result[key] = value;
      }
    }
    return result;
  });

  /**
   * Handles structural changes (add/remove) from BusinessHoursComponent.
   * Value edits flow automatically via ngModel + vestFormsViewProviders.
   */
  protected onBusinessHoursChange(values: BusinessHoursMap): void {
    this.formValue.update((current) => ({
      ...current,
      businessHours: {
        ...current.businessHours,
        // Clear the add-new slot values after adding/removing.
        // This keeps the UI ready for the next entry and avoids emitting a
        // separate form value change from inside the child component.
        addValue: { from: '', to: '' },
        values,
      },
    }));

    // Trigger validation refresh after structural changes.
    // This ensures all validations re-run, including:
    // - Form-level overlap detection (ROOT_FORM tests)
    // - Field-level validations with allowEmptyPair logic for cleared addValue inputs
    // - Any conditional validations that depend on the structure
    this.formBody()?.triggerValidation();
  }

  protected reset(): void {
    this.formBody()?.resetFormState(initialBusinessHoursFormValue);
    this.formValue.set(initialBusinessHoursFormValue);
  }
}
