import { defineExampleContent } from '../../shared/example-content';

export const displayModesContent = defineExampleContent({
  sources: [
    {
      label: 'Form template',
      path: 'display-modes-demo/display-modes-demo.form.html',
    },
    {
      label: 'Component',
      path: 'display-modes-demo/display-modes-demo.form.ts',
    },
    {
      label: 'Suite',
      path: 'display-modes-demo/display-modes-demo.validations.ts',
    },
  ],
  why: 'An error that appears too early interrupts the user, and one that appears too late is easy to miss. Set a default timing for errors and warnings, then override it for a single field.',
  demonstrates: {
    icon: '👁️',
    title: 'What this demonstrates',
    points: [
      'Page-level NGX_ERROR_DISPLAY_MODE_TOKEN and NGX_WARNING_DISPLAY_MODE_TOKEN defaults, then per-field overrides on ngx-control-wrapper.',
      'Per-field errorDisplayMode and warningDisplayMode on ngx-control-wrapper, all bound to one form and model.',
      'Error timing compared side by side: "always" (immediate, even pristine), "on-dirty" (after typing), and "on-submit" (only after programmatic submit).',
      'Warning timing compared: "always", "on-dirty", and "on-touch" (after blur).',
      "The form is validated on first render so every mode's difference is visible without interacting.",
      'A parent-controlled submit path: an external button calls requestSubmit() on the form element, which dispatches a real submit event through the submit pipeline to reveal on-submit fields.',
      'Errors (blocking, via enforce) and warnings (non-blocking, via Vest warn()) tracked separately in the same suite.',
    ],
  },
  learn: {
    title: "What you'll learn",
    sections: [
      {
        title: 'Display mode mechanics',
        points: [
          'Set default modes for a whole subtree with NGX_ERROR_DISPLAY_MODE_TOKEN and NGX_WARNING_DISPLAY_MODE_TOKEN.',
          'Set errorDisplayMode / warningDisplayMode per field on ngx-control-wrapper.',
          'Choose error timing per field: always, on-dirty, on-submit, or on-blur-or-submit (library default).',
          'Choose warning timing per field: always, on-dirty, on-touch, or on-validated-or-touch (library default). on-touch is warning-only; on-submit is error-only.',
          'Errors and warnings have independent display modes on the same control.',
        ],
      },
      {
        title: 'Programmatic submission',
        points: [
          'Reveal on-submit feedback by calling requestSubmit() on the form element from a parent.',
          'The submit event goes through NgForm and the submit pipeline, so no manual markAllAsTouched() or triggerFormValidation() call is needed.',
          'Use triggerFormValidation() on render to show every mode immediately.',
        ],
      },
      {
        title: 'Reading form feedback',
        points: [
          'createFormFeedbackSignals exposes formState, warnings, validatedFields, pending.',
          'Surface warnings independently of errors since warnings never block submit.',
        ],
      },
    ],
    nextStep: { label: 'Next: Business hours', route: 'business-hours' },
  },
});
