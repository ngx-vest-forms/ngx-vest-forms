import type {
  NgxErrorDisplayMode,
  NgxWarningDisplayMode,
} from './form-error-display.directive';

/**
 * Pure gates that decide whether a Display Mode shows Errors or Warnings.
 *
 * Every mode has its own `case`. The `default` branch is a compile-time
 * check that no mode is missing; at runtime it serves the default mode,
 * because a JS consumer or a token can pass an unknown string.
 */

/** Whether the error display mode shows errors for this state. */
export function errorGateOpen(state: {
  mode: NgxErrorDisplayMode;
  updateOn: 'change' | 'blur' | 'submit';
  isTouched: boolean;
  isDirty: boolean;
  formSubmitted: boolean;
  hasErrorState: boolean;
}): boolean {
  const { mode, isTouched, isDirty, formSubmitted, hasErrorState } = state;

  // Always only show errors after submit if updateOn is 'submit'
  if (state.updateOn === 'submit') {
    return formSubmitted && hasErrorState;
  }

  switch (mode) {
    case 'always':
      // Always show errors immediately, even on pristine fields
      return hasErrorState;

    case 'on-dirty':
      // Show when value has changed, OR when touched/submitted (for backwards compat)
      return (isDirty || isTouched || formSubmitted) && hasErrorState;

    // 'on-blur' is a deprecated alias for 'on-blur-or-submit' (scheduled for
    // removal in v4; see ADR 0013). Both show after blur (touch) OR submit.
    case 'on-blur':
    case 'on-blur-or-submit':
      return (isTouched || formSubmitted) && hasErrorState;

    case 'on-submit':
      // Show only after form submission
      return formSubmitted && hasErrorState;

    default: {
      // Unknown mode (JS consumer or token): serve the default mode.
      mode satisfies never;
      return (isTouched || formSubmitted) && hasErrorState;
    }
  }
}

/** Whether the warning display mode shows warnings for this state. */
export function warningGateOpen(state: {
  mode: NgxWarningDisplayMode;
  isTouched: boolean;
  isDirty: boolean;
  hasBeenValidated: boolean;
  formSubmitted: boolean;
  hasWarnings: boolean;
}): boolean {
  const { mode, isTouched, isDirty, hasBeenValidated, formSubmitted } = state;
  if (!state.hasWarnings) {
    return false;
  }

  switch (mode) {
    case 'always':
      // Always show warnings immediately, even on pristine fields
      return true;

    case 'on-dirty':
      // Show when value has changed, OR when touched/submitted (for backwards compat)
      return isDirty || isTouched || formSubmitted;

    case 'on-touch':
      // Show after touch (blur) or form submission (traditional behavior, not dirty-based)
      return isTouched || formSubmitted;

    case 'on-validated-or-touch':
      // Show after validation runs or after touch/submit
      return hasBeenValidated || isTouched || formSubmitted;

    default: {
      // Unknown mode (JS consumer or token): serve the default mode.
      mode satisfies never;
      return hasBeenValidated || isTouched || formSubmitted;
    }
  }
}
