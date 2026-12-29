import { defineExampleContent } from '../../shared/example-content';

export const wizardContent = defineExampleContent({
  sources: [
    { label: 'Step 1 template', path: 'wizard-form/wizard-step1.form.html' },
    { label: 'Step 1 component', path: 'wizard-form/wizard-step1.form.ts' },
    { label: 'Step 2 template', path: 'wizard-form/wizard-step2.form.html' },
    { label: 'Step 2 component', path: 'wizard-form/wizard-step2.form.ts' },
    { label: 'Step 3 template', path: 'wizard-form/wizard-step3.form.html' },
    { label: 'Step 3 component', path: 'wizard-form/wizard-step3.form.ts' },
    { label: 'Page component', path: 'wizard-form/wizard-form.page.ts' },
    { label: 'Suites', path: 'wizard-form/wizard.validations.ts' },
  ],
  why: 'Each step is its own form with its own suite, so Next validates only that step. The final submit checks the validity of all three steps, and going back keeps the entered data.',
  demonstrates: {
    icon: '🧭',
    title: 'What this demonstrates',
    points: [
      'Three independent forms (Account, Profile, Review) each with their own Vest suite and model, coordinated by one page.',
      'Per-step validation gates navigation: a step must be valid before Next advances.',
      'A single final submit checks the validity of all three steps and routes the user to the first invalid step.',
      'Step 1 bidirectional validation: email ↔ confirmEmail and password ↔ confirmPassword.',
      'Step 2 conditional validation: newsletterFrequency is only required when subscribeNewsletter is on (config rebuilt reactively via computed).',
      'Step 3 optional field: comments is optional() but must pass length validation when provided.',
      'Each step exposes its FormDirective; the page calls valid(), markAllAsTouched() and focusFirstInvalidControl() on the rendered step and reads its errors and pending state through createFormFeedbackSignals().',
      'Step data and validity flow back to the page through model() inputs ([(step1Data)], [(step1Valid)]).',
      'Page-owned invalid-submit focus: each step opts out of the built-in focus via [focusFirstInvalidOnSubmit]="false" because the wizard routes to the first invalid step before focusing, with custom NgxFirstInvalidOptions on Step 2.',
      'Step data and validity persist while navigating back and forth.',
    ],
  },
  learn: {
    title: "What you'll learn",
    sections: [
      {
        title: 'Coordinating multiple forms',
        points: [
          'Keep one suite + model per step and lift data and validity to the page with model() inputs.',
          'Compute overall readiness (allFormsValid) from per-step validity signals.',
          'Persist step state in the parent so navigation never loses entered data.',
        ],
      },
      {
        title: 'Step validation patterns',
        points: [
          'Use createValidationConfig with bidirectional() for confirmation fields.',
          'Rebuild a validation config inside a computed() for conditional dependencies.',
          'Use Vest optional() so a blank optional field does not block isValid().',
        ],
      },
      {
        title: 'Submission & focus flow',
        points: [
          'Validate the current step on Next, the whole wizard on final submit.',
          'Route to the first invalid step and focus its first invalid control.',
          'Set [focusFirstInvalidOnSubmit]="false" when the page owns focus — otherwise the directive already focuses the first invalid control on submit.',
          'Pass NgxFirstInvalidOptions to tune scroll/focus behavior per step.',
        ],
      },
    ],
    nextStep: { label: 'Next: Purchase checkout', route: 'purchase' },
  },
});
