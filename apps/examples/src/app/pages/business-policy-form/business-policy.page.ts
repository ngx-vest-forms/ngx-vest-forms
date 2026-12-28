import { Component, computed, signal, viewChild } from '@angular/core';
import {
  createValidationConfig,
  type NgxSubmitSettledEvent,
  ROOT_FORM,
} from 'ngx-vest-forms';
import { AlertPanel } from '../../ui/alert-panel/alert-panel.component';
import { ExampleCardsComponent } from '../../ui/example-cards/example-cards.component';
import { FormStateCardComponent } from '../../ui/form-state/form-state.component';
import {
  IntroItemComponent,
  IntroSectionComponent,
} from '../../ui/intro-section';
import { PageTitle } from '../../ui/page-title/page-title.component';
import { businessPolicyContent } from './business-policy.content';
import { BusinessPolicyFormBody } from './business-policy.form';
import type { BusinessPolicyModel } from './business-policy.model';
import {
  businessPolicyErrorRulesByField,
  businessPolicySuite,
  businessPolicyWarningRulesByField,
} from './business-policy.validations';

/**
 * Vest-First Business Policy demo.
 *
 * The page owns the form value signal, the suite and the validation config
 * (mirrors validation-config-demo). It showcases expressive conditional rules
 * and non-blocking advisory guidance: errors gate submission, `warn()` tests
 * never do. A form carrying only warnings still submits.
 */
@Component({
  selector: 'ngx-business-policy-page',
  imports: [
    PageTitle,
    IntroSectionComponent,
    IntroItemComponent,
    AlertPanel,
    ExampleCardsComponent,
    FormStateCardComponent,
    BusinessPolicyFormBody,
  ],
  templateUrl: './business-policy.page.html',
})
export class BusinessPolicyPageComponent {
  protected readonly feedback = computed(() => this.formBody()?.feedback);
  /** Cross-field policy errors, attached live by `ngxValidateRootForm`. */
  protected readonly rootFormErrors = computed(
    () => this.feedback()?.formState()?.errors[ROOT_FORM] ?? []
  );
  protected readonly exampleContent = businessPolicyContent;
  protected readonly suite = businessPolicySuite;
  protected readonly errorRules = businessPolicyErrorRulesByField;
  protected readonly warningRules = businessPolicyWarningRulesByField;

  /** The form value is the single source of truth, owned by the page. */
  protected readonly formValue = signal<BusinessPolicyModel>({});
  protected readonly submittedValue = signal<BusinessPolicyModel | null>(null);

  private readonly formBody = viewChild(BusinessPolicyFormBody);

  /**
   * Revalidate the credit limit when the account type changes, and keep the
   * revenue/credit-limit pair in sync for the relative-size warning.
   *
   * `vatId` is not a dependent. Its rule applies exactly while the field is
   * rendered, so the field validates itself when it appears. Listing it makes
   * the pipeline wait for a hidden control and log NGX-107.
   */
  protected readonly validationConfig =
    createValidationConfig<BusinessPolicyModel>()
      .whenChanged('accountType', 'requestedCreditLimit')
      .bidirectional('annualRevenue', 'requestedCreditLimit')
      .build();

  protected onSubmit(event: NgxSubmitSettledEvent<BusinessPolicyModel>): void {
    // Warnings are advisory and never block submit — only errors gate it.
    if (!event.valid || !event.value) {
      this.submittedValue.set(null);
      return;
    }
    this.submittedValue.set(event.value);
  }

  protected reset(): void {
    this.submittedValue.set(null);
    this.formBody()?.resetFormState({});
    this.formValue.set({});
  }
}
