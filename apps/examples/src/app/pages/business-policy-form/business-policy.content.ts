import { defineExampleContent } from '../../shared/example-content';

export const businessPolicyContent = defineExampleContent({
  sources: [
    {
      label: 'Form template',
      path: 'business-policy-form/business-policy.form.html',
    },
    {
      label: 'Component',
      path: 'business-policy-form/business-policy.form.ts',
    },
    {
      label: 'Suite',
      path: 'business-policy-form/business-policy.validations.ts',
    },
  ],
  why: 'Business rules can depend on other answers, and some of them only advise. One Vest suite holds all of them, and only errors block the submit.',
  demonstrates: {
    icon: '📋',
    title: 'What this demonstrates',
    points: [
      'Conditional rules with omitWhen: VAT ID is required only for EU-based business accounts',
      'A cross-field ROOT_FORM policy: a sub-50k-revenue business may not request a credit limit above 10000',
      'Advisory warn() guidance modelled separately from blocking errors — it never prevents submit',
      'Dependency-aware revalidation via createValidationConfig (account type → credit limit, revenue ↔ credit limit)',
      'The same suite is plain Vest and unit-testable in isolation, with no Angular dependency',
    ],
  },
  learn: {
    title: "What you'll learn",
    sections: [
      {
        title: 'Errors block, warnings advise',
        points: [
          'Errors gate submission; warn() tests surface guidance without blocking it',
          'A form carrying only warnings still submits successfully',
          'The form-state card shows the two categories side by side',
        ],
      },
      {
        title: 'Expressing policy in Vest',
        points: [
          'omitWhen keeps conditional rules out of the suite entirely until they apply',
          'ROOT_FORM expresses cross-field business policy in one place',
          'createValidationConfig revalidates dependent fields without manual wiring',
        ],
      },
    ],
    nextStep: { label: 'Next: Purchase checkout', route: 'purchase' },
  },
});
