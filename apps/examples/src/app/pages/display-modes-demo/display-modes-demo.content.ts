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
  why: 'An error that appears too early interrupts the user, and one that appears too late is easy to miss. Pick a display mode for each and see when the message shows.',
  demonstrates: {
    icon: '👁️',
    title: 'What this demonstrates',
    points: [
      'errorDisplayMode and warningDisplayMode on ngx-control-wrapper decide when the error and the warning of one field show.',
      'The two modes are independent: the same field can show its warning while you type and its error after submit.',
      'The error blocks the submit. The warning, a Vest test with warn(), does not.',
      'Changing a mode calls resetForm(), so the field starts untouched and you can watch the new timing from the start.',
      'A button outside the form submits it with requestSubmit().',
    ],
  },
  learn: {
    title: "What you'll learn",
    sections: [
      {
        title: 'Choosing a display mode',
        points: [
          'on-blur-or-submit, the default for errors, suits most forms.',
          'on-submit exists only for errors. on-touch and on-validated-or-touch exist only for warnings.',
          'Every mode opens on submit, so a failed submit always shows what is wrong.',
          'To change the default of a whole page, provide NGX_ERROR_DISPLAY_MODE_TOKEN or NGX_WARNING_DISPLAY_MODE_TOKEN. The input on a wrapper overrides it.',
        ],
      },
      {
        title: 'Submitting from outside the form',
        points: [
          'requestSubmit() sends a real submit event, so errors show and focus moves as after a click on the submit button.',
          'You do not have to call markAllAsTouched() or triggerFormValidation() first.',
        ],
      },
      {
        title: 'Reading form feedback',
        points: [
          'createFormFeedbackSignals gives the Form State card the form state, the warnings and the validated fields.',
        ],
      },
    ],
    nextStep: { label: 'Next: Business hours', route: 'business-hours' },
  },
});
