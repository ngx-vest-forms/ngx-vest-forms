import { defineExampleContent } from '../../shared/example-content';

export const accessibleWrapperContent = defineExampleContent({
  sources: [
    {
      label: 'Form template',
      path: 'accessible-wrapper-demo/accessible-wrapper.form.html',
    },
    {
      label: 'Component',
      path: 'accessible-wrapper-demo/accessible-wrapper.form.ts',
    },
    {
      label: 'Suite',
      path: 'accessible-wrapper-demo/accessible-wrapper.validations.ts',
    },
  ],
  why: 'A field sometimes needs markup that ngx-control-wrapper does not offer. ngxErrorControl adds the ARIA wiring to your own markup, and the template shows all of it.',
  demonstrates: {
    icon: '♿',
    title: 'What this demonstrates',
    points: [
      'FormErrorControlDirective gives custom wrappers the same error/warning/pending IDs and ARIA helpers as the built-in wrappers.',
      'ariaAssociationMode="single-control" merges generated error IDs into one existing aria-describedby chain automatically.',
      'ariaAssociationMode="none" lets multi-control wrappers opt out of automatic stamping and wire the relevant input manually.',
      'ngxErrorControl composes the public FormErrorDisplayDirective, so templates read shouldShowErrors()/errors() through the ngxErrorDisplay export instead of directive internals.',
      'Inline error regions stay in the DOM with stable IDs, so manual aria-describedby wiring remains predictable.',
    ],
  },
  learn: {
    title: "What you'll learn",
    sections: [
      {
        title: 'Directive-based wrapper ergonomics',
        points: [
          'Use ngxErrorControl when you need custom markup but still want packaged state and generated region IDs.',
          'Grab the composed display state with #display="ngxErrorDisplay" — it is the same public API the built-in wrappers use.',
          'Pick ariaAssociationMode based on how many actual form controls live inside the wrapper.',
          'Keep hints in aria-describedby and let the directive merge its own IDs when appropriate.',
        ],
      },
      {
        title: 'Manual ARIA ownership',
        points: [
          'For mixed wrappers (for example an input plus a button), wire aria-describedby and aria-invalid only to the real form control.',
          'Do not leak validation state onto adjacent helper buttons or static content.',
        ],
      },
    ],
    nextStep: { label: 'Next: Custom controls', route: 'custom-controls' },
  },
});
