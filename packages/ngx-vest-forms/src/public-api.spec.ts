import * as internalApi from 'ngx-vest-forms/internal';
import { describe, expect, it } from 'vitest';
import * as publicApi from './public-api';

// A change to these lists is a change to the published API. Follow
// AGENTS.md "Library changes" and run the `library-api-review` skill before
// you update a list. This spec checks runtime exports only: type-only
// exports leave no trace at runtime, so it does not cover them.

const PUBLIC_RUNTIME_EXPORTS = [
  'ControlWrapperComponent',
  'DEFAULT_FOCUS_SELECTOR',
  'DEFAULT_INVALID_SELECTOR',
  'FormControlStateDirective',
  'FormDirective',
  'FormErrorControlDirective',
  'FormErrorDisplayDirective',
  'FormGroupWrapperComponent',
  'FormModelDirective',
  'FormModelGroupDirective',
  'NGX_EQUALITY_FN',
  'NGX_ERROR_DISPLAY_MODE_TOKEN',
  'NGX_FORM_CONTRACT',
  'NGX_PENDING_LABEL',
  'NGX_VALIDATION_CONFIG_DEBOUNCE_DEFAULT',
  'NGX_VALIDATION_CONFIG_DEBOUNCE_TOKEN',
  'NGX_VALIDATION_DEBOUNCE_PRESETS',
  'NGX_WARNING_DISPLAY_MODE_TOKEN',
  'NgxVestForms',
  'ROOT_FORM',
  'ValidateRootFormDirective',
  'ValidationConfigBuilder',
  'arrayToObject',
  'clearFields',
  'clearFieldsWhen',
  'createDebouncedPendingState',
  'createEmptyFormState',
  'createFormFeedbackSignals',
  'createValidationConfig',
  'deepArrayToObject',
  'fieldWarningsToRecord',
  'getAllFormErrors',
  'keepFieldsWhen',
  'mergeAriaDescribedBy',
  'objectToArray',
  'parseAriaIdTokens',
  'provideFormContract',
  'provideFormContractFactory',
  'resolveAssociationTargets',
  'setValueAtPath',
  'stringifyFieldPath',
  'toFieldPath',
  'toFormContract',
  'vestFormsViewProviders',
];

const INTERNAL_RUNTIME_EXPORTS = [
  'fastDeepEqual',
  'getFormControlField',
  'getFormGroupField',
  'mergeValuesAndRawValues',
  'parseFieldPath',
  'shallowEqual',
];

describe('export lists', () => {
  it('ngx-vest-forms exports exactly the listed runtime symbols', () => {
    expect(Object.keys(publicApi).sort()).toEqual(PUBLIC_RUNTIME_EXPORTS);
  });

  it('ngx-vest-forms/internal exports exactly the listed runtime symbols', () => {
    expect(Object.keys(internalApi).sort()).toEqual(INTERNAL_RUNTIME_EXPORTS);
  });
});
