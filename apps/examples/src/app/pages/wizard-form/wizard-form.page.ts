import {
  afterNextRender,
  Component,
  computed,
  type ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { createValidationConfig } from 'ngx-vest-forms';
import { clearResetValues } from '../../shared/clear-reset-values';
import { AlertPanel } from '../../ui/alert-panel/alert-panel.component';
import { Card } from '../../ui/card/card.component';
import { ExampleLayout } from '../../ui/example-layout/example-layout.component';
import { FormStateCardComponent } from '../../ui/form-state/form-state.component';
import { StatusBadge } from '../../ui/status-badge/status-badge.component';
import { type WizardStepConfig, WizardStepsComponent } from '../../ui/wizard';
import { wizardContent } from './wizard-form.content';
import type {
  WizardStep,
  WizardStep1Model,
  WizardStep2Model,
  WizardStep3Model,
} from './wizard-form.model';
import { WizardFormBodyComponent } from './wizard.form';
import {
  wizardStep1Suite,
  wizardStep2Suite,
  wizardStep3Suite,
} from './wizard.validations';

const WIZARD_STEPS: readonly WizardStep[] = [1, 2, 3];

@Component({
  selector: 'ngx-wizard-form-page',
  imports: [
    Card,
    FormStateCardComponent,
    AlertPanel,
    StatusBadge,
    ExampleLayout,
    WizardStepsComponent,
    WizardFormBodyComponent,
  ],
  templateUrl: './wizard-form.page.html',
})
export class WizardFormPageComponent {
  private readonly injector = inject(Injector);
  protected readonly exampleContent = wizardContent;
  protected readonly currentStep = signal<WizardStep>(1);

  protected readonly steps: WizardStepConfig[] = [
    { id: 1, title: 'Account', description: 'Email & Password' },
    { id: 2, title: 'Profile', description: 'Personal Information' },
    { id: 3, title: 'Review', description: 'Confirm & Submit' },
  ];

  protected readonly step1Data = signal<WizardStep1Model>({});
  protected readonly step2Data = signal<WizardStep2Model>({
    subscribeNewsletter: false,
  });
  protected readonly step3Data = signal<WizardStep3Model>({
    acceptTerms: false,
    acceptPrivacy: false,
  });

  protected readonly step1Suite = wizardStep1Suite;
  protected readonly step2Suite = wizardStep2Suite;
  protected readonly step3Suite = wizardStep3Suite;

  protected readonly step1ValidationConfig =
    createValidationConfig<WizardStep1Model>()
      .bidirectional('email', 'confirmEmail')
      .bidirectional('password', 'confirmPassword')
      .build();

  protected readonly step2ValidationConfig = computed(() => {
    const builder = createValidationConfig<WizardStep2Model>();

    if (this.step2Data().subscribeNewsletter) {
      builder.whenChanged('subscribeNewsletter', 'newsletterFrequency');
    }

    return builder.build();
  });

  private readonly formBody = viewChild(WizardFormBodyComponent);
  /** The rendered step's `FormDirective`. */
  private readonly currentForm = computed(() => this.formBody()?.currentForm());
  private readonly cardHeading =
    viewChild<ElementRef<HTMLElement>>('cardHeading');

  protected readonly step1Valid = signal(false);
  protected readonly step2Valid = signal(false);
  protected readonly step3Valid = signal(false);

  protected readonly allFormsValid = computed(
    () => this.step1Valid() && this.step2Valid() && this.step3Valid()
  );

  protected readonly completedSteps = computed(() =>
    WIZARD_STEPS.filter((step) => this.isStepCompleted(step))
  );

  protected readonly currentStepData = computed(() => {
    switch (this.currentStep()) {
      case 1:
        return this.step1Data();
      case 2:
        return this.step2Data();
      default:
        return this.step3Data();
    }
  });

  protected readonly currentStepFeedback = computed(
    () => this.formBody()?.feedback
  );

  protected readonly wizardInfo = computed(() => [
    `Viewing Step ${this.currentStep()} model and feedback.`,
  ]);

  protected readonly stepStatusRows = computed(() => [
    { id: 1, label: 'Step 1: Account', valid: this.step1Valid() },
    { id: 2, label: 'Step 2: Profile', valid: this.step2Valid() },
    { id: 3, label: 'Step 3: Confirm', valid: this.step3Valid() },
  ]);

  protected readonly currentStepTitle = computed(() => {
    switch (this.currentStep()) {
      case 1:
        return 'Step 1: Account Setup';
      case 2:
        return 'Step 2: Profile Information';
      default:
        return 'Step 3: Review & Confirm';
    }
  });

  protected readonly isSubmitting = signal(false);
  protected readonly submitSuccess = signal(false);
  protected readonly submitError = signal<string | null>(null);

  private getStepValid(step: WizardStep): boolean {
    switch (step) {
      case 1:
        return this.step1Valid();
      case 2:
        return this.step2Valid();
      default:
        return this.step3Valid();
    }
  }

  private isStepCompleted(step: WizardStep): boolean {
    return step !== this.currentStep() && this.getStepValid(step);
  }

  /**
   * Shows `step` after a user navigation and moves focus to its heading, so
   * the step change is announced and keyboard focus is not left on a button
   * of the previous step. A failed final submit changes step without this,
   * because it focuses the first invalid field instead.
   */
  private showStep(step: WizardStep): void {
    if (this.isSubmitting() || step === this.currentStep()) return;
    this.currentStep.set(step);
    this.focusCardHeading();
  }

  /**
   * Focuses the heading of the visible card (a step or the success card) after
   * the next render.
   */
  private focusCardHeading(): void {
    afterNextRender(() => this.cardHeading()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected goToStep(step: WizardStep): void {
    this.showStep(step);
  }

  protected previousStep(): void {
    this.showStep(this.currentStep() === 3 ? 2 : 1);
  }

  protected nextStep(): void {
    this.showStep(this.currentStep() === 1 ? 2 : 3);
  }

  protected onStep1Submit(valid: boolean): void {
    if (valid) {
      this.nextStep();
      return;
    }

    afterNextRender(
      () => {
        this.currentForm()?.focusFirstInvalidControl();
      },
      { injector: this.injector }
    );
  }

  protected onStep2Submit(valid: boolean): void {
    if (valid) {
      this.nextStep();
      return;
    }

    afterNextRender(
      () => {
        this.currentForm()?.focusFirstInvalidControl({
          behavior: 'auto',
          block: 'start',
          inline: 'nearest',
          preventScrollOnFocus: true,
        });
      },
      { injector: this.injector }
    );
  }

  protected onStep3Submit(valid: boolean): void {
    if (valid) {
      return;
    }

    afterNextRender(
      () => {
        this.currentForm()?.focusFirstInvalidControl();
      },
      { injector: this.injector }
    );
  }

  protected async submitAll(): Promise<void> {
    if (this.isSubmitting()) return;
    // Locks the steps and Reset until the result is known, so a late result
    // cannot replace a step the user moved to or a wizard the user cleared.
    this.isSubmitting.set(true);
    try {
      await this.checkAndSubmit();
    } finally {
      this.isSubmitting.set(false);
    }
  }

  private async checkAndSubmit(): Promise<void> {
    this.currentForm()?.markAllAsTouched();

    await this.waitForNextRender();

    const currentStep = this.currentStep();
    const currentStepIsValid =
      this.currentForm()?.valid() ?? this.getStepValid(currentStep);

    const step1IsValid =
      currentStep === 1 ? currentStepIsValid : this.step1Valid();
    const step2IsValid =
      currentStep === 2 ? currentStepIsValid : this.step2Valid();
    const step3IsValid =
      currentStep === 3 ? currentStepIsValid : this.step3Valid();

    if (!(step1IsValid && step2IsValid && step3IsValid)) {
      this.submitError.set(
        'Complete all steps before submitting. Check each step for errors.'
      );

      if (!step1IsValid) {
        this.currentStep.set(1);
      } else if (!step2IsValid) {
        this.currentStep.set(2);
      } else if (!step3IsValid) {
        this.currentStep.set(3);
      }

      afterNextRender(
        () => {
          this.currentForm()?.focusFirstInvalidControl();
        },
        { injector: this.injector }
      );
      return;
    }

    this.submitError.set(null);

    try {
      const completeData = {
        step1: this.step1Data(),
        step2: this.step2Data(),
        step3: this.step3Data(),
      };

      await this.simulateApiSubmit(completeData);
      this.submitSuccess.set(true);
      this.focusCardHeading();
    } catch (error) {
      this.submitError.set(
        error instanceof Error ? error.message : 'Submission failed'
      );
    }
  }

  private waitForNextRender(): Promise<void> {
    return new Promise((resolve) => {
      afterNextRender(
        () => {
          resolve();
        },
        { injector: this.injector }
      );
    });
  }

  private async simulateApiSubmit(_data: unknown): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }

  /** Returns the whole wizard to its first load, for Reset and for a new registration. */
  protected resetWizard(): void {
    if (this.isSubmitting()) return;
    const step1Form = this.currentStep() === 1 ? this.currentForm() : undefined;
    this.step1Data.set({});
    this.step2Data.set({ subscribeNewsletter: false });
    this.step3Data.set({ acceptTerms: false, acceptPrivacy: false });
    this.step1Valid.set(false);
    this.step2Valid.set(false);
    this.step3Valid.set(false);
    this.submitSuccess.set(false);
    this.submitError.set(null);
    if (step1Form) {
      // Step 1 stays on screen, so its controls need the reset too. The other
      // steps start fresh when they open again.
      step1Form.resetForm({});
      clearResetValues(step1Form.ngForm.form);
      return;
    }
    // The pressed button leaves with its step or with the success card.
    this.currentStep.set(1);
    this.focusCardHeading();
  }
}
